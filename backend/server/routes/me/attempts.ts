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
    if (!req.uid) {
      res.json({ persisted: false, attempt: publicAttempt, review: graded.review, streak: null });
      return;
    }

    const now = new Date();
    const attemptRef = db.collection('attempts').doc();
    const stateRef = db.collection('user_content_state').doc(userContentStateId(req.uid, 'exam', bundle.exam.id));
    const draftRef = db.collection('exam_drafts').doc(`${req.uid}_${bundle.exam.id}`);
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
        kind: 'exam',
        contentId: bundle.exam.id,
        skill: bundle.exam.skill,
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
      const stats = qualifyDailyCompletion(oldStats, req.uid!, 'exam', bundle.exam.id, now);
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
    const snapshot = await query.orderBy('createdAt', 'desc').limit(rawLimit).get();
    res.json(snapshot.docs.map((doc) => attemptView(doc.id, doc.data())));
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
