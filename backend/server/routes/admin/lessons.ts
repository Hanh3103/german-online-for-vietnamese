import { Router } from 'express';
import type { LessonDoc } from '@tiengduc/api-contracts';
import type { AnswerKeysDoc, LessonContentDoc } from '../../models/content.js';
import { db } from '../../firebase.js';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { allocatePublicId } from '../../services/publicIds.js';
import { getCatalog, invalidateCatalog, readDocument } from '../../services/catalogCache.js';
import { ContentValidationError, validateLessonBundle } from '../../validation/content.js';

async function loadLesson(lessonId: string): Promise<LessonDoc | undefined> {
  const lessons = await getCatalog('lesson');
  return lessons.find((lesson) => lesson.id === lessonId);
}

export const adminLessonsRouter = Router();
adminLessonsRouter.use(requireAdmin);

adminLessonsRouter.get('/', async (_req, res) => {
  try {
    res.json((await getCatalog('lesson')).filter((item) => item.kind === 'lesson'));
  } catch (error) {
    console.error('[GET /api/admin/lessons]', error);
    res.status(500).json({ error: 'Failed to fetch lessons' });
  }
});

adminLessonsRouter.get('/:lessonId', async (req, res) => {
  try {
    const current = await loadLesson(req.params.lessonId);
    if (!current) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    const [content, keys] = await Promise.all([
      readDocument('lesson_content', current.id),
      readDocument('lesson_keys', current.id),
    ]);
    if (!content || !keys) {
      res.status(404).json({ error: 'Lesson content or answer keys not found' });
      return;
    }
    res.json({
      catalog: current,
      content: content as LessonContentDoc,
      keys: keys as AnswerKeysDoc,
    });
  } catch (error) {
    console.error('[GET /api/admin/lessons/:lessonId]', error);
    res.status(500).json({ error: 'Failed to fetch lesson bundle' });
  }
});

adminLessonsRouter.post('/validate', async (req, res) => {
  try {
    res.json(validateLessonBundle(req.body));
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid lesson data', details: error.message });
      return;
    }
    console.error('[POST /api/admin/lessons/validate]', error);
    res.status(500).json({ error: 'Failed to validate lesson' });
  }
});

adminLessonsRouter.post('/', async (req, res) => {
  try {
    const bundle = validateLessonBundle(req.body);
    const publicId = await allocatePublicId('lesson');
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.create(db.collection('lessons').doc(bundle.catalog.id), {
      ...bundle.catalog,
      publicId,
      createdAt: now,
      updatedAt: now,
      createdBy: req.uid,
      updatedBy: req.uid,
    });
    batch.create(db.collection('lesson_content').doc(bundle.catalog.id), bundle.content);
    batch.create(db.collection('lesson_keys').doc(bundle.catalog.id), bundle.keys);
    await batch.commit();
    invalidateCatalog('lesson');
    res.status(201).json({ ...bundle.catalog, publicId, createdAt: now, updatedAt: now });
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid lesson data', details: error.message });
      return;
    }
    console.error('[POST /api/admin/lessons]', error);
    res.status(500).json({ error: 'Failed to create lesson' });
  }
});

adminLessonsRouter.put('/:lessonId', async (req, res) => {
  try {
    const current = await loadLesson(req.params.lessonId);
    if (!current) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    const bundle = validateLessonBundle(req.body);
    if (bundle.catalog.id !== current.id || bundle.catalog.version <= current.version) {
      res.status(400).json({ error: 'Lesson ID must match and version must increase' });
      return;
    }
    const publicId = current.publicId ?? await allocatePublicId('lesson');
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.set(db.collection('lessons').doc(current.id), {
      ...bundle.catalog,
      publicId,
      createdAt: current.createdAt,
      updatedAt: now,
      updatedBy: req.uid,
    });
    batch.set(db.collection('lesson_content').doc(current.id), bundle.content);
    batch.set(db.collection('lesson_keys').doc(current.id), bundle.keys);
    await batch.commit();
    invalidateCatalog('lesson');
    res.json({ ...bundle.catalog, publicId, updatedAt: now });
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid lesson data', details: error.message });
      return;
    }
    console.error('[PUT /api/admin/lessons/:lessonId]', error);
    res.status(500).json({ error: 'Failed to update lesson' });
  }
});

adminLessonsRouter.patch('/:lessonId/publish', async (req, res) => {
  try {
    const isPublished = req.body?.isPublished;
    if (typeof isPublished !== 'boolean') {
      res.status(400).json({ error: 'isPublished must be a boolean' });
      return;
    }
    const current = await loadLesson(req.params.lessonId);
    if (!current) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    if (isPublished) {
      const [content, keys] = await Promise.all([
        readDocument('lesson_content', current.id),
        readDocument('lesson_keys', current.id),
      ]);
      const blocks = (content as LessonContentDoc | undefined)?.blocks;
      const keyMap = (keys as AnswerKeysDoc | undefined)?.keys;
      if (!Array.isArray(blocks) || blocks.length === 0) {
        res.status(400).json({ error: 'Cannot publish a lesson without content blocks' });
        return;
      }
      if (!keyMap) {
        res.status(400).json({ error: 'Cannot publish a lesson without answer keys' });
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
    await db.collection('lessons').doc(current.id).set(
      { isPublished, updatedAt: now, updatedBy: req.uid },
      { merge: true }
    );
    invalidateCatalog('lesson');
    res.json({ ...current, isPublished, updatedAt: now });
  } catch (error) {
    console.error('[PATCH /api/admin/lessons/:lessonId/publish]', error);
    res.status(500).json({ error: 'Failed to update lesson visibility' });
  }
});

adminLessonsRouter.delete('/:lessonId', async (req, res) => {
  try {
    const lesson = await loadLesson(req.params.lessonId);
    if (!lesson) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    const batch = db.batch();
    batch.delete(db.collection('lessons').doc(lesson.id));
    batch.delete(db.collection('lesson_content').doc(lesson.id));
    batch.delete(db.collection('lesson_keys').doc(lesson.id));
    const states = await db.collection('user_content_state')
      .where('contentId', '==', lesson.id)
      .get();
    states.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    invalidateCatalog('lesson');
    res.json({ ok: true, statesDeleted: states.size });
  } catch (error) {
    console.error('[DELETE /api/admin/lessons/:lessonId]', error);
    res.status(500).json({ error: 'Failed to delete lesson' });
  }
});
