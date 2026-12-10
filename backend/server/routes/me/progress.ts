import { Router } from 'express';
import type { UserContentStateDoc, UserStatsDoc } from '../../models/content.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { currentStreak, dailyGoalStatus, qualifyDailyCompletion } from '../../services/streak.js';
import { progressView, userContentStateId } from '../../services/userState.js';
import { loadLessonBundle } from '../../services/lessonContent.js';
import { loadTipBundle } from '../../services/tipContent.js';
import { db } from '../../firebase.js';

export const lessonProgressRouter = Router();
lessonProgressRouter.use(requireAuth);

export const tipProgressRouter = Router();
tipProgressRouter.use(requireAuth);

lessonProgressRouter.put('/:lessonId/progress', async (req, res) => {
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
    const questionCorrect = Number(req.body?.questionCorrect);
    const questionTotal = Number(req.body?.questionTotal);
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
    const hasQuestionProgress = Number.isFinite(questionCorrect) && Number.isFinite(questionTotal) && questionTotal > 0;
    const progress = hasQuestionProgress
      ? progressView(Math.max(0, Math.min(questionCorrect, questionTotal)), questionTotal)
      : progressView(uniqueDone.length, blockIds.length);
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
        ...(bundle.lesson.skill ? { skill: bundle.lesson.skill } : {}),
        saved: state?.saved ?? false,
        ...(state?.savedAt ? { savedAt: state.savedAt } : {}),
        status,
        progress,
        lastBlockIndex,
        doneBlockIds: uniqueDone,
        ...(complete ? { completedAt: state?.completedAt ?? now.toISOString() } : {}),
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

tipProgressRouter.put('/:tipId/progress', async (req, res) => {
  try {
    const bundle = await loadTipBundle(req.params.tipId);
    if (!bundle || !bundle.tip.isPublished) {
      res.status(404).json({ error: 'Tipp not found' });
      return;
    }
    if (bundle.tip.isProOnly && req.isPro !== true) {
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
      res.status(400).json({ error: 'Tipp progress is invalid' });
      return;
    }
    const uniqueDone = [...new Set(doneBlockIds as string[])];
    const complete = blockIds.length > 0 && uniqueDone.length === blockIds.length;
    const now = new Date();
    const stateRef = db.collection('user_content_state')
      .doc(userContentStateId(req.uid!, 'tip', bundle.tip.id));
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
        kind: 'tip',
        contentId: bundle.tip.id,
        ...(bundle.tip.skill ? { skill: bundle.tip.skill } : {}),
        saved: state?.saved ?? false,
        ...(state?.savedAt ? { savedAt: state.savedAt } : {}),
        status,
        progress: progressView(uniqueDone.length, blockIds.length),
        lastBlockIndex,
        doneBlockIds: uniqueDone,
        ...(complete ? { completedAt: state?.completedAt ?? now.toISOString() } : {}),
        updatedAt: now.toISOString(),
      };
      transaction.set(stateRef, updated, { merge: true });

      if (complete && previousStatus !== 'completed') {
        const stats = qualifyDailyCompletion(
          statsSnapshot.data() as UserStatsDoc | undefined,
          req.uid!,
          'tip',
          bundle.tip.id,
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
    console.error('[PUT /api/tipps/:tipId/progress]', error);
    res.status(500).json({ error: 'Failed to save tipp progress' });
  }
});
