import { Router } from 'express';
import type { ContentMode } from '@tiengduc/api-contracts';
import type { UserContentStateDoc } from '../../models/content.js';
import { optionalAuth } from '../../middleware/optionalAuth.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { isModeAvailable, examMayPause, timedDurationSeconds } from '../../services/modes.js';
import { progressView, userContentStateId } from '../../services/userState.js';
import { toExamFrontendView } from '../../services/publicCatalog.js';
import {
  allItems,
  answersFrom,
  glossaryFor,
  isRecord,
  loadExamBundle,
  responseParts,
  timestampString,
} from '../../services/examContent.js';
import { db } from '../../firebase.js';

export const draftsRouter = Router();

draftsRouter.post('/:examId/start', optionalAuth, async (req, res) => {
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
    if ((mode !== 'timed' && mode !== 'practice') || !isModeAvailable(bundle.exam, mode)) {
      res.status(400).json({ error: 'Unsupported exam mode' });
      return;
    }

    let draft: Record<string, unknown> | null = null;
    let secondsRemaining = mode === 'timed' ? timedDurationSeconds(bundle.exam) : null;
    const forceNew = req.body?.forceNew === true;
    if (req.uid) {
      const draftRef = db.collection('exam_drafts').doc(`${req.uid}_${bundle.exam.id}`);
      const existing = await draftRef.get();
      if (forceNew) {
        if (existing.exists) await draftRef.delete();
        const stateRef = db.collection('user_content_state').doc(userContentStateId(req.uid, 'exam', bundle.exam.id));
        const stateSnap = await stateRef.get();
        if (stateSnap.exists) {
          const prev = stateSnap.data() as Record<string, unknown>;
          await stateRef.set({
            ...prev,
            userId: req.uid,
            kind: 'exam',
            contentId: bundle.exam.id,
            status: 'not-started',
            progress: progressView(0, allItems(bundle.content).length),
            lastMode: mode,
            updatedAt: new Date().toISOString(),
          }, { merge: true });
        }
      } else if (existing.exists) {
        const saved = existing.data() as Record<string, unknown>;
        if (saved.examVersion === bundle.exam.version) {
          draft = saved;
          if (saved.mode === 'timed' && !examMayPause(bundle.exam)) {
            const updatedAt = new Date(timestampString(saved.updatedAt)).getTime();
            secondsRemaining = Math.max(
              0,
              Number(saved.secondsRemaining ?? 0) - Math.floor((Date.now() - updatedAt) / 1000)
            );
            draft = { ...saved, secondsRemaining };
          } else {
            secondsRemaining = typeof saved.secondsRemaining === 'number' ? saved.secondsRemaining : null;
          }
        } else {
          await draftRef.delete();
        }
      }
      if (!draft) {
        const now = new Date().toISOString();
        const attemptId = `${req.uid}_${bundle.exam.id}`;
        let lastAttempt: Record<string, unknown> | undefined;
        try {
          const lastAttemptSnap = await db.collection('attempts').doc(attemptId).get();
          if (lastAttemptSnap.exists) {
            lastAttempt = lastAttemptSnap.data() as Record<string, unknown>;
          } else {
            const prev = await db.collection('attempts')
              .where('userId', '==', req.uid)
              .where('examId', '==', bundle.exam.id)
              .get();
            const sorted = prev.docs
              .map((doc) => doc.data() as Record<string, unknown>)
              .sort((a, b) => String(b.submittedAt ?? b.createdAt ?? '').localeCompare(String(a.submittedAt ?? a.createdAt ?? '')));
            lastAttempt = sorted[0];
          }
        } catch {
          // Ignore lookup failures; start with a blank draft.
        }
        const sameMode = lastAttempt?.mode === mode;
        const lastAnswers = sameMode && isRecord(lastAttempt?.answers) ? lastAttempt.answers as Record<string, string> : {};
        const lastResponses = sameMode && isRecord(lastAttempt?.responses) ? lastAttempt.responses as Record<string, unknown> : {};
        draft = {
          userId: req.uid,
          examId: bundle.exam.id,
          examVersion: bundle.exam.version,
          mode,
          answers: lastAnswers,
          responses: lastResponses,
          activePartIndex: 0,
          currentItemIndex: 0,
          secondsRemaining,
          ...(mode === 'practice' ? { secondsSpent: 0 } : {}),
          audioPlays: {},
          highlights: [],
          startedAt: now,
          updatedAt: now,
        };
        await draftRef.create(draft);
        await db.collection('user_content_state').doc(userContentStateId(req.uid, 'exam', bundle.exam.id)).set({
          userId: req.uid,
          kind: 'exam',
          contentId: bundle.exam.id,
          skill: bundle.exam.skill,
          status: 'in-progress',
          lastMode: mode,
          updatedAt: now,
        }, { merge: true });
      } else if (draft.mode !== mode) {
        res.status(409).json({ error: 'An existing draft locks this exam to its original mode', draft });
        return;
      }
    }

    const content = await responseParts(bundle.exam.id, bundle.content, timedDurationSeconds(bundle.exam));
    const vocabIds = content.parts.flatMap((part) =>
      part.stimuli.flatMap((stimulus) => stimulus.type === 'text' ? stimulus.vocabIds ?? [] : [])
    );
    res.json({
      exam: toExamFrontendView(bundle.exam),
      content,
      draft,
      glossary: mode === 'practice' ? await glossaryFor(vocabIds) : {},
    });
  } catch (error) {
    console.error('[POST /api/exams/:examId/start]', error);
    res.status(500).json({ error: 'Failed to start exam' });
  }
});

draftsRouter.use(requireAuth);

draftsRouter.put('/:examId/draft', async (req, res) => {
  try {
    const bundle = await loadExamBundle(req.params.examId);
    if (!bundle || !bundle.exam.isPublished) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    const answers = answersFrom(req.body?.answers);
    const mode = req.body?.mode;
    if (!answers || (mode !== 'timed' && mode !== 'practice') || !isModeAvailable(bundle.exam, mode)) {
      res.status(400).json({ error: 'Draft mode or answers are invalid' });
      return;
    }
    const activePartIndex = Number(req.body?.activePartIndex);
    const currentItemIndex = Number(req.body?.currentItemIndex);
    if (
      !Number.isInteger(activePartIndex) ||
      activePartIndex < 0 ||
      activePartIndex >= bundle.content.parts.length ||
      !Number.isInteger(currentItemIndex) ||
      currentItemIndex < 0
    ) {
      res.status(400).json({ error: 'Draft cursor is invalid' });
      return;
    }
    const audioPlays = isRecord(req.body?.audioPlays) ? req.body.audioPlays : {};
    const highlights = Array.isArray(req.body?.highlights) ? req.body.highlights : [];
    const itemCount = allItems(bundle.content).length;
    const done = Object.keys(answers).length;
    const now = new Date().toISOString();
    const draft = {
      userId: req.uid!,
      examId: bundle.exam.id,
      examVersion: bundle.exam.version,
      mode,
      answers,
      ...(isRecord(req.body?.responses) ? { responses: req.body.responses } : {}),
      activePartIndex,
      currentItemIndex,
      secondsRemaining: mode === 'practice' ? null : Math.max(0, Number(req.body?.secondsRemaining) || 0),
      ...(mode === 'practice'
        ? { secondsSpent: Math.max(0, Math.floor(Number(req.body?.secondsSpent) || 0)) }
        : {}),
      audioPlays,
      highlights,
      startedAt: typeof req.body?.startedAt === 'string' && req.body.startedAt.trim()
        ? req.body.startedAt.trim()
        : now,
      updatedAt: now,
    };
    const stateRef = db.collection('user_content_state').doc(userContentStateId(req.uid!, 'exam', bundle.exam.id));
    const draftRef = db.collection('exam_drafts').doc(`${req.uid}_${bundle.exam.id}`);
    const stateSnapshot = await stateRef.get();
    const previousState = stateSnapshot.data() as UserContentStateDoc | undefined;
    const batch = db.batch();
    batch.set(draftRef, draft);
    batch.set(stateRef, {
      ...previousState,
      userId: req.uid,
      kind: 'exam',
      contentId: bundle.exam.id,
      skill: bundle.exam.skill,
      saved: previousState?.saved ?? false,
      ...(previousState?.savedAt ? { savedAt: previousState.savedAt } : {}),
      status: 'in-progress',
      progress: progressView(done, itemCount),
      lastMode: mode,
      updatedAt: now,
    }, { merge: true });
    await batch.commit();
    res.json({ ok: true, draft });
  } catch (error) {
    console.error('[PUT /api/exams/:examId/draft]', error);
    res.status(500).json({ error: 'Failed to save exam draft' });
  }
});
