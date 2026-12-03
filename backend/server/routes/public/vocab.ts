import { Router } from 'express';
import { optionalAuth } from '../../middleware/optionalAuth.js';
import { db } from '../../firebase.js';
import { searchVocab } from '../../services/vocabIndex.js';

export const vocabRouter = Router();

vocabRouter.get('/lookup', optionalAuth, async (req, res) => {
  try {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const limit = Number(req.query.limit ?? 5);
    if (!query || !Number.isInteger(limit) || limit < 1 || limit > 20) {
      res.status(400).json({ error: 'q and a limit between 1 and 20 are required' });
      return;
    }
    const results = await searchVocab(query, limit);
    let savedIds = new Set<string>();
    if (req.uid && results.length) {
      const snapshots = await Promise.all(results.map(({ entry }) =>
        db.collection('user_vocab').doc(`${req.uid}_${entry.id}`).get()
      ));
      savedIds = new Set(snapshots.flatMap((snapshot, index) => snapshot.exists ? [results[index].entry.id] : []));
    }
    res.json({
      results: results.map(({ entry, matchType }) => ({
        entry,
        matchType,
        saved: req.uid ? savedIds.has(entry.id) : null,
      })),
    });
  } catch (error) {
    console.error('[GET /api/vocab/lookup]', error);
    res.status(500).json({ error: 'Failed to look up vocabulary' });
  }
});

vocabRouter.get('/entries/:id', async (req, res) => {
  try {
    const snapshot = await db.collection('vocab_entries').doc(req.params.id).get();
    if (!snapshot.exists || snapshot.get('deprecated') === true) {
      res.status(404).json({ error: 'Vocabulary entry not found' });
      return;
    }
    res.json({ id: snapshot.id, ...snapshot.data() });
  } catch (error) {
    console.error('[GET /api/vocab/entries/:id]', error);
    res.status(500).json({ error: 'Failed to fetch vocabulary entry' });
  }
});
