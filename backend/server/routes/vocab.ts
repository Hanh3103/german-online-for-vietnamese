import { Router } from 'express';
import type { VocabSource } from '@tiengduc/api-contracts';
import type { UserVocabDoc } from '../models/content.js';
import { optionalAuth, requireAuth } from '../middleware/requireAuth.js';
import { db } from '../firebase.js';
import { getVocabEntries, invalidateVocabIndex, searchVocab } from '../services/vocabIndex.js';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validSource(value: unknown): VocabSource | undefined {
  if (!isRecord(value) || (value.kind !== 'test' && value.kind !== 'lesson')) return undefined;
  if (typeof value.contentId !== 'string' || !value.contentId.trim()) return undefined;
  if (value.stimulusId !== undefined && typeof value.stimulusId !== 'string') return undefined;
  if (value.sentence !== undefined && typeof value.sentence !== 'string') return undefined;
  return {
    kind: value.kind,
    contentId: value.contentId.trim(),
    ...(typeof value.stimulusId === 'string' ? { stimulusId: value.stimulusId } : {}),
    ...(typeof value.sentence === 'string' ? { sentence: value.sentence } : {}),
  };
}

function normalize(value: string) {
  return value.normalize('NFC').trim().toLocaleLowerCase();
}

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

vocabRouter.get('/notebook', requireAuth, async (req, res) => {
  try {
    const limitRaw = Number(req.query.limit ?? 50);
    if (!Number.isInteger(limitRaw) || limitRaw < 1 || limitRaw > 100) {
      res.status(400).json({ error: 'limit must be between 1 and 100' });
      return;
    }
    const snapshot = await db.collection('user_vocab')
      .where('userId', '==', req.uid)
      .orderBy('savedAt', 'desc')
      .get();
    const entries = await getVocabEntries();
    const entriesById = new Map(entries.map((entry) => [entry.id, entry]));
    const query = typeof req.query.q === 'string' ? normalize(req.query.q) : '';
    const level = typeof req.query.level === 'string' ? req.query.level.toLowerCase() : '';
    const pos = typeof req.query.pos === 'string' ? req.query.pos.toLowerCase() : '';
    const source = typeof req.query.source === 'string' ? req.query.source : '';
    const sort = req.query.sort === 'alpha' ? 'alpha' : 'savedAt';
    const items = snapshot.docs
      .map((doc) => {
        const saved = doc.data() as UserVocabDoc;
        const entry = entriesById.get(saved.entryId);
        return entry ? { entry, note: saved.note ?? '', sources: saved.sources ?? [], savedAt: saved.savedAt } : undefined;
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .filter((item) => !level || item.entry.level === level)
      .filter((item) => !pos || item.entry.pos.toLowerCase() === pos)
      .filter((item) => !source || item.sources.some((itemSource) => itemSource.kind === source))
      .filter((item) => !query ||
        normalize(item.entry.lemma).includes(query) ||
        item.entry.forms.some((form) => normalize(form).includes(query)) ||
        Object.values(item.entry.meaning).some((meaning) => normalize(meaning).includes(query)))
      .sort((left, right) => sort === 'alpha'
        ? left.entry.lemma.localeCompare(right.entry.lemma)
        : right.savedAt.localeCompare(left.savedAt));
    const offset = typeof req.query.cursor === 'string' ? Math.max(0, Number(req.query.cursor) || 0) : 0;
    const page = items.slice(offset, offset + limitRaw);
    res.json({
      items: page,
      nextCursor: offset + limitRaw < items.length ? String(offset + limitRaw) : null,
      total: items.length,
    });
  } catch (error) {
    console.error('[GET /api/vocab/notebook]', error);
    res.status(500).json({ error: 'Failed to fetch vocabulary notebook' });
  }
});

vocabRouter.get('/notebook/ids', requireAuth, async (req, res) => {
  try {
    const snapshot = await db.collection('user_vocab').where('userId', '==', req.uid).get();
    res.json({ ids: snapshot.docs.map((doc) => doc.get('entryId')).filter((id) => typeof id === 'string') });
  } catch (error) {
    console.error('[GET /api/vocab/notebook/ids]', error);
    res.status(500).json({ error: 'Failed to fetch saved vocabulary ids' });
  }
});

vocabRouter.put('/notebook/:entryId', requireAuth, async (req, res) => {
  try {
    const entryId = req.params.entryId;
    const entrySnapshot = await db.collection('vocab_entries').doc(entryId).get();
    if (!entrySnapshot.exists || entrySnapshot.get('deprecated') === true) {
      res.status(404).json({ error: 'Vocabulary entry not found' });
      return;
    }
    const source = req.body?.source === undefined ? undefined : validSource(req.body.source);
    if (req.body?.source !== undefined && !source) {
      res.status(400).json({ error: 'source is invalid' });
      return;
    }
    if (req.body?.note !== undefined && typeof req.body.note !== 'string') {
      res.status(400).json({ error: 'note must be a string' });
      return;
    }
    const ref = db.collection('user_vocab').doc(`${req.uid}_${entryId}`);
    const snapshot = await ref.get();
    const current = snapshot.data() as UserVocabDoc | undefined;
    const sources = [...(current?.sources ?? [])];
    if (source && !sources.some((item) =>
      item.contentId === source.contentId && item.stimulusId === source.stimulusId
    )) {
      sources.push(source);
    }
    const saved: UserVocabDoc = {
      userId: req.uid!,
      entryId,
      ...(typeof req.body.note === 'string' ? { note: req.body.note.trim() } : current?.note ? { note: current.note } : {}),
      sources,
      savedAt: current?.savedAt ?? new Date().toISOString(),
    };
    await ref.set(saved);
    res.status(snapshot.exists ? 200 : 201).json({ entryId, savedAt: saved.savedAt, sources: saved.sources });
  } catch (error) {
    console.error('[PUT /api/vocab/notebook/:entryId]', error);
    res.status(500).json({ error: 'Failed to save vocabulary entry' });
  }
});

vocabRouter.patch('/notebook/:entryId', requireAuth, async (req, res) => {
  try {
    if (typeof req.body?.note !== 'string') {
      res.status(400).json({ error: 'note must be a string' });
      return;
    }
    const ref = db.collection('user_vocab').doc(`${req.uid}_${req.params.entryId}`);
    const snapshot = await ref.get();
    if (!snapshot.exists) {
      res.status(404).json({ error: 'Saved vocabulary entry not found' });
      return;
    }
    await ref.update({ note: req.body.note.trim() });
    res.json({ ok: true });
  } catch (error) {
    console.error('[PATCH /api/vocab/notebook/:entryId]', error);
    res.status(500).json({ error: 'Failed to update vocabulary note' });
  }
});

vocabRouter.delete('/notebook/:entryId', requireAuth, async (req, res) => {
  try {
    const ref = db.collection('user_vocab').doc(`${req.uid}_${req.params.entryId}`);
    const snapshot = await ref.get();
    if (!snapshot.exists) {
      res.status(404).json({ error: 'Saved vocabulary entry not found' });
      return;
    }
    await ref.delete();
    res.json({ ok: true });
  } catch (error) {
    console.error('[DELETE /api/vocab/notebook/:entryId]', error);
    res.status(500).json({ error: 'Failed to remove vocabulary entry' });
  }
});
