import { Router } from 'express';
import type { CatalogBase, ContentMode, ProductiveResponse, TestContentDoc, TestDoc, TestItem } from '@tiengduc/api-contracts';
import type { AnswerKeysDoc, UserContentStateDoc, UserStatsDoc } from '../models/content.js';
import { isModeAvailable, testMayPause, timedDurationSeconds } from '../services/modes.js';
import { db } from '../firebase.js';
import { optionalAuth, requireAdmin, requireAuth } from '../middleware/requireAuth.js';
import { signedAudioUrl } from '../services/audio.js';
import { getCatalog, getCatalogItem, invalidateCatalog, readDocument } from '../services/catalogCache.js';
import { gradeAttempt, gradeItem } from '../services/grading.js';
import { currentStreak, dailyGoalStatus, qualifyDailyCompletion } from '../services/streak.js';
import { deriveContentStatus, progressView, toStateView, userContentStateId } from '../services/userState.js';
import { getVocabEntries, invalidateVocabIndex } from '../services/vocabIndex.js';
import { withoutUserId } from '../services/publicAttempt.js';
import { toTestFrontendView } from '../services/publicCatalog.js';
import { allocatePublicId } from '../services/publicIds.js';
import { ContentValidationError, validateTestBundle } from '../validation/content.js';

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringQuery(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function asTest(value: CatalogBase): TestDoc {
  return value as TestDoc;
}

function timestampString(value: unknown, fallback = new Date().toISOString()): string {
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (isRecord(value) && typeof value.toDate === 'function') {
    const date = (value.toDate as () => Date)();
    return date.toISOString();
  }
  return fallback;
}

function userStateFrom(data: JsonRecord | undefined): UserContentStateDoc | undefined {
  if (!data) return undefined;
  return {
    ...(data as unknown as UserContentStateDoc),
    updatedAt: timestampString(data.updatedAt),
    ...(data.savedAt ? { savedAt: timestampString(data.savedAt) } : {}),
    ...(data.completedAt ? { completedAt: timestampString(data.completedAt) } : {}),
  };
}

function matchesDuration(test: TestDoc, duration?: string): boolean {
  if (!duration || duration === 'all') return true;
  const minutes = test.timing.durationMinutes;
  if (duration === 'lte30') return minutes <= 30;
  if (duration === '60-65') return minutes >= 60 && minutes <= 65;
  if (duration === '90') return minutes >= 90;
  return false;
}

function matchesSearch(item: TestDoc, query?: string): boolean {
  if (!query) return true;
  const needle = query.toLocaleLowerCase();
  return item.title.toLocaleLowerCase().includes(needle) ||
    item.description.vi.toLocaleLowerCase().includes(needle) ||
    item.topics.some((topic) => topic.toLocaleLowerCase().includes(needle));
}

async function loadTest(testId: string): Promise<TestDoc | undefined> {
  const value = await getCatalogItem('test', testId);
  return value ? asTest(value) : undefined;
}

async function loadTestBundle(testId: string) {
  const [test, content, keys] = await Promise.all([
    loadTest(testId),
    readDocument('test_content', testId),
    readDocument('test_keys', testId),
  ]);
  if (!test || !content) return undefined;
  return {
    test,
    content: content as TestContentDoc,
    keys: (keys ?? { contentId: testId, version: test.version, keys: {} }) as AnswerKeysDoc,
  };
}

async function readUserState(userId: string, kind: 'test', contentId: string) {
  const data = await readDocument('user_content_state', userContentStateId(userId, kind, contentId));
  return userStateFrom(data as JsonRecord | undefined);
}

async function responseParts(
  testId: string,
  content: TestContentDoc,
  durationSeconds: number
): Promise<TestContentDoc> {
  const expiresAt = Date.now() + Math.max(durationSeconds, 60) * 1000 + 15 * 60 * 1000;
  return {
    ...content,
    parts: await Promise.all(content.parts.map(async (part) => ({
      ...part,
      stimuli: await Promise.all(part.stimuli.map(async (stimulus) => {
        if (stimulus.type !== 'audio') return stimulus;
        return {
          ...stimulus,
          url: await signedAudioUrl(stimulus.url, expiresAt),
        };
      })),
    }))),
  };
}

async function glossaryFor(ids: string[]) {
  if (!ids.length) return {};
  const wanted = new Set(ids);
  const entries = await getVocabEntries();
  return Object.fromEntries(
    entries.filter((entry) => wanted.has(entry.id)).map((entry) => [entry.id, entry])
  );
}

function allItems(content: TestContentDoc): TestItem[] {
  return content.parts.flatMap((part) => part.items);
}

function answersFrom(value: unknown): Record<string, string> | undefined {
  if (!isRecord(value)) return undefined;
  const result: Record<string, string> = {};
  for (const [key, answer] of Object.entries(value)) {
    if (typeof answer !== 'string') return undefined;
    result[key] = answer;
  }
  return result;
}

async function userStateList(userId?: string) {
  if (!userId) return new Map<string, UserContentStateDoc>();
  const snapshot = await db.collection('user_content_state').where('userId', '==', userId).get();
  return new Map(snapshot.docs
    .filter((doc) => doc.get('kind') === 'test')
    .map((doc) => [String(doc.get('contentId')), userStateFrom(doc.data() as JsonRecord)!]));
}

function stateSummary(state: UserContentStateDoc | undefined, hasDraft: boolean) {
  return {
    ...toStateView(state),
    status: deriveContentStatus('test', state, hasDraft),
  };
}

export const testsRouter = Router();

testsRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const skill = stringQuery(req.query.skill) ?? 'lesen';
    const level = stringQuery(req.query.level);
    const provider = stringQuery(req.query.provider);
    const duration = stringQuery(req.query.duration);
    const query = stringQuery(req.query.q);
    const status = stringQuery(req.query.status);
    const [catalog, states] = await Promise.all([getCatalog('test'), userStateList(req.uid)]);
    const items = catalog
      .map(asTest)
      .filter((test) => test.isPublished)
      .filter((test) => skill === 'all' || test.skill === skill)
      .filter((test) => !level || level === 'all' || test.level === level)
      .filter((test) => !provider || provider === 'all' || test.provider === provider)
      .filter((test) => matchesDuration(test, duration))
      .filter((test) => matchesSearch(test, query))
      .sort((left, right) => left.testNumber - right.testNumber || left.title.localeCompare(right.title))
      .map((test) => {
        const state = states.get(test.id);
        const user = req.uid ? stateSummary(state, state?.status === 'in-progress') : null;
        return { ...toTestFrontendView(test), user };
      })
      .filter((test) => !status || status === 'all' || test.user?.status === status);
    res.json(items);
  } catch (error) {
    console.error('[GET /api/tests]', error);
    res.status(500).json({ error: 'Failed to fetch tests' });
  }
});

testsRouter.get('/:testId', optionalAuth, async (req, res) => {
  try {
    const test = await loadTest(req.params.testId);
    if (!test || !test.isPublished) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    if (test.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const state = req.uid ? await readUserState(req.uid, 'test', test.id) : undefined;
    res.json({
      ...toTestFrontendView(test),
      user: req.uid ? stateSummary(state, state?.status === 'in-progress') : null,
    });
  } catch (error) {
    console.error('[GET /api/tests/:testId]', error);
    res.status(500).json({ error: 'Failed to fetch test' });
  }
});

testsRouter.post('/:testId/start', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadTestBundle(req.params.testId);
    if (!bundle || !bundle.test.isPublished) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    if (bundle.test.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const mode = req.body?.mode as ContentMode;
    if ((mode !== 'timed' && mode !== 'practice') || !isModeAvailable(bundle.test, mode)) {
      res.status(400).json({ error: 'Unsupported test mode' });
      return;
    }

    let draft: JsonRecord | null = null;
    let secondsRemaining = mode === 'timed' ? timedDurationSeconds(bundle.test) : null;
    if (req.uid) {
      const draftRef = db.collection('test_drafts').doc(`${req.uid}_${bundle.test.id}`);
      const existing = await draftRef.get();
      if (existing.exists) {
        const saved = existing.data() as JsonRecord;
        if (saved.testVersion === bundle.test.version) {
          draft = saved;
          if (saved.mode === 'timed' && !testMayPause(bundle.test)) {
            const updatedAt = new Date(timestampString(saved.updatedAt)).getTime();
            secondsRemaining = Math.max(
              0,
              Number(saved.secondsRemaining ?? 0) - Math.floor((Date.now() - updatedAt) / 1000)
            );
            draft = { ...saved, secondsRemaining };
          } else {
            secondsRemaining = typeof saved.secondsRemaining === 'number' ? saved.secondsRemaining : null;
          }
        } else {
          await draftRef.delete();
        }
      }
      if (!draft) {
        const now = new Date().toISOString();
        draft = {
          userId: req.uid,
          testId: bundle.test.id,
          testVersion: bundle.test.version,
          mode,
          answers: {},
          responses: {},
          activePartIndex: 0,
          currentItemIndex: 0,
          secondsRemaining,
          audioPlays: {},
          highlights: [],
          startedAt: now,
          updatedAt: now,
        };
        await draftRef.create(draft);
      } else if (draft.mode !== mode) {
        res.status(409).json({ error: 'An existing draft locks this test to its original mode', draft });
        return;
      }
    }

    const content = await responseParts(
      bundle.test.id,
      bundle.content,
      timedDurationSeconds(bundle.test)
    );
    const vocabIds = content.parts.flatMap((part) =>
      part.stimuli.flatMap((stimulus) => stimulus.type === 'text' ? stimulus.vocabIds ?? [] : [])
    );
    res.json({
      test: toTestFrontendView(bundle.test),
      content,
      draft,
      glossary: mode === 'practice' ? await glossaryFor(vocabIds) : {},
    });
  } catch (error) {
    console.error('[POST /api/tests/:testId/start]', error);
    res.status(500).json({ error: 'Failed to start test' });
  }
});

testsRouter.put('/:testId/draft', requireAuth, async (req, res) => {
  try {
    const bundle = await loadTestBundle(req.params.testId);
    if (!bundle || !bundle.test.isPublished) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    const answers = answersFrom(req.body?.answers);
    const mode = req.body?.mode;
    if (!answers || (mode !== 'timed' && mode !== 'practice') || !isModeAvailable(bundle.test, mode)) {
      res.status(400).json({ error: 'Draft mode or answers are invalid' });
      return;
    }
    const activePartIndex = Number(req.body?.activePartIndex);
    const currentItemIndex = Number(req.body?.currentItemIndex);
    if (
      !Number.isInteger(activePartIndex) ||
      activePartIndex < 0 ||
      activePartIndex >= bundle.content.parts.length ||
      !Number.isInteger(currentItemIndex) ||
      currentItemIndex < 0
    ) {
      res.status(400).json({ error: 'Draft cursor is invalid' });
      return;
    }
    const audioPlays = isRecord(req.body?.audioPlays) ? req.body.audioPlays : {};
    const highlights = Array.isArray(req.body?.highlights) ? req.body.highlights : [];
    const itemCount = allItems(bundle.content).length;
    const done = Object.keys(answers).length;
    const now = new Date().toISOString();
    const draft = {
      userId: req.uid!,
      testId: bundle.test.id,
      testVersion: bundle.test.version,
      mode,
      answers,
      ...(isRecord(req.body?.responses) ? { responses: req.body.responses } : {}),
      activePartIndex,
      currentItemIndex,
      secondsRemaining: mode === 'practice' ? null : Math.max(0, Number(req.body?.secondsRemaining) || 0),
      audioPlays,
      highlights,
      startedAt: stringQuery(req.body?.startedAt) ?? now,
      updatedAt: now,
    };
    const stateRef = db.collection('user_content_state').doc(userContentStateId(req.uid!, 'test', bundle.test.id));
    const draftRef = db.collection('test_drafts').doc(`${req.uid}_${bundle.test.id}`);
    const stateSnapshot = await stateRef.get();
    const previousState = stateSnapshot.data() as UserContentStateDoc | undefined;
    const batch = db.batch();
    batch.set(draftRef, draft);
    batch.set(stateRef, {
      ...previousState,
      userId: req.uid,
      kind: 'test',
      contentId: bundle.test.id,
      skill: bundle.test.skill,
      saved: previousState?.saved ?? false,
      ...(previousState?.savedAt ? { savedAt: previousState.savedAt } : {}),
      status: 'in-progress',
      progress: progressView(done, itemCount),
      attemptCount: previousState?.attemptCount ?? 0,
      updatedAt: now,
    }, { merge: true });
    await batch.commit();
    res.json({ ok: true, draft });
  } catch (error) {
    console.error('[PUT /api/tests/:testId/draft]', error);
    res.status(500).json({ error: 'Failed to save test draft' });
  }
});

testsRouter.get('/:testId/transcripts', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadTestBundle(req.params.testId);
    if (!bundle || !bundle.test.isPublished) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    if (bundle.test.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    if (req.uid) {
      const draft = await db.collection('test_drafts').doc(`${req.uid}_${bundle.test.id}`).get();
      if (draft.exists && draft.get('mode') === 'timed') {
        res.status(403).json({ error: 'Transcripts are hidden while a timed draft is in progress' });
        return;
      }
    }
    const transcripts = bundle.keys.transcripts ?? {};
    const vocabIds = Object.values(transcripts).flatMap((transcript) => transcript.vocabIds ?? []);
    res.json({ transcripts, glossary: await glossaryFor(vocabIds) });
  } catch (error) {
    console.error('[GET /api/tests/:testId/transcripts]', error);
    res.status(500).json({ error: 'Failed to fetch transcripts' });
  }
});

testsRouter.post('/:testId/check', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadTestBundle(req.params.testId);
    if (!bundle || !bundle.test.isPublished) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    if (bundle.test.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    if (req.body?.mode !== 'practice') {
      res.status(403).json({ error: 'Per-item checking is available only in practice mode' });
      return;
    }
    const itemId = stringQuery(req.body?.itemId);
    const answer = typeof req.body?.answer === 'string' ? req.body.answer : undefined;
    const item = allItems(bundle.content).find((candidate) => candidate.id === itemId);
    if (!item || answer === undefined) {
      res.status(400).json({ error: 'itemId and answer are required' });
      return;
    }
    const key = bundle.keys.keys[item.id];
    if (!key) {
      res.status(404).json({ error: 'Answer key not found' });
      return;
    }
    const grade = gradeItem(item, answer, key);
    res.json({
      ...grade,
      explanation: key.explanation ?? null,
      evidence: key.evidence ?? null,
    });
  } catch (error) {
    console.error('[POST /api/tests/:testId/check]', error);
    res.status(500).json({ error: 'Failed to check answer' });
  }
});

testsRouter.post('/:testId/submit', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadTestBundle(req.params.testId);
    if (!bundle || !bundle.test.isPublished) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    if (bundle.test.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const mode = req.body?.mode as ContentMode;
    const answers = answersFrom(req.body?.answers);
    if (!answers || (mode !== 'timed' && mode !== 'practice') || !isModeAvailable(bundle.test, mode)) {
      res.status(400).json({ error: 'Submission mode or answers are invalid' });
      return;
    }
    const responses = isRecord(req.body?.responses)
      ? req.body.responses as Record<string, ProductiveResponse>
      : undefined;
    const graded = gradeAttempt({
      test: bundle.test,
      parts: bundle.content.parts,
      keys: bundle.keys,
      mode,
      answers,
      responses,
      timeSpentSeconds: Number(req.body?.timeSpentSeconds) || 0,
      userId: req.uid,
    });
    const publicAttempt = withoutUserId(graded.attempt);
    if (!req.uid) {
      res.json({ persisted: false, attempt: publicAttempt, review: graded.review, streak: null });
      return;
    }

    const now = new Date();
    const attemptRef = db.collection('attempts').doc();
    const stateRef = db.collection('user_content_state').doc(userContentStateId(req.uid, 'test', bundle.test.id));
    const draftRef = db.collection('test_drafts').doc(`${req.uid}_${bundle.test.id}`);
    const statsRef = db.collection('user_stats').doc(req.uid);
    let streakResponse: ReturnType<typeof dailyGoalStatus> & { current: number; longest: number };
    await db.runTransaction(async (transaction) => {
      const [stateSnapshot, statsSnapshot] = await Promise.all([
        transaction.get(stateRef),
        transaction.get(statsRef),
      ]);
      const oldState = stateSnapshot.data() as UserContentStateDoc | undefined;
      const oldStats = statsSnapshot.data() as UserStatsDoc | undefined;
      const persistedAttempt = { ...graded.attempt, userId: req.uid, createdAt: now.toISOString(), submittedAt: now.toISOString() };
      const attemptCount = (oldState?.attemptCount ?? 0) + 1;
      transaction.create(attemptRef, persistedAttempt);
      transaction.set(stateRef, {
        ...oldState,
        userId: req.uid,
        kind: 'test',
        contentId: bundle.test.id,
        skill: bundle.test.skill,
        saved: oldState?.saved ?? false,
        ...(oldState?.savedAt ? { savedAt: oldState.savedAt } : {}),
        status: 'completed',
        progress: progressView(allItems(bundle.content).length, allItems(bundle.content).length),
        lastScore: graded.attempt.score,
        bestPercentage: mode === 'timed'
          ? Math.max(oldState?.bestPercentage ?? 0, graded.attempt.score.percentage)
          : oldState?.bestPercentage,
        attemptCount,
        lastAttemptId: attemptRef.id,
        updatedAt: now.toISOString(),
      }, { merge: true });
      transaction.delete(draftRef);
      const stats = qualifyDailyCompletion(oldStats, req.uid!, 'test', bundle.test.id, now);
      transaction.set(statsRef, stats);
      streakResponse = {
        ...dailyGoalStatus(stats, now),
        current: currentStreak(stats, now),
        longest: stats.streak.longest,
      };
    });
    const vocabIds = bundle.content.parts.flatMap((part) =>
      part.stimuli.flatMap((stimulus) => stimulus.type === 'text' ? stimulus.vocabIds ?? [] : [])
    );
    const transcriptIds = Object.values(bundle.keys.transcripts ?? {}).flatMap((transcript) => transcript.vocabIds ?? []);
    res.json({
      persisted: true,
      attempt: { id: attemptRef.id, ...publicAttempt, date: now.toISOString() },
      review: graded.review,
      glossary: mode === 'practice' ? await glossaryFor([...vocabIds, ...transcriptIds]) : {},
      transcripts: bundle.keys.transcripts ?? {},
      streak: streakResponse!,
    });
  } catch (error) {
    console.error('[POST /api/tests/:testId/submit]', error);
    res.status(500).json({ error: 'Failed to submit test' });
  }
});

testsRouter.put('/:testId/bookmark', requireAuth, async (req, res) => {
  try {
    const test = await loadTest(req.params.testId);
    if (!test || !test.isPublished) {
      res.status(404).json({ error: 'Published test not found' });
      return;
    }
    const saved = req.body?.saved;
    if (typeof saved !== 'boolean') {
      res.status(400).json({ error: 'saved must be a boolean' });
      return;
    }
    const ref = db.collection('user_content_state').doc(userContentStateId(req.uid!, 'test', test.id));
    await ref.set({
      userId: req.uid,
      kind: 'test',
      contentId: test.id,
      skill: test.skill,
      saved,
      ...(saved ? { savedAt: new Date().toISOString() } : {}),
      status: 'not-started',
      attemptCount: 0,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
    res.json({ ok: true, saved });
  } catch (error) {
    console.error('[PUT /api/tests/:testId/bookmark]', error);
    res.status(500).json({ error: 'Failed to update bookmark' });
  }
});

export const adminTestsRouter = Router();
adminTestsRouter.use(requireAdmin);

adminTestsRouter.get('/', async (_req, res) => {
  try {
    res.json((await getCatalog('test')).filter((item) => item.kind === 'test'));
  } catch (error) {
    console.error('[GET /api/admin/tests]', error);
    res.status(500).json({ error: 'Failed to fetch tests' });
  }
});

adminTestsRouter.post('/', async (req, res) => {
  try {
    const bundle = validateTestBundle(req.body);
    const publicId = await allocatePublicId('test');
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.create(db.collection('tests').doc(bundle.catalog.id), {
      ...bundle.catalog,
      publicId,
      createdAt: now,
      updatedAt: now,
      createdBy: req.uid,
      updatedBy: req.uid,
    });
    batch.create(db.collection('test_content').doc(bundle.catalog.id), bundle.content);
    batch.create(db.collection('test_keys').doc(bundle.catalog.id), bundle.keys);
    await batch.commit();
    invalidateCatalog('test');
    res.status(201).json({ ...bundle.catalog, publicId, createdAt: now, updatedAt: now });
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid test data', details: error.message });
      return;
    }
    console.error('[POST /api/admin/tests]', error);
    res.status(500).json({ error: 'Failed to create test' });
  }
});

adminTestsRouter.put('/:testId', async (req, res) => {
  try {
    const current = await loadTest(req.params.testId);
    if (!current) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    const bundle = validateTestBundle(req.body);
    if (bundle.catalog.id !== current.id || bundle.catalog.version <= current.version) {
      res.status(400).json({ error: 'Test ID must match and version must increase' });
      return;
    }
    const publicId = current.publicId ?? await allocatePublicId('test');
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.set(db.collection('tests').doc(current.id), {
      ...bundle.catalog,
      publicId,
      createdAt: current.createdAt,
      updatedAt: now,
      updatedBy: req.uid,
    });
    batch.set(db.collection('test_content').doc(current.id), bundle.content);
    batch.set(db.collection('test_keys').doc(current.id), bundle.keys);
    await batch.commit();
    invalidateCatalog('test');
    res.json({ ...bundle.catalog, publicId, updatedAt: now });
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid test data', details: error.message });
      return;
    }
    console.error('[PUT /api/admin/tests/:testId]', error);
    res.status(500).json({ error: 'Failed to update test' });
  }
});

adminTestsRouter.delete('/:testId', async (req, res) => {
  try {
    const test = await loadTest(req.params.testId);
    if (!test) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    const batch = db.batch();
    batch.delete(db.collection('tests').doc(test.id));
    batch.delete(db.collection('test_content').doc(test.id));
    batch.delete(db.collection('test_keys').doc(test.id));
    const drafts = await db.collection('test_drafts').where('testId', '==', test.id).get();
    drafts.docs.forEach((doc) => batch.delete(doc.ref));
    const states = await db.collection('user_content_state').where('contentId', '==', test.id).get();
    states.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    invalidateCatalog('test');
    res.json({ ok: true, draftsDeleted: drafts.size, statesDeleted: states.size });
  } catch (error) {
    console.error('[DELETE /api/admin/tests/:testId]', error);
    res.status(500).json({ error: 'Failed to delete test' });
  }
});

export const testAdminGuard = requireAdmin;
