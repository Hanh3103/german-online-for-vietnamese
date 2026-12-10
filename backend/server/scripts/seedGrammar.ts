import { db } from '../firebase.js';
import type { LessonDoc } from '@tiengduc/api-contracts';
import type { AnswerKeysDoc, LessonContentDoc } from '../models/content.js';
import { GRAMMAR_LESSONS, type GrammarLessonSeed } from './seedGrammarData.js';
import { allocatePublicId } from '../services/publicIds.js';
import { invalidateCatalog } from '../services/catalogCache.js';
import { validateLessonBundle } from '../validation/content.js';

type LessonBundle = { catalog: LessonDoc; content: LessonContentDoc; keys: AnswerKeysDoc };

function lessonBundleFromSeed(seed: GrammarLessonSeed): LessonBundle {
  return validateLessonBundle({
    catalog: {
      id: seed.id,
      kind: 'lesson',
      level: seed.level,
      title: seed.title,
      theme: seed.theme,
      track: 'grammar',
      estimatedMinutes: seed.estimatedMinutes,
      availableModes: ['practice'],
      defaultMode: 'practice',
      isProOnly: false,
      isPublished: true,
      version: 1,
    },
    content: {
      lessonId: seed.id,
      version: 1,
      blocks: seed.blocks,
    },
    keys: {
      contentId: seed.id,
      version: 1,
      keys: seed.keys,
    },
  });
}

async function seed(): Promise<void> {
  const apply = process.argv.includes('--apply');
  const onlyIdArg = process.argv.find((arg) => arg.startsWith('--lesson-id='));
  const onlyId = onlyIdArg ? onlyIdArg.slice('--lesson-id='.length) : undefined;

  const selected = onlyId ? GRAMMAR_LESSONS.filter((lesson) => lesson.id === onlyId) : GRAMMAR_LESSONS;
  if (onlyId && selected.length === 0) {
    throw new Error(`No grammar lesson found with ID ${onlyId}`);
  }

  const bundles = selected.map(lessonBundleFromSeed);

  const [existingLessons, existingContent, existingKeys] = await Promise.all([
    db.collection('lessons').get(),
    db.collection('lesson_content').get(),
    db.collection('lesson_keys').get(),
  ]);
  const existingLessonIds = new Set(existingLessons.docs.map((doc) => doc.id));
  const existingContentIds = new Set(existingContent.docs.map((doc) => doc.id));
  const existingKeyIds = new Set(existingKeys.docs.map((doc) => doc.id));

  const pending = bundles.filter((bundle) => !existingLessonIds.has(bundle.catalog.id));
  const skipped = bundles.filter((bundle) => existingLessonIds.has(bundle.catalog.id));

  console.log(`Validated ${bundles.length} grammar lessons.`);
  for (const bundle of bundles) {
    const status = existingLessonIds.has(bundle.catalog.id) ? 'exists (skip)' : 'new';
    console.log(
      `- ${bundle.catalog.id} [${bundle.catalog.level}] ${bundle.catalog.theme} · ` +
        `${bundle.content.blocks.length} blocks · ${bundle.catalog.stats.exerciseCount} items · ${status}`
    );
  }

  for (const bundle of skipped) {
    if (
      !existingContentIds.has(bundle.catalog.id) ||
      !existingKeyIds.has(bundle.catalog.id)
    ) {
      throw new Error(
        `Existing lesson ${bundle.catalog.id} is missing content or keys; delete it or migrate before seeding.`
      );
    }
  }

  if (pending.length === 0) {
    console.log('Nothing to create. All grammar lessons already exist.');
    return;
  }

  if (!apply) {
    console.log(`Dry run: would create ${pending.length} lessons (${pending.length * 3} documents).`);
    console.log('Re-run with --apply to write.');
    return;
  }

  const batch = db.batch();
  const now = new Date().toISOString();
  for (const bundle of pending) {
    const publicId = await allocatePublicId('lesson');
    batch.create(db.collection('lessons').doc(bundle.catalog.id), {
      ...bundle.catalog,
      publicId,
      createdAt: now,
      updatedAt: now,
    });
    batch.create(db.collection('lesson_content').doc(bundle.catalog.id), bundle.content);
    batch.create(db.collection('lesson_keys').doc(bundle.catalog.id), bundle.keys);
  }
  await batch.commit();
  invalidateCatalog('lesson');
  console.log(`Seed complete: created ${pending.length} lessons (${pending.length * 3} documents).`);
}

seed().catch((error) => {
  console.error('Grammar seed failed:', error);
  process.exitCode = 1;
});
