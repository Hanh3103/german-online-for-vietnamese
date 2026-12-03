import { Router } from 'express';
import type { LessonBlock, LessonDoc } from '@tiengduc/api-contracts';
import type { UserContentStateDoc } from '../../models/content.js';
import { db } from '../../firebase.js';
import { optionalAuth } from '../../middleware/optionalAuth.js';
import { signedAudioUrl } from '../../services/audio.js';
import { getCatalog, readDocument } from '../../services/catalogCache.js';
import { gradeItem } from '../../services/grading.js';
import { toStateView, userContentStateId } from '../../services/userState.js';
import { getVocabEntries } from '../../services/vocabIndex.js';
import { asLesson, loadLesson, loadLessonBundle } from '../../services/lessonContent.js';

function stringQuery(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function matchesSearch(lesson: LessonDoc, query?: string): boolean {
  if (!query) return true;
  const needle = query.toLocaleLowerCase();
  return lesson.title.toLocaleLowerCase().includes(needle) ||
    lesson.description.vi.toLocaleLowerCase().includes(needle) ||
    lesson.topics.some((topic) => topic.toLocaleLowerCase().includes(needle));
}

async function getGlossary(ids: string[]) {
  if (!ids.length) return {};
  const wanted = new Set(ids);
  const entries = await getVocabEntries();
  return Object.fromEntries(
    entries.filter((entry) => wanted.has(entry.id)).map((entry) => [entry.id, entry])
  );
}

async function withSignedAudio(lessonId: string, blocks: LessonBlock[]) {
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

async function readState(userId: string, lessonId: string) {
  const snapshot = await db.collection('user_content_state')
    .doc(userContentStateId(userId, 'lesson', lessonId))
    .get();
  return snapshot.exists ? snapshot.data() as UserContentStateDoc : undefined;
}

export const lessonsRouter = Router();

lessonsRouter.get('/', optionalAuth, async (req, res) => {
  try {
    const level = stringQuery(req.query.level);
    const topic = stringQuery(req.query.topic);
    const track = stringQuery(req.query.track);
    const skill = stringQuery(req.query.skill);
    const query = stringQuery(req.query.q);
    const status = stringQuery(req.query.status);
    const catalog = (await getCatalog('lesson')).map(asLesson).filter((lesson) => lesson.isPublished);
    const stateSnapshot = req.uid
      ? await db.collection('user_content_state').where('userId', '==', req.uid).get()
      : undefined;
    const states = new Map(
      stateSnapshot?.docs
        .filter((doc) => doc.get('kind') === 'lesson')
        .map((doc) => [String(doc.get('contentId')), doc.data() as UserContentStateDoc]) ?? []
    );
    const items = catalog
      .filter((lesson) => !level || level === 'all' || lesson.level === level)
      .filter((lesson) => !topic || topic === 'all' || lesson.topics.includes(topic))
      .filter((lesson) => !track || track === 'all' || lesson.track === track)
      .filter((lesson) => !skill || skill === 'all' || lesson.skill === skill)
      .filter((lesson) => matchesSearch(lesson, query))
      .map((lesson) => ({
        ...lesson,
        user: req.uid ? toStateView(states.get(lesson.id)) : null,
      }))
      .filter((lesson) => !status || status === 'all' || lesson.user?.status === status)
      .sort((left, right) => left.order - right.order || left.title.localeCompare(right.title));
    res.json(items);
  } catch (error) {
    console.error('[GET /api/lessons]', error);
    res.status(500).json({ error: 'Failed to fetch lessons' });
  }
});

lessonsRouter.get('/:lessonId', optionalAuth, async (req, res) => {
  try {
    const lesson = await loadLesson(req.params.lessonId);
    if (!lesson || !lesson.isPublished) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    if (lesson.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const state = req.uid ? await readState(req.uid, lesson.id) : undefined;
    res.json({ ...lesson, user: req.uid ? toStateView(state) : null });
  } catch (error) {
    console.error('[GET /api/lessons/:lessonId]', error);
    res.status(500).json({ error: 'Failed to fetch lesson' });
  }
});

lessonsRouter.get('/:lessonId/content', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadLessonBundle(req.params.lessonId);
    if (!bundle || !bundle.lesson.isPublished) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    if (bundle.lesson.isProOnly && req.isPro !== true) {
      res.status(403).json({ error: 'Pro subscription required' });
      return;
    }
    const blocks = await withSignedAudio(bundle.lesson.id, bundle.content.blocks);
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
    console.error('[GET /api/lessons/:lessonId/content]', error);
    res.status(500).json({ error: 'Failed to fetch lesson content' });
  }
});

lessonsRouter.get('/:lessonId/transcripts', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadLessonBundle(req.params.lessonId);
    if (!bundle || !bundle.lesson.isPublished) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    const transcripts = bundle.keys.transcripts ?? {};
    const vocabIds = Object.values(transcripts).flatMap((transcript) => transcript.vocabIds ?? []);
    res.json({ transcripts, glossary: await getGlossary(vocabIds) });
  } catch (error) {
    console.error('[GET /api/lessons/:lessonId/transcripts]', error);
    res.status(500).json({ error: 'Failed to fetch lesson transcripts' });
  }
});

lessonsRouter.post('/:lessonId/check', optionalAuth, async (req, res) => {
  try {
    const bundle = await loadLessonBundle(req.params.lessonId);
    if (!bundle || !bundle.lesson.isPublished) {
      res.status(404).json({ error: 'Lesson not found' });
      return;
    }
    if (bundle.lesson.isProOnly && req.isPro !== true) {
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
    console.error('[POST /api/lessons/:lessonId/check]', error);
    res.status(500).json({ error: 'Failed to check lesson answer' });
  }
});


