import { Router } from 'express';
import type { TipDoc } from '@tiengduc/api-contracts';
import type { AnswerKeysDoc, TipContentDoc } from '../../models/content.js';
import { db } from '../../firebase.js';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { allocatePublicId } from '../../services/publicIds.js';
import { getCatalog, invalidateCatalog, readDocument } from '../../services/catalogCache.js';
import { ContentValidationError, validateTipBundle } from '../../validation/content.js';

async function loadTip(tipId: string): Promise<TipDoc | undefined> {
  const tips = await getCatalog('tip');
  return tips.find((t) => t.id === tipId);
}

export const adminTippsRouter = Router();
adminTippsRouter.use(requireAdmin);

adminTippsRouter.get('/', async (_req, res) => {
  try {
    res.json((await getCatalog('tip')).filter((item) => item.kind === 'tip'));
  } catch (error) {
    console.error('[GET /api/admin/tipps]', error);
    res.status(500).json({ error: 'Failed to fetch tipps' });
  }
});

adminTippsRouter.get('/:tipId', async (req, res) => {
  try {
    const current = await loadTip(req.params.tipId);
    if (!current) {
      res.status(404).json({ error: 'Tipp not found' });
      return;
    }
    const [content, keys] = await Promise.all([
      readDocument('tipps_content', current.id),
      readDocument('tipps_keys', current.id),
    ]);
    if (!content || !keys) {
      res.status(404).json({ error: 'Tipp content or answer keys not found' });
      return;
    }
    res.json({
      catalog: current,
      content: content as TipContentDoc,
      keys: keys as AnswerKeysDoc,
    });
  } catch (error) {
    console.error('[GET /api/admin/tipps/:tipId]', error);
    res.status(500).json({ error: 'Failed to fetch tipp bundle' });
  }
});

adminTippsRouter.post('/validate', async (req, res) => {
  try {
    res.json(validateTipBundle(req.body));
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid tipp data', details: error.message });
      return;
    }
    console.error('[POST /api/admin/tipps/validate]', error);
    res.status(500).json({ error: 'Failed to validate tipp' });
  }
});

adminTippsRouter.post('/', async (req, res) => {
  try {
    const bundle = validateTipBundle(req.body);
    const publicId = await allocatePublicId('tip');
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.create(db.collection('tipps').doc(bundle.catalog.id), {
      ...bundle.catalog,
      publicId,
      createdAt: now,
      updatedAt: now,
      createdBy: req.uid,
      updatedBy: req.uid,
    });
    batch.create(db.collection('tipps_content').doc(bundle.catalog.id), bundle.content);
    batch.create(db.collection('tipps_keys').doc(bundle.catalog.id), bundle.keys);
    await batch.commit();
    invalidateCatalog('tip');
    res.status(201).json({ ...bundle.catalog, publicId, createdAt: now, updatedAt: now });
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid tipp data', details: error.message });
      return;
    }
    console.error('[POST /api/admin/tipps]', error);
    res.status(500).json({ error: 'Failed to create tipp' });
  }
});

adminTippsRouter.put('/:tipId', async (req, res) => {
  try {
    const current = await loadTip(req.params.tipId);
    if (!current) {
      res.status(404).json({ error: 'Tipp not found' });
      return;
    }
    const bundle = validateTipBundle(req.body);
    if (bundle.catalog.id !== current.id || bundle.catalog.version <= current.version) {
      res.status(400).json({ error: 'Tipp ID must match and version must increase' });
      return;
    }
    const publicId = current.publicId ?? await allocatePublicId('tip');
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.set(db.collection('tipps').doc(current.id), {
      ...bundle.catalog,
      publicId,
      createdAt: current.createdAt,
      updatedAt: now,
      updatedBy: req.uid,
    });
    batch.set(db.collection('tipps_content').doc(current.id), bundle.content);
    batch.set(db.collection('tipps_keys').doc(current.id), bundle.keys);
    await batch.commit();
    invalidateCatalog('tip');
    res.json({ ...bundle.catalog, publicId, updatedAt: now });
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid tipp data', details: error.message });
      return;
    }
    console.error('[PUT /api/admin/tipps/:tipId]', error);
    res.status(500).json({ error: 'Failed to update tipp' });
  }
});

adminTippsRouter.patch('/:tipId/publish', async (req, res) => {
  try {
    const isPublished = req.body?.isPublished;
    if (typeof isPublished !== 'boolean') {
      res.status(400).json({ error: 'isPublished must be a boolean' });
      return;
    }
    const current = await loadTip(req.params.tipId);
    if (!current) {
      res.status(404).json({ error: 'Tipp not found' });
      return;
    }
    if (isPublished) {
      const [content, keys] = await Promise.all([
        readDocument('tipps_content', current.id),
        readDocument('tipps_keys', current.id),
      ]);
      const blocks = (content as TipContentDoc | undefined)?.blocks;
      const keyMap = (keys as AnswerKeysDoc | undefined)?.keys;
      if (!Array.isArray(blocks) || blocks.length === 0) {
        res.status(400).json({ error: 'Cannot publish a tipp without content blocks' });
        return;
      }
      if (!keyMap) {
        res.status(400).json({ error: 'Cannot publish a tipp without answer keys' });
        return;
      }
      const missing = blocks
        .filter((block) => block.type === 'exercise')
        .flatMap((block) => block.items)
        .find((item) => !keyMap[item.id]);
      if (missing) {
        res.status(400).json({ error: `Cannot publish: exercise ${missing.id} has no answer key` });
        return;
      }
    }
    const now = new Date().toISOString();
    await db.collection('tipps').doc(current.id).set(
      { isPublished, updatedAt: now, updatedBy: req.uid },
      { merge: true }
    );
    invalidateCatalog('tip');
    res.json({ ...current, isPublished, updatedAt: now });
  } catch (error) {
    console.error('[PATCH /api/admin/tipps/:tipId/publish]', error);
    res.status(500).json({ error: 'Failed to update tipp visibility' });
  }
});

adminTippsRouter.delete('/:tipId', async (req, res) => {
  try {
    const tip = await loadTip(req.params.tipId);
    if (!tip) {
      res.status(404).json({ error: 'Tipp not found' });
      return;
    }
    const batch = db.batch();
    batch.delete(db.collection('tipps').doc(tip.id));
    batch.delete(db.collection('tipps_content').doc(tip.id));
    batch.delete(db.collection('tipps_keys').doc(tip.id));
    const states = await db.collection('user_content_state')
      .where('contentId', '==', tip.id)
      .get();
    states.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    invalidateCatalog('tip');
    res.json({ ok: true, statesDeleted: states.size });
  } catch (error) {
    console.error('[DELETE /api/admin/tipps/:tipId]', error);
    res.status(500).json({ error: 'Failed to delete tipp' });
  }
});
