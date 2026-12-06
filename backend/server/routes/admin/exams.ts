import { Router } from 'express';
import type { ExamContentDoc, ExamDoc } from '@tiengduc/api-contracts';
import type { AnswerKeysDoc } from '../../models/content.js';
import { db } from '../../firebase.js';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { allocatePublicId } from '../../services/publicIds.js';
import { getCatalog, invalidateCatalog, readDocument } from '../../services/catalogCache.js';
import { ContentValidationError, validateExamBundle } from '../../validation/content.js';

async function loadExam(examId: string): Promise<ExamDoc | undefined> {
  const exams = await getCatalog('exam');
  return exams.find((exam) => exam.id === examId);
}

export const adminExamsRouter = Router();
adminExamsRouter.use(requireAdmin);

adminExamsRouter.get('/', async (_req, res) => {
  try {
    res.json((await getCatalog('exam')).filter((item) => item.kind === 'exam'));
  } catch (error) {
    console.error('[GET /api/admin/exams]', error);
    res.status(500).json({ error: 'Failed to fetch exams' });
  }
});

adminExamsRouter.get('/:examId', async (req, res) => {
  try {
    const current = await loadExam(req.params.examId);
    if (!current) {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }
    const [content, keys] = await Promise.all([
      readDocument('exam_content', current.id),
      readDocument('exam_keys', current.id),
    ]);
    if (!content || !keys) {
      res.status(404).json({ error: 'Exam content or answer keys not found' });
      return;
    }
    res.json({
      catalog: current,
      content: content as ExamContentDoc,
      keys: keys as AnswerKeysDoc,
    });
  } catch (error) {
    console.error('[GET /api/admin/exams/:examId]', error);
    res.status(500).json({ error: 'Failed to fetch exam bundle' });
  }
});

adminExamsRouter.post('/validate', async (req, res) => {
  try {
    res.json(validateExamBundle(req.body));
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid exam data', details: error.message });
      return;
    }
    console.error('[POST /api/admin/exams/validate]', error);
    res.status(500).json({ error: 'Failed to validate exam' });
  }
});

adminExamsRouter.post('/', async (req, res) => {
  try {
    const bundle = validateExamBundle(req.body);
    const publicId = await allocatePublicId('exam');
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.create(db.collection('exams').doc(bundle.catalog.id), {
      ...bundle.catalog,
      publicId,
      createdAt: now,
      updatedAt: now,
      createdBy: req.uid,
      updatedBy: req.uid,
    });
    batch.create(db.collection('exam_content').doc(bundle.catalog.id), bundle.content);
    batch.create(db.collection('exam_keys').doc(bundle.catalog.id), bundle.keys);
    await batch.commit();
    invalidateCatalog('exam');
    res.status(201).json({ ...bundle.catalog, publicId, createdAt: now, updatedAt: now });
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid exam data', details: error.message });
      return;
    }
    console.error('[POST /api/admin/exams]', error);
    res.status(500).json({ error: 'Failed to create exam' });
  }
});

adminExamsRouter.put('/:examId', async (req, res) => {
  try {
    const current = await loadExam(req.params.examId);
    if (!current) {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }
    const bundle = validateExamBundle(req.body);
    if (bundle.catalog.id !== current.id || bundle.catalog.version <= current.version) {
      res.status(400).json({ error: 'Exam ID must match and version must increase' });
      return;
    }
    const publicId = current.publicId ?? await allocatePublicId('exam');
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.set(db.collection('exams').doc(current.id), {
      ...bundle.catalog,
      publicId,
      createdAt: current.createdAt,
      updatedAt: now,
      updatedBy: req.uid,
    });
    batch.set(db.collection('exam_content').doc(current.id), bundle.content);
    batch.set(db.collection('exam_keys').doc(current.id), bundle.keys);
    await batch.commit();
    invalidateCatalog('exam');
    res.json({ ...bundle.catalog, publicId, updatedAt: now });
  } catch (error) {
    if (error instanceof ContentValidationError) {
      res.status(400).json({ error: 'Invalid exam data', details: error.message });
      return;
    }
    console.error('[PUT /api/admin/exams/:examId]', error);
    res.status(500).json({ error: 'Failed to update exam' });
  }
});

adminExamsRouter.patch('/:examId/publish', async (req, res) => {
  try {
    const isPublished = req.body?.isPublished;
    if (typeof isPublished !== 'boolean') {
      res.status(400).json({ error: 'isPublished must be a boolean' });
      return;
    }
    const current = await loadExam(req.params.examId);
    if (!current) {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }
    if (isPublished) {
      const [content, keys] = await Promise.all([
        readDocument('exam_content', current.id),
        readDocument('exam_keys', current.id),
      ]);
      const parts = (content as ExamContentDoc | undefined)?.parts;
      const keyMap = (keys as AnswerKeysDoc | undefined)?.keys;
      if (!Array.isArray(parts) || parts.length === 0) {
        res.status(400).json({ error: 'Cannot publish an exam without content parts' });
        return;
      }
      if (!keyMap) {
        res.status(400).json({ error: 'Cannot publish an exam without answer keys' });
        return;
      }
      const missing = parts.flatMap((part) => part.items).find((item) => !keyMap[item.id]);
      if (missing) {
        res.status(400).json({ error: `Cannot publish: item ${missing.id} has no answer key` });
        return;
      }
    }
    const now = new Date().toISOString();
    await db.collection('exams').doc(current.id).set(
      { isPublished, updatedAt: now, updatedBy: req.uid },
      { merge: true }
    );
    invalidateCatalog('exam');
    res.json({ ...current, isPublished, updatedAt: now });
  } catch (error) {
    console.error('[PATCH /api/admin/exams/:examId/publish]', error);
    res.status(500).json({ error: 'Failed to update exam visibility' });
  }
});

adminExamsRouter.delete('/:examId', async (req, res) => {
  try {
    const exam = await loadExam(req.params.examId);
    if (!exam) {
      res.status(404).json({ error: 'Exam not found' });
      return;
    }
    const batch = db.batch();
    batch.delete(db.collection('exams').doc(exam.id));
    batch.delete(db.collection('exam_content').doc(exam.id));
    batch.delete(db.collection('exam_keys').doc(exam.id));
    const drafts = await db.collection('exam_drafts').where('examId', '==', exam.id).get();
    drafts.docs.forEach((doc) => batch.delete(doc.ref));
    const states = await db.collection('user_content_state').where('contentId', '==', exam.id).get();
    states.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
    invalidateCatalog('exam');
    res.json({ ok: true, draftsDeleted: drafts.size, statesDeleted: states.size });
  } catch (error) {
    console.error('[DELETE /api/admin/exams/:examId]', error);
    res.status(500).json({ error: 'Failed to delete exam' });
  }
});
