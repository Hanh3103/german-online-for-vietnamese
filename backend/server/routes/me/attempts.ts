import { Router } from 'express';
import type { ContentMode, ProductiveResponse } from '@tiengduc/api-contracts';
import type { UserContentStateDoc, UserStatsDoc } from '../../models/content.js';
import { optionalAuth } from '../../middleware/optionalAuth.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { db } from '../../firebase.js';
import { getCatalogItem, readDocument } from '../../services/catalogCache.js';
import { withoutUserId } from '../../services/publicAttempt.js';
import { isModeAvailable } from '../../services/modes.js';
import { gradeAttempt } from '../../services/grading.js';
import { currentStreak, dailyGoalStatus, qualifyDailyCompletion } from '../../services/streak.js';
import { progressView, userContentStateId } from '../../services/userState.js';
import {
  allItems,
  answersFrom,
  glossaryFor,
  isRecord as isExamRecord,
  loadExamBundle,
} from '../../services/examContent.js';

export const attemptsRouter = Router();
attemptsRouter.use(requireAuth);
export const examSubmissionRouter = Router();
examSubmissionRouter.post('/:examId/submit', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadExamBundle(req.params.examId);
    if (!bundle || !bundle.exam.isPublished) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    if (bundle.exam.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const mode = req.body?.mode as ContentMode;
    const answers = answersFrom(req.body?.answers);
    if (!answers || (mode !== 'timed' && mode !== 'practice') || !isModeAvailable(bundle.exam, mode)) {
      res.status(400).json({ error: 'Submission mode or answers are invalid' });
      return;
    }
    const responses = isExamRecord(req.body?.responses)
      ? req.body.responses as Record<string, ProductiveResponse>
      : undefined;
    const graded = gradeAttempt({
      exam: bundle.exam,
      parts: bundle.content.parts,
      keys: bundle.keys,
      mode,
      answers,
      responses,
      timeSpentSeconds: Number(req.body?.timeSpentSeconds) || 0,
      userId: req.uid,
    });
    const publicAttempt = withoutUserId(graded.attempt);
    const items = allItems(bundle.content);
    const allAnswered = items.every((item) => {
      if (item.type === 'writing' || item.type === 'speaking') {
        const response = responses?.[item.id];
        return !!(response && ((typeof response.text === 'string' && response.text.trim()) || typeof response.storagePath === 'string'));
      }
      return typeof answers[item.id] === 'string' && answers[item.id].length > 0;
    });
    const allCorrect = items.length > 0 && items.every((item) => graded.attempt.results[item.id]?.correct === true);
    const completed = allAnswered && allCorrect;
    const correctCount = items.filter((item) => graded.attempt.results[item.id]?.correct === true).length;
    const userState = {
      status: completed ? 'completed' : 'in-progress',
      progress: progressView(correctCount, items.length),
      lastScore: graded.attempt.score,
    } as const;

    if (!req.uid) {
      res.json({ persisted: false, attempt: publicAttempt, review: graded.review, streak: null, userState });
      return;
    }

    const now = new Date();
    const attemptId = `${req.uid}_${bundle.exam.id}`;
    const attemptRef = db.collection('attempts').doc(attemptId);
    const stateRef = db.collection('user_content_state').doc(userContentStateId(req.uid, 'exam', bundle.exam.id));
    const draftRef = db.collection('exam_drafts').doc(`${req.uid}_${bundle.exam.id}`);
    const statsRef = db.collection('user_stats').doc(req.uid);
    let streakResponse: ReturnType<typeof dailyGoalStatus> & { current: number; longest: number } | undefined;
    await db.runTransaction(async (transaction) => {
      const [stateSnapshot, statsSnapshot] = await Promise.all([
        transaction.get(stateRef),
        transaction.get(statsRef),
      ]);
      const oldState = stateSnapshot.data() as UserContentStateDoc | undefined;
      const oldStats = statsSnapshot.data() as UserStatsDoc | undefined;
      const persistedAttempt = { ...graded.attempt, userId: req.uid, createdAt: now.toISOString(), submittedAt: now.toISOString() };
      const nextStatus = completed ? 'completed' : 'in-progress';
      transaction.set(attemptRef, persistedAttempt, { merge: false });
      transaction.set(stateRef, {
        ...oldState,
        userId: req.uid,
        kind: 'exam',
        contentId: bundle.exam.id,
        skill: bundle.exam.skill,
        saved: oldState?.saved ?? false,
        ...(oldState?.savedAt ? { savedAt: oldState.savedAt } : {}),
        status: nextStatus,
        progress: progressView(correctCount, items.length),
        lastScore: graded.attempt.score,
        bestPercentage: mode === 'timed'
          ? Math.max(oldState?.bestPercentage ?? 0, graded.attempt.score.percentage)
          : oldState?.bestPercentage,
        lastMode: mode,
        ...(completed ? { completedAt: oldState?.completedAt ?? now.toISOString() } : {}),
        updatedAt: now.toISOString(),
      }, { merge: true });
      transaction.delete(draftRef);
      if (completed) {
        const stats = qualifyDailyCompletion(oldStats, req.uid!, 'exam', bundle.exam.id, now);
        transaction.set(statsRef, stats);
        streakResponse = {
          ...dailyGoalStatus(stats, now),
          current: currentStreak(stats, now),
          longest: stats.streak.longest,
        };
      } else if (oldStats) {
        streakResponse = {
          ...dailyGoalStatus(oldStats, now),
          current: currentStreak(oldStats, now),
          longest: oldStats.streak.longest,
        };
      }
    });

    try {
      const oldAttempts = await db.collection('attempts')
        .where('userId', '==', req.uid)
        .where('examId', '==', bundle.exam.id)
        .get();
      const stale = oldAttempts.docs.filter((doc) => doc.id !== attemptId);
      if (stale.length > 0) {
        const batch = db.batch();
        stale.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      }
    } catch (cleanupError) {
      console.error('[POST /api/exams/:examId/submit] attempt cleanup failed', cleanupError);
    }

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
      streak: streakResponse ?? null,
      userState,
    });
  } catch (error) {
    console.error('[POST /api/exams/:examId/submit]', error);
    res.status(500).json({ error: 'Failed to submit exam' });
  }
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function attemptView(id: string, data: Record<string, unknown>) {
  return { id, ...withoutUserId(data) };
}

attemptsRouter.get('/', async (req, res) => {
  try {
    const rawLimit = Number(req.query.limit ?? 50);
    if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 100) {
      res.status(400).json({ error: 'limit must be between 1 and 100' });
      return;
    }
    let query = db.collection('attempts').where('userId', '==', req.uid);
    if (typeof req.query.examId === 'string' && req.query.examId.trim()) {
      query = query.where('examId', '==', req.query.examId.trim());
    }
    // Avoid a composite-index requirement by sorting in memory.
    const snapshot = await query.get();
    const sorted = snapshot.docs
      .slice()
      .sort((a, b) => {
        const av = String((a.data() as Record<string, unknown>).createdAt ?? '');
        const bv = String((b.data() as Record<string, unknown>).createdAt ?? '');
        return bv.localeCompare(av);
      })
      .slice(0, rawLimit);
    res.json(sorted.map((doc) => attemptView(doc.id, doc.data())));
  } catch (error) {
    console.error('[GET /api/attempts]', error);
    res.status(500).json({ error: 'Failed to fetch attempts' });
  }
});

attemptsRouter.get('/:attemptId', async (req, res) => {
  try {
    const snapshot = await db.collection('attempts').doc(req.params.attemptId).get();
    if (!snapshot.exists || snapshot.get('userId') !== req.uid) {
      res.status(404).json({ error: 'Attempt not found' });
      return;
    }
    const attempt = snapshot.data()!;
    const publicAttempt = attemptView(snapshot.id, attempt);
    const exam = await getCatalogItem('exam', String(attempt.examId));
    if (!exam || exam.version !== attempt.examVersion) {
      res.json({
        ...publicAttempt,
        review: null,
        reviewUnavailable: true,
      });
      return;
    }
    const keys = await readDocument('exam_keys', String(attempt.examId));
    const storedResults = isRecord(attempt.results) ? attempt.results : {};
    const answerKeys = isRecord(keys) && isRecord(keys.keys) ? keys.keys : {};
    const review = Object.fromEntries(Object.entries(storedResults).map(([itemId, result]) => {
      const key = answerKeys[itemId];
      return [
        itemId,
        {
          ...(isRecord(result) ? result : {}),
          ...(isRecord(key) && isRecord(key.explanation) ? { explanation: key.explanation } : {}),
          ...(isRecord(key) && isRecord(key.evidence) ? { evidence: key.evidence } : {}),
        },
      ];
    }));
    res.json({ ...publicAttempt, review, reviewUnavailable: false });
  } catch (error) {
    console.error('[GET /api/attempts/:attemptId]', error);
    res.status(500).json({ error: 'Failed to fetch attempt' });
  }
});
