import { Router } from 'express';
import type { ExamDoc } from '@tiengduc/api-contracts';
import type { UserContentStateDoc } from '../../models/content.js';
import { db } from '../../firebase.js';
import { optionalAuth } from '../../middleware/optionalAuth.js';
import { getCatalog, readDocument } from '../../services/catalogCache.js';
import { gradeItem } from '../../services/grading.js';
import { deriveContentStatus, toStateView, userContentStateId } from '../../services/userState.js';
import { toExamFrontendView } from '../../services/publicCatalog.js';
import {
  allItems,
  asExam,
  answersFrom,
  glossaryFor,
  isRecord,
  loadExam,
  loadExamBundle,
  timestampString,
} from '../../services/examContent.js';

type JsonRecord = Record<string, unknown>;

function stringQuery(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function userStateFrom(data: JsonRecord | undefined): UserContentStateDoc | undefined {
  if (!data) return undefined;
  return {
    ...(data as unknown as UserContentStateDoc),
    updatedAt: timestampString(data.updatedAt),
    ...(data.savedAt ? { savedAt: timestampString(data.savedAt) } : {}),
    ...(data.completedAt ? { completedAt: timestampString(data.completedAt) } : {}),
  };
}

function matchesDuration(exam: ExamDoc, duration?: string): boolean {
  if (!duration || duration === 'all') return true;
  const minutes = exam.timing.durationMinutes;
  if (duration === 'lte30') return minutes <= 30;
  if (duration === '60-65') return minutes >= 60 && minutes <= 65;
  if (duration === '90') return minutes >= 90;
  return false;
}

function matchesSearch(item: ExamDoc, query?: string): boolean {
  if (!query) return true;
  const needle = query.toLocaleLowerCase();
  return item.title.toLocaleLowerCase().includes(needle) ||
    item.description.vi.toLocaleLowerCase().includes(needle) ||
    item.topics.some((topic) => topic.toLocaleLowerCase().includes(needle));
}

async function readUserState(userId: string, kind: 'exam', contentId: string) {
  const data = await readDocument('user_content_state', userContentStateId(userId, kind, contentId));
  return userStateFrom(data as JsonRecord | undefined);
}

async function userStateList(userId?: string) {
  if (!userId) return new Map<string, UserContentStateDoc>();
  const snapshot = await db.collection('user_content_state').where('userId', '==', userId).get();
  return new Map(snapshot.docs
    .filter((doc) => doc.get('kind') === 'exam')
    .map((doc) => [String(doc.get('contentId')), userStateFrom(doc.data() as JsonRecord)!]));
}

function stateSummary(state: UserContentStateDoc | undefined, hasDraft: boolean) {
  return {
    ...toStateView(state),
    status: deriveContentStatus('exam', state, hasDraft),
  };
}

export const examsRouter = Router();

examsRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const skill = stringQuery(req.query.skill) ?? 'lesen';
    const level = stringQuery(req.query.level);
    const provider = stringQuery(req.query.provider);
    const duration = stringQuery(req.query.duration);
    const query = stringQuery(req.query.q);
    const status = stringQuery(req.query.status);
    const [catalog, states] = await Promise.all([getCatalog('exam'), userStateList(req.uid)]);
    const items = catalog
      .map(asExam)
      .filter((exam) => exam.isPublished)
      .filter((exam) => skill === 'all' || exam.skill === skill)
      .filter((exam) => !level || level === 'all' || exam.level === level)
      .filter((exam) => !provider || provider === 'all' || exam.provider === provider)
      .filter((exam) => matchesDuration(exam, duration))
      .filter((exam) => matchesSearch(exam, query))
      .sort((left, right) => left.examNumber - right.examNumber || left.title.localeCompare(right.title))
      .map((exam) => {
        const state = states.get(exam.id);
        const user = req.uid ? stateSummary(state, state?.status === 'in-progress') : null;
        return { ...toExamFrontendView(exam), user };
      })
      .filter((exam) => !status || status === 'all' || exam.user?.status === status);
    res.json(items);
  } catch (error) {
    console.error('[GET /api/exams]', error);
    res.status(500).json({ error: 'Failed to fetch exams' });
  }
});

examsRouter.get('/:examId', optionalAuth, async (req, res) => {
  try {
    const exam = await loadExam(req.params.examId);
    if (!exam || !exam.isPublished) {
      res.status(404).json({ error: 'Test not found' });
      return;
    }
    if (exam.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const state = req.uid ? await readUserState(req.uid, 'exam', exam.id) : undefined;
    res.json({
      ...toExamFrontendView(exam),
      user: req.uid ? stateSummary(state, state?.status === 'in-progress') : null,
    });
  } catch (error) {
    console.error('[GET /api/exams/:examId]', error);
    res.status(500).json({ error: 'Failed to fetch exam' });
  }
});

examsRouter.get('/:examId/transcripts', optionalAuth, async (req, res) => {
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
    if (req.uid) {
      const draft = await db.collection('exam_drafts').doc(`${req.uid}_${bundle.exam.id}`).get();
      if (draft.exists && draft.get('mode') === 'timed') {
        res.status(403).json({ error: 'Transcripts are hidden while a timed draft is in progress' });
        return;
      }
    }
    const transcripts = bundle.keys.transcripts ?? {};
    const vocabIds = Object.values(transcripts).flatMap((transcript) => transcript.vocabIds ?? []);
    res.json({ transcripts, glossary: await glossaryFor(vocabIds) });
  } catch (error) {
    console.error('[GET /api/exams/:examId/transcripts]', error);
    res.status(500).json({ error: 'Failed to fetch transcripts' });
  }
});

examsRouter.post('/:examId/check', optionalAuth, async (req, res) => {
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
    if (req.body?.mode !== 'practice') {
      res.status(403).json({ error: 'Per-item checking is available only in practice mode' });
      return;
    }
    const itemId = stringQuery(req.body?.itemId);
    const answer = typeof req.body?.answer === 'string' ? req.body.answer : undefined;
    const item = allItems(bundle.content).find((candidate) => candidate.id === itemId);
    if (!item || answer === undefined) {
      res.status(400).json({ error: 'itemId and answer are required' });
      return;
    }
    const key = bundle.keys.keys[item.id];
    if (!key) {
      res.status(404).json({ error: 'Answer key not found' });
      return;
    }
    const grade = gradeItem(item, answer, key);
    res.json({
      ...grade,
      explanation: key.explanation ?? null,
      evidence: key.evidence ?? null,
    });
  } catch (error) {
    console.error('[POST /api/exams/:examId/check]', error);
    res.status(500).json({ error: 'Failed to check answer' });
  }
});


