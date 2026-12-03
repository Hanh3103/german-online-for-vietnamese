/**
 * Copies legacy Firestore exam records into the canonical tests collection.
 *
 * Dry run:
 *   npm run migrate:tests
 *
 * Apply the non-destructive migration:
 *   npm run migrate:tests -- --apply
 *
 * Legacy records remain in place as a rollback source.
 */
import { isDeepStrictEqual } from 'node:util';
import { db } from '../firebase.js';

type Data = Record<string, unknown>;

const themes = new Set(['goethe', 'telc', 'oesd', 'testdaf']);
const sourceTypes = new Set(['official', 'magazine', 'custom']);
const contentTypes = new Set(['exam', 'practice']);
const skills = new Set(['lesen', 'hoeren', 'schreiben', 'sprechen']);

function isRecord(value: unknown): value is Data {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function migrateTestDocument(data: Data, createTime: FirebaseFirestore.Timestamp, updateTime: FirebaseFirestore.Timestamp): Data {
  const themeValue = data.theme ?? data.provider;
  const result: Data = {
    contentType: contentTypes.has(String(data.contentType)) ? data.contentType : 'exam',
    skill: skills.has(String(data.skill)) ? data.skill : 'lesen',
    sourceType: sourceTypes.has(String(data.sourceType))
      ? data.sourceType
      : themes.has(String(themeValue))
        ? 'official'
        : 'custom',
    title: typeof data.title === 'string' ? data.title : 'Untitled test',
    description: typeof data.description === 'string' ? data.description : '',
    level: typeof data.level === 'string' ? data.level : 'a1',
    questionsCount: typeof data.questionsCount === 'number' ? data.questionsCount : 0,
    isProOnly: data.isProOnly === true,
    isPublished: data.isPublished !== false,
    parts: Array.isArray(data.parts) ? data.parts : [],
    createdAt: data.createdAt ?? createTime,
    updatedAt: data.updatedAt ?? updateTime,
  };

  if (themes.has(String(themeValue))) result.theme = themeValue;
  for (const field of [
    'sourceName',
    'issue',
    'page',
    'badge',
    'durationMinutes',
    'passingPercentage',
    'targetScoreText',
    'createdBy',
    'updatedBy',
  ]) {
    if (data[field] !== undefined) result[field] = data[field];
  }
  return result;
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value instanceof Date) return { type: 'date', value: value.toISOString() };
  if (isRecord(value)) {
    const timestamp = value as { toMillis?: () => number };
    if (typeof timestamp.toMillis === 'function') {
      return { type: 'timestamp', value: timestamp.toMillis() };
    }
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonicalize(value[key])])
    );
  }
  return value;
}

function documentsMatch(left: Data, right: Data): boolean {
  return isDeepStrictEqual(canonicalize(left), canonicalize(right));
}

async function commitWrites(
  writes: Array<(batch: FirebaseFirestore.WriteBatch) => void>
): Promise<void> {
  for (let start = 0; start < writes.length; start += 450) {
    const batch = db.batch();
    for (const write of writes.slice(start, start + 450)) write(batch);
    await batch.commit();
  }
}

async function migrate() {
  const apply = process.argv.includes('--apply');
  const [legacyTestsSnapshot, testsSnapshot, attemptsSnapshot, bookmarksSnapshot, oldProgressSnapshot, newProgressSnapshot] =
    await Promise.all([
      db.collection('exams').get(),
      db.collection('tests').get(),
      db.collection('attempts').get(),
      db.collection('bookmarks').get(),
      db.collection('exam_progress').get(),
      db.collection('test_progress').get(),
    ]);

  const currentTests = new Map(testsSnapshot.docs.map((doc) => [doc.id, doc.data()]));
  const migratedTests = legacyTestsSnapshot.docs.map((doc) => ({
    id: doc.id,
    data: migrateTestDocument(doc.data(), doc.createTime, doc.updateTime),
  }));
  const testConflicts = migratedTests.filter(({ id, data }) => {
    const existing = currentTests.get(id);
    return existing !== undefined && !documentsMatch(existing, data);
  });
  if (testConflicts.length) {
    throw new Error(
      `Migration stopped: ${testConflicts.length} tests/{id} documents conflict with exams/{id}: ` +
        testConflicts.map(({ id }) => id).slice(0, 10).join(', ')
    );
  }

  const existingTestIds = new Set([
    ...currentTests.keys(),
    ...migratedTests.map(({ id }) => id),
  ]);
  const referenceWrites: Array<(batch: FirebaseFirestore.WriteBatch) => void> = [];
  let activityReferencesToUpdate = 0;
  for (const doc of [
    ...attemptsSnapshot.docs,
    ...bookmarksSnapshot.docs,
    ...newProgressSnapshot.docs,
  ]) {
    const data = doc.data();
    const legacyId = data.examId;
    if (typeof legacyId !== 'string' || !existingTestIds.has(legacyId)) continue;
    if (data.testId !== undefined && data.testId !== legacyId) {
      throw new Error(`Migration stopped: ${doc.ref.path} has conflicting examId and testId values`);
    }
    if (data.testId === legacyId) continue;
    activityReferencesToUpdate += 1;
    referenceWrites.push((batch) => batch.set(doc.ref, { testId: legacyId }, { merge: true }));
  }

  const currentProgress = new Map(
    newProgressSnapshot.docs.map((doc) => {
      const data = doc.data();
      const legacyId = data.examId;
      const normalized =
        data.testId === undefined &&
        typeof legacyId === 'string' &&
        existingTestIds.has(legacyId)
          ? { ...data, testId: legacyId }
          : data;
      return [doc.id, normalized] as const;
    })
  );
  const progressToCopy = oldProgressSnapshot.docs.map((doc) => {
    const data = doc.data();
    const legacyId = data.testId ?? data.examId;
    if (data.testId !== undefined && data.examId !== undefined && data.testId !== data.examId) {
      throw new Error(`Migration stopped: ${doc.ref.path} has conflicting examId and testId values`);
    }
    const migrated = typeof legacyId === 'string' && existingTestIds.has(legacyId)
      ? { ...data, testId: legacyId }
      : data;
    return { id: doc.id, ref: doc.ref, data: migrated };
  });
  const progressConflicts = progressToCopy.filter(({ id, data }) => {
    const existing = currentProgress.get(id);
    return existing !== undefined && !documentsMatch(existing, data);
  });
  if (progressConflicts.length) {
    throw new Error(
      `Migration stopped: ${progressConflicts.length} test_progress/{id} documents conflict with exam_progress/{id}: ` +
        progressConflicts.map(({ id }) => id).slice(0, 10).join(', ')
    );
  }

  const testWrites = migratedTests
    .filter(({ id }) => !currentTests.has(id))
    .map(({ id, data }) => (batch: FirebaseFirestore.WriteBatch) =>
      batch.create(db.collection('tests').doc(id), data)
    );
  const progressWrites = progressToCopy
    .filter(({ id }) => !currentProgress.has(id))
    .map(({ id, data }) => (batch: FirebaseFirestore.WriteBatch) =>
      batch.create(db.collection('test_progress').doc(id), data)
    );
  const writes = [...testWrites, ...progressWrites, ...referenceWrites];

  console.log(`Legacy exams: ${legacyTestsSnapshot.size}`);
  console.log(`Tests already present: ${testsSnapshot.size}`);
  console.log(`Test documents to copy: ${testWrites.length}`);
  console.log(`Progress documents to copy: ${progressWrites.length}`);
  console.log(`Activity references to normalize: ${activityReferencesToUpdate}`);
  console.log(`Write batches: ${Math.ceil(writes.length / 450)}`);

  if (!apply) {
    console.log('Dry run only. Re-run with --apply to write changes.');
    return;
  }

  await commitWrites(writes);

  for (let start = 0; start < migratedTests.length; start += 300) {
    const chunk = migratedTests.slice(start, start + 300);
    const snapshots = await db.getAll(
      ...chunk.map(({ id }) => db.collection('tests').doc(id))
    );
    for (let index = 0; index < chunk.length; index += 1) {
      if (!snapshots[index].exists || !documentsMatch(snapshots[index].data() ?? {}, chunk[index].data)) {
        throw new Error(`Migration verification failed for tests/${chunk[index].id}`);
      }
    }
  }

  for (let start = 0; start < progressToCopy.length; start += 300) {
    const chunk = progressToCopy.slice(start, start + 300);
    const snapshots = await db.getAll(
      ...chunk.map(({ id }) => db.collection('test_progress').doc(id))
    );
    for (let index = 0; index < chunk.length; index += 1) {
      if (!snapshots[index].exists || !documentsMatch(snapshots[index].data() ?? {}, chunk[index].data)) {
        throw new Error(`Migration verification failed for test_progress/${chunk[index].id}`);
      }
    }
  }

  console.log(
    `Migration verified: ${migratedTests.length} legacy tests and ${progressToCopy.length} progress records.`
  );
  console.log('Legacy exams and exam_progress documents were retained for rollback.');
}

migrate().catch((err) => {
  console.error('Tests migration failed:', err);
  process.exitCode = 1;
});
