import { Router } from 'express';
import type { UserStatsDoc } from '../../models/content.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { currentStreak, dailyGoalStatus } from '../../services/streak.js';
import { db } from '../../firebase.js';
import { ensureUserPublicId } from '../../services/publicIds.js';

export const meRouter = Router();
meRouter.use(requireAuth);

meRouter.post('/profile', async (req, res) => {
  try {
    res.json({ publicId: await ensureUserPublicId(req.uid!) });
  } catch (error) {
    console.error('[POST /api/me/profile]', error);
    res.status(500).json({ error: 'Failed to load user profile' });
  }
});

meRouter.get('/stats', async (req, res) => {
  try {
    const snapshot = await db.collection('user_stats').doc(req.uid!).get();
    const stats = snapshot.data() as UserStatsDoc | undefined;
    const now = new Date();
    const goal = dailyGoalStatus(stats, now);
    res.json({
      streak: {
        current: currentStreak(stats, now),
        longest: stats?.streak.longest ?? 0,
        qualifiedToday: goal.qualifiedToday,
        atRisk: goal.atRisk,
      },
      dailyGoal: stats?.dailyGoal ?? { count: 1, countsFrom: ['exam', 'lesson'] },
      remainingToday: goal.remainingToday,
    });
  } catch (error) {
    console.error('[GET /api/me/stats]', error);
    res.status(500).json({ error: 'Failed to fetch user stats' });
  }
});
