import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { db } from '../firebase.js';
import { getCatalogItem, readDocument } from '../services/catalogCache.js';
import { withoutUserId } from '../services/publicAttempt.js';

export const attemptsRouter = Router();
attemptsRouter.use(requireAuth);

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
    if (typeof req.query.testId === 'string' && req.query.testId.trim()) {
      query = query.where('testId', '==', req.query.testId.trim());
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
    const test = await getCatalogItem('test', String(attempt.testId));
    if (!test || test.version !== attempt.testVersion) {
      res.json({
        ...publicAttempt,
        review: null,
        reviewUnavailable: true,
      });
      return;
    }
    const keys = await readDocument('test_keys', String(attempt.testId));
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
