import { Router } from 'express';
import type { CatalogBase, LessonBlock, LessonDoc } from '@tiengduc/api-contracts';
import type { AnswerKeysDoc, LessonContentDoc, UserContentStateDoc, UserStatsDoc } from '../models/content.js';
import { db } from '../firebase.js';
import { optionalAuth, requireAdmin, requireAuth } from '../middleware/requireAuth.js';
import { signedAudioUrl } from '../services/audio.js';
import { getCatalog, getCatalogItem, invalidateCatalog, readDocument } from '../services/catalogCache.js';
import { gradeItem } from '../services/grading.js';
import { currentStreak, dailyGoalStatus, qualifyDailyCompletion } from '../services/streak.js';
import { progressView, toStateView, userContentStateId } from '../services/userState.js';
import { getVocabEntries, invalidateVocabIndex } from '../services/vocabIndex.js';
import { allocatePublicId } from '../services/publicIds.js';
import { ContentValidationError, validateLessonBundle } from '../validation/content.js';

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringQuery(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function asLesson(value: CatalogBase): LessonDoc {
  return value as LessonDoc;
}

function matchesSearch(lesson: LessonDoc, query?: string): boolean {
  if (!query) return true;
  const needle = query.toLocaleLowerCase();
  return lesson.title.toLocaleLowerCase().includes(needle) ||
    lesson.description.vi.toLocaleLowerCase().includes(needle) ||
    lesson.topics.some((topic) => topic.toLocaleLowerCase().includes(needle));
}

async function loadLesson(lessonId: string): Promise<LessonDoc | undefined> {
  const value = await getCatalogItem('lesson', lessonId);
  return value ? asLesson(value) : undefined;
}

async function loadLessonBundle(lessonId: string) {
  const [lesson, content, keys] = await Promise.all([
    loadLesson(lessonId),
    readDocument('lesson_content', lessonId),
    readDocument('lesson_keys', lessonId),
  ]);
  if (!lesson || !content) return undefined;
  return {
    lesson,
    content: content as LessonContentDoc,
    keys: (keys ?? { contentId: lessonId, version: lesson.version, keys: {} }) as AnswerKeysDoc,
  };
}

async function getGlossary(ids: string[]) {
  if (!ids.length) return {};
  const wanted = new Set(ids);
  const entries = await getVocabEntries();
  return Object.fromEntries(
    entries.filter((entry) => wanted.has(entry.id)).map((entry) => [entry.id, entry])
  );
}

async function withSignedAudio(lessonId: string, blocks: LessonBlock[]) {
  const expiry = Date.now() + 60 * 60 * 1000;
  return Promise.all(blocks.map(async (block) => {
    if (block.type !== 'media' || block.stimulus.type !== 'audio') return block;
    return {
      ...block,
      stimulus: {
        ...block.stimulus,
        url: await signedAudioUrl(block.stimulus.url, expiry),
      },
    };
  }));
}

async function readState(userId: string, lessonId: string) {
  const snapshot = await db.collection('user_content_state')
    .doc(userContentStateId(userId, 'lesson', lessonId))
    .get();
  return snapshot.exists ? snapshot.data() as UserContentStateDoc : undefined;
}

export const lessonsRouter = Router();

lessonsRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const level = stringQuery(req.query.level);
    const topic = stringQuery(req.query.topic);
    const track = stringQuery(req.query.track);
    const skill = stringQuery(req.query.skill);
    const query = stringQuery(req.query.q);
    const status = stringQuery(req.query.status);
    const catalog = (await getCatalog('lesson')).map(asLesson).filter((lesson) => lesson.isPublished);
    const stateSnapshot = req.uid
      ? await db.collection('user_content_state').where('userId', '==', req.uid).get()
      : undefined;
    const states = new Map(
      stateSnapshot?.docs
        .filter((doc) => doc.get('kind') === 'lesson')
        .map((doc) => [String(doc.get('contentId')), doc.data() as UserContentStateDoc]) ?? []
    );
    const items = catalog
      .filter((lesson) => !level || level === 'all' || lesson.level === level)
      .filter((lesson) => !topic || topic === 'all' || lesson.topics.includes(topic))
      .filter((lesson) => !track || track === 'all' || lesson.track === track)
      .filter((lesson) => !skill || skill === 'all' || lesson.skill === skill)
      .filter((lesson) => matchesSearch(lesson, query))
      .map((lesson) => ({
        ...lesson,
        user: req.uid ? toStateView(states.get(lesson.id)) : null,
      }))
      .filter((lesson) => !status || status === 'all' || lesson.user?.status === status)
      .sort((left, right) => left.order - right.order || left.title.localeCompare(right.title));
    res.json(items);
  } catch (error) {
    console.error('[GET /api/lessons]', error);
    res.status(500).json({ error: 'Failed to fetch lessons' });
  }
});

lessonsRouter.get('/:lessonId', optionalAuth, async (req, res) => {
  try {
    const lesson = await loadLesson(req.params.lessonId);
    if (!lesson || !lesson.isPublished) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    if (lesson.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const state = req.uid ? await readState(req.uid, lesson.id) : undefined;
    res.json({ ...lesson, user: req.uid ? toStateView(state) : null });
  } catch (error) {
    console.error('[GET /api/lessons/:lessonId]', error);
    res.status(500).json({ error: 'Failed to fetch lesson' });
  }
});

lessonsRouter.get('/:lessonId/content', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadLessonBundle(req.params.lessonId);
    if (!bundle || !bundle.lesson.isPublished) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    if (bundle.lesson.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const blocks = await withSignedAudio(bundle.lesson.id, bundle.content.blocks);
    const entryIds = blocks.flatMap((block) =>
      block.type === 'vocab'
        ? block.entryIds
        : block.type === 'media' && block.stimulus.type === 'text'
          ? block.stimulus.vocabIds ?? []
          : []
    );
    res.json({
      version: bundle.content.version,
      blocks,
      glossary: await getGlossary(entryIds),
    });
  } catch (error) {
    console.error('[GET /api/lessons/:lessonId/content]', error);
    res.status(500).json({ error: 'Failed to fetch lesson content' });
  }
});

lessonsRouter.put('/:lessonId/progress', requireAuth, async (req, res) => {
  try {
    const bundle = await loadLessonBundle(req.params.lessonId);
    if (!bundle || !bundle.lesson.isPublished) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    if (bundle.lesson.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const lastBlockIndex = Number(req.body?.lastBlockIndex);
    const doneBlockIds = req.body?.doneBlockIds;
    const blockIds = bundle.content.blocks.map((block) => block.id);
    if (
      !Number.isInteger(lastBlockIndex) ||
      lastBlockIndex < -1 ||
      lastBlockIndex >= blockIds.length ||
      !Array.isArray(doneBlockIds) ||
      doneBlockIds.some((id: unknown) => typeof id !== 'string' || !blockIds.includes(id))
    ) {
      res.status(400).json({ error: 'Lesson progress is invalid' });
      return;
    }
    const uniqueDone = [...new Set(doneBlockIds as string[])];
    const complete = blockIds.length > 0 && uniqueDone.length === blockIds.length;
    const now = new Date();
    const stateRef = db.collection('user_content_state')
      .doc(userContentStateId(req.uid!, 'lesson', bundle.lesson.id));
    const statsRef = db.collection('user_stats').doc(req.uid!);
    let response: { status: string; progress: ReturnType<typeof progressView>; streak?: unknown };
    await db.runTransaction(async (transaction) => {
      const [stateSnapshot, statsSnapshot] = await Promise.all([
        transaction.get(stateRef),
        transaction.get(statsRef),
      ]);
      const state = stateSnapshot.data() as UserContentStateDoc | undefined;
      const previousStatus = state?.status ?? 'not-started';
      const status = complete ? 'completed' : uniqueDone.length || lastBlockIndex >= 0 ? 'in-progress' : 'not-started';
      const updated = {
        ...state,
        userId: req.uid,
        kind: 'lesson',
        contentId: bundle.lesson.id,
        skill: bundle.lesson.skill,
        saved: state?.saved ?? false,
        ...(state?.savedAt ? { savedAt: state.savedAt } : {}),
        status,
        progress: progressView(uniqueDone.length, blockIds.length),
        lastBlockIndex,
        doneBlockIds: uniqueDone,
        ...(complete ? { completedAt: state?.completedAt ?? now.toISOString() } : {}),
        attemptCount: 0,
        updatedAt: now.toISOString(),
      };
      transaction.set(stateRef, updated, { merge: true });

      if (complete && previousStatus !== 'completed') {
        const stats = qualifyDailyCompletion(
          statsSnapshot.data() as UserStatsDoc | undefined,
          req.uid!,
          'lesson',
          bundle.lesson.id,
          now
        );
        transaction.set(statsRef, stats);
        response = {
          status,
          progress: updated.progress,
          streak: {
            ...dailyGoalStatus(stats, now),
            current: currentStreak(stats, now),
            longest: stats.streak.longest,
          },
        };
      } else {
        response = { status, progress: updated.progress };
      }
    });
    res.json(response!);
  } catch (error) {
    console.error('[PUT /api/lessons/:lessonId/progress]', error);
    res.status(500).json({ error: 'Failed to save lesson progress' });
  }
});

lessonsRouter.get('/:lessonId/transcripts', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadLessonBundle(req.params.lessonId);
    if (!bundle || !bundle.lesson.isPublished) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    const transcripts = bundle.keys.transcripts ?? {};
    const vocabIds = Object.values(transcripts).flatMap((transcript) => transcript.vocabIds ?? []);
    res.json({ transcripts, glossary: await getGlossary(vocabIds) });
  } catch (error) {
    console.error('[GET /api/lessons/:lessonId/transcripts]', error);
    res.status(500).json({ error: 'Failed to fetch lesson transcripts' });
  }
});

lessonsRouter.post('/:lessonId/check', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadLessonBundle(req.params.lessonId);
    if (!bundle || !bundle.lesson.isPublished) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    if (bundle.lesson.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const itemId = stringQuery(req.body?.itemId);
    const answer = typeof req.body?.answer === 'string' ? req.body.answer : undefined;
    const item = bundle.content.blocks
      .filter((block) => block.type === 'exercise')
      .flatMap((block) => block.items)
      .find((candidate) => candidate.id === itemId);
    if (!item || answer === undefined) {
      res.status(400).json({ error: 'itemId and answer are required' });
      return;
    }
    const key = bundle.keys.keys[item.id];
    if (!key) {
      res.status(404).json({ error: 'Answer key not found' });
      return;
    }
    res.json({
      ...gradeItem(item, answer, key),
      explanation: key.explanation ?? null,
      evidence: key.evidence ?? null,
    });
  } catch (error) {
    console.error('[POST /api/lessons/:lessonId/check]', error);
    res.status(500).json({ error: 'Failed to check lesson answer' });
  }
});

lessonsRouter.put('/:lessonId/bookmark', requireAuth, async (req, res) => {
  try {
    const lesson = await loadLesson(req.params.lessonId);
    if (!lesson || !lesson.isPublished) {
      res.status(404).json({ error: 'Published lesson not found' });
      return;
    }
    if (typeof req.body?.saved !== 'boolean') {
      res.status(400).json({ error: 'saved must be a boolean' });
      return;
    }
    await db.collection('user_content_state')
      .doc(userContentStateId(req.uid!, 'lesson', lesson.id))
      .set({
        userId: req.uid,
        kind: 'lesson',
        contentId: lesson.id,
        skill: lesson.skill,
        saved: req.body.saved,
        ...(req.body.saved ? { savedAt: new Date().toISOString() } : {}),
        status: 'not-started',
        attemptCount: 0,
        updatedAt: new Date().toISOString(),
      }, { merge: true });
    res.json({ ok: true, saved: req.body.saved });
  } catch (error) {
    console.error('[PUT /api/lessons/:lessonId/bookmark]', error);
    res.status(500).json({ error: 'Failed to update lesson bookmark' });
  }
});

export const adminLessonsRouter = Router();
adminLessonsRouter.use(requireAdmin);

adminLessonsRouter.get('/', async (_req, res) => {
  try {
    res.json((await getCatalog('lesson')).filter((item) => item.kind === 'lesson'));
  } catch (error) {
    console.error('[GET /api/admin/lessons]', error);
    res.status(500).json({ error: 'Failed to fetch lessons' });
  }
});

adminLessonsRouter.post('/', async (req, res) => {
  try {
    const bundle = validateLessonBundle(req.body);
    const publicId = await allocatePublicId('lesson');
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.create(db.collection('lessons').doc(bundle.catalog.id), {
      ...bundle.catalog,
      publicId,
      createdAt: now,
      updatedAt: now,
      createdBy: req.uid,
      updatedBy: req.uid,
    });
    batch.create(db.collection('lesson_content').doc(bundle.catalog.id), bundle.content);
    batch.create(db.collection('lesson_keys').doc(bundle.catalog.id), bundle.keys);
    await batch.commit();
    invalidateCatalog('lesson');
    res.status(201).json({ ...bundle.catalog, publicId, createdAt: now, updatedAt: now });
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid lesson data', details: error.message });
      return;
    }
    console.error('[POST /api/admin/lessons]', error);
    res.status(500).json({ error: 'Failed to create lesson' });
  }
});

adminLessonsRouter.put('/:lessonId', async (req, res) => {
  try {
    const current = await loadLesson(req.params.lessonId);
    if (!current) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    const bundle = validateLessonBundle(req.body);
    if (bundle.catalog.id !== current.id || bundle.catalog.version <= current.version) {
      res.status(400).json({ error: 'Lesson ID must match and version must increase' });
      return;
    }
    const publicId = current.publicId ?? await allocatePublicId('lesson');
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.set(db.collection('lessons').doc(current.id), {
      ...bundle.catalog,
      publicId,
      createdAt: current.createdAt,
      updatedAt: now,
      updatedBy: req.uid,
    });
    batch.set(db.collection('lesson_content').doc(current.id), bundle.content);
    batch.set(db.collection('lesson_keys').doc(current.id), bundle.keys);
    await batch.commit();
    invalidateCatalog('lesson');
    res.json({ ...bundle.catalog, publicId, updatedAt: now });
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid lesson data', details: error.message });
      return;
    }
    console.error('[PUT /api/admin/lessons/:lessonId]', error);
    res.status(500).json({ error: 'Failed to update lesson' });
  }
});

adminLessonsRouter.delete('/:lessonId', async (req, res) => {
  try {
    const lesson = await loadLesson(req.params.lessonId);
    if (!lesson) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    const batch = db.batch();
    batch.delete(db.collection('lessons').doc(lesson.id));
    batch.delete(db.collection('lesson_content').doc(lesson.id));
    batch.delete(db.collection('lesson_keys').doc(lesson.id));
    const states = await db.collection('user_content_state')
      .where('contentId', '==', lesson.id)
      .get();
    states.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    invalidateCatalog('lesson');
    res.json({ ok: true, statesDeleted: states.size });
  } catch (error) {
    console.error('[DELETE /api/admin/lessons/:lessonId]', error);
    res.status(500).json({ error: 'Failed to delete lesson' });
  }
});
