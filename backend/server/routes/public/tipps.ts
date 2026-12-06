import { Router } from 'express';
import type { LessonBlock, TipDoc } from '@tiengduc/api-contracts';
import type { UserContentStateDoc } from '../../models/content.js';
import { db } from '../../firebase.js';
import { optionalAuth } from '../../middleware/optionalAuth.js';
import { signedAudioUrl } from '../../services/audio.js';
import { getCatalog } from '../../services/catalogCache.js';
import { gradeItem } from '../../services/grading.js';
import { toStateView, userContentStateId } from '../../services/userState.js';
import { getVocabEntries } from '../../services/vocabIndex.js';
import { asTip, loadTip, loadTipBundle } from '../../services/tipContent.js';

function stringQuery(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function matchesSearch(tip: TipDoc, query?: string): boolean {
  if (!query) return true;
  const needle = query.toLocaleLowerCase();
  return tip.title.toLocaleLowerCase().includes(needle) ||
    tip.description.vi.toLocaleLowerCase().includes(needle);
}

async function getGlossary(ids: string[]) {
  if (!ids.length) return {};
  const wanted = new Set(ids);
  const entries = await getVocabEntries();
  return Object.fromEntries(
    entries.filter((entry) => wanted.has(entry.id)).map((entry) => [entry.id, entry])
  );
}

async function withSignedAudio(tipId: string, blocks: LessonBlock[]) {
  void tipId;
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

async function readState(userId: string, tipId: string) {
  const snapshot = await db.collection('user_content_state')
    .doc(userContentStateId(userId, 'tip', tipId))
    .get();
  return snapshot.exists ? snapshot.data() as UserContentStateDoc : undefined;
}

export const tippsRouter = Router();

tippsRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const level = stringQuery(req.query.level);
    const topic = stringQuery(req.query.topic);
    const skill = stringQuery(req.query.skill);
    const query = stringQuery(req.query.q);
    const status = stringQuery(req.query.status);
    const catalog = (await getCatalog('tip')).map(asTip).filter((tip) => tip.isPublished);
    const stateSnapshot = req.uid
      ? await db.collection('user_content_state').where('userId', '==', req.uid).get()
      : undefined;
    const states = new Map(
      stateSnapshot?.docs
        .filter((doc) => doc.get('kind') === 'tip')
        .map((doc) => [String(doc.get('contentId')), doc.data() as UserContentStateDoc]) ?? []
    );
    const items = catalog
      .filter((tip) => !level || level === 'all' || tip.level === level)
      .filter((tip) => !skill || skill === 'all' || tip.skill === skill)
      .filter((tip) => matchesSearch(tip, query))
      .map((tip) => ({
        ...tip,
        user: req.uid ? toStateView(states.get(tip.id)) : null,
      }))
      .filter((tip) => !status || status === 'all' || tip.user?.status === status)
      .sort((left, right) => left.order - right.order || left.title.localeCompare(right.title));
    res.json(items);
  } catch (error) {
    console.error('[GET /api/tipps]', error);
    res.status(500).json({ error: 'Failed to fetch tipps' });
  }
});

tippsRouter.get('/:tipId', optionalAuth, async (req, res) => {
  try {
    const tip = await loadTip(req.params.tipId);
    if (!tip || !tip.isPublished) {
      res.status(404).json({ error: 'Tipp not found' });
      return;
    }
    if (tip.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const state = req.uid ? await readState(req.uid, tip.id) : undefined;
    res.json({ ...tip, user: req.uid ? toStateView(state) : null });
  } catch (error) {
    console.error('[GET /api/tipps/:tipId]', error);
    res.status(500).json({ error: 'Failed to fetch tipp' });
  }
});

tippsRouter.get('/:tipId/content', optionalAuth, async (req, res) => {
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
    const blocks = await withSignedAudio(bundle.tip.id, bundle.content.blocks);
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
    console.error('[GET /api/tipps/:tipId/content]', error);
    res.status(500).json({ error: 'Failed to fetch tipp content' });
  }
});

tippsRouter.get('/:tipId/transcripts', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadTipBundle(req.params.tipId);
    if (!bundle || !bundle.tip.isPublished) {
      res.status(404).json({ error: 'Tipp not found' });
      return;
    }
    const transcripts = bundle.keys.transcripts ?? {};
    const vocabIds = Object.values(transcripts).flatMap((transcript) => transcript.vocabIds ?? []);
    res.json({ transcripts, glossary: await getGlossary(vocabIds) });
  } catch (error) {
    console.error('[GET /api/tipps/:tipId/transcripts]', error);
    res.status(500).json({ error: 'Failed to fetch tipp transcripts' });
  }
});

tippsRouter.post('/:tipId/check', optionalAuth, async (req, res) => {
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
    console.error('[POST /api/tipps/:tipId/check]', error);
    res.status(500).json({ error: 'Failed to check tipp answer' });
  }
});
