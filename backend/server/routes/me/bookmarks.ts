import { Router } from 'express';
import type { ContentKind, UserContentStateView } from '@tiengduc/api-contracts';
import type { UserContentStateDoc } from '../../models/content.js';
import { requireAuth } from '../../middleware/requireAuth.js';
import { getCatalog } from '../../services/catalogCache.js';
import { toExamFrontendView } from '../../services/publicCatalog.js';
import { toStateView, userContentStateId } from '../../services/userState.js';
import { db } from '../../firebase.js';

export const bookmarksRouter = Router();
bookmarksRouter.use(requireAuth);

export const examBookmarkRouter = Router();
examBookmarkRouter.use(requireAuth);

export const lessonBookmarkRouter = Router();
lessonBookmarkRouter.use(requireAuth);

export const tipBookmarkRouter = Router();
tipBookmarkRouter.use(requireAuth);

type BookmarkItem = Record<string, unknown> & {
  kind: ContentKind;
  user: UserContentStateView;
};

function matchesQuery(item: Record<string, unknown>, query: string) {
  const needle = query.toLocaleLowerCase();
  const title = typeof item.title === 'string' ? item.title : '';
  const description =
    typeof item.description === 'object' &&
    item.description !== null &&
    'vi' in item.description &&
    typeof item.description.vi === 'string'
      ? item.description.vi
      : '';
  const topics = Array.isArray(item.topics) ? item.topics.filter((topic) => typeof topic === 'string') : [];
  return title.toLocaleLowerCase().includes(needle) ||
    description.toLocaleLowerCase().includes(needle) ||
    topics.some((topic) => topic.toLocaleLowerCase().includes(needle));
}

bookmarksRouter.get('/', async (req, res) => {
  try {
    const kind = typeof req.query.kind === 'string' ? req.query.kind : 'all';
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!['all', 'exam', 'lesson', 'tip'].includes(kind)) {
      res.status(400).json({ error: 'kind must be exam, lesson, or tip' });
      return;
    }

    const stateSnapshot = await db.collection('user_content_state')
      .where('userId', '==', req.uid)
      .where('saved', '==', true)
      .get();
    const states = stateSnapshot.docs.map((doc) => doc.data() as UserContentStateDoc);
    const [exams, lessons, tips] = await Promise.all([
      kind === 'lesson' || kind === 'tip' ? Promise.resolve([]) : getCatalog('exam'),
      kind === 'exam' || kind === 'tip' ? Promise.resolve([]) : getCatalog('lesson'),
      kind === 'exam' || kind === 'lesson' ? Promise.resolve([]) : getCatalog('tip'),
    ]);
    const catalogs = new Map<string, Record<string, unknown>>();
    for (const item of exams) {
      const view = toExamFrontendView(item);
      catalogs.set(`${item.kind}:${item.id}`, {
        ...view,
        topics: item.topics,
        isPublished: item.isPublished,
      });
    }
    for (const item of lessons) {
      catalogs.set(`${item.kind}:${item.id}`, item);
    }
    for (const item of tips) {
      catalogs.set(`${item.kind}:${item.id}`, item);
    }

    const items: BookmarkItem[] = states
      .filter((state) => kind === 'all' || state.kind === kind)
      .flatMap((state): BookmarkItem[] => {
        const catalog = catalogs.get(`${state.kind}:${state.contentId}`);
        if (!catalog || catalog.isPublished !== true) return [];
        const item: BookmarkItem = {
          ...catalog,
          kind: state.kind,
          user: toStateView(state),
        };
        return query && !matchesQuery(item, query) ? [] : [item];
      })
      .sort((left, right) => (right.user.savedAt ?? '').localeCompare(left.user.savedAt ?? ''));

    const counts: Record<string, number> = {
      all: items.length,
      exam: items.filter((item) => item.kind === 'exam').length,
      lesson: items.filter((item) => item.kind === 'lesson').length,
      tip: items.filter((item) => item.kind === 'tip').length,
    };
    res.json({ items, counts });
  } catch (error) {
    console.error('[GET /api/bookmarks]', error);
    res.status(500).json({ error: 'Failed to fetch bookmarks' });
  }
});

examBookmarkRouter.put('/:examId/bookmark', async (req, res) => {
  try {
    const exam = (await getCatalog('exam')).find((item) => item.id === req.params.examId);
    if (!exam || !exam.isPublished) {
      res.status(404).json({ error: 'Published exam not found' });
      return;
    }
    const saved = req.body?.saved;
    if (typeof saved !== 'boolean') {
      res.status(400).json({ error: 'saved must be a boolean' });
      return;
    }
    const ref = db.collection('user_content_state').doc(userContentStateId(req.uid!, 'exam', exam.id));
    await ref.set({
      userId: req.uid,
      kind: 'exam',
      contentId: exam.id,
      skill: exam.skill,
      saved,
      ...(saved ? { savedAt: new Date().toISOString() } : {}),
      status: 'not-started',
      attemptCount: 0,
      updatedAt: new Date().toISOString(),
    }, { merge: true });
    res.json({ ok: true, saved });
  } catch (error) {
    console.error('[PUT /api/exams/:examId/bookmark]', error);
    res.status(500).json({ error: 'Failed to update bookmark' });
  }
});

lessonBookmarkRouter.put('/:lessonId/bookmark', async (req, res) => {
  try {
    const lesson = (await getCatalog('lesson')).find((item) => item.id === req.params.lessonId);
    if (!lesson || !lesson.isPublished) {
      res.status(404).json({ error: 'Published lesson not found' });
      return;
    }
    if (typeof req.body?.saved !== 'boolean') {
      res.status(400).json({ error: 'saved must be a boolean' });
      return;
    }
    await db.collection('user_content_state')
      .doc(userContentStateId(req.uid!, 'lesson', lesson.id))
      .set({
        userId: req.uid,
        kind: 'lesson',
        contentId: lesson.id,
        skill: lesson.skill,
        saved: req.body.saved,
        ...(req.body.saved ? { savedAt: new Date().toISOString() } : {}),
        status: 'not-started',
        attemptCount: 0,
        updatedAt: new Date().toISOString(),
      }, { merge: true });
    res.json({ ok: true, saved: req.body.saved });
  } catch (error) {
    console.error('[PUT /api/lessons/:lessonId/bookmark]', error);
    res.status(500).json({ error: 'Failed to update lesson bookmark' });
  }
});

tipBookmarkRouter.put('/:tipId/bookmark', async (req, res) => {
  try {
    const tip = (await getCatalog('tip')).find((item) => item.id === req.params.tipId);
    if (!tip || !tip.isPublished) {
      res.status(404).json({ error: 'Published tipp not found' });
      return;
    }
    if (typeof req.body?.saved !== 'boolean') {
      res.status(400).json({ error: 'saved must be a boolean' });
      return;
    }
    await db.collection('user_content_state')
      .doc(userContentStateId(req.uid!, 'tip', tip.id))
      .set({
        userId: req.uid,
        kind: 'tip',
        contentId: tip.id,
        skill: tip.skill,
        saved: req.body.saved,
        ...(req.body.saved ? { savedAt: new Date().toISOString() } : {}),
        status: 'not-started',
        attemptCount: 0,
        updatedAt: new Date().toISOString(),
      }, { merge: true });
    res.json({ ok: true, saved: req.body.saved });
  } catch (error) {
    console.error('[PUT /api/tipps/:tipId/bookmark]', error);
    res.status(500).json({ error: 'Failed to update tipp bookmark' });
  }
});
