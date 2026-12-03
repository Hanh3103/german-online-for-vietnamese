import { Router } from 'express';
import type { ContentKind, UserContentStateView } from '@tiengduc/api-contracts';
import type { UserContentStateDoc } from '../models/content.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { getCatalog } from '../services/catalogCache.js';
import { toTestFrontendView } from '../services/publicCatalog.js';
import { toStateView } from '../services/userState.js';
import { db } from '../firebase.js';

export const bookmarksRouter = Router();
bookmarksRouter.use(requireAuth);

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
    if (!['all', 'test', 'lesson'].includes(kind)) {
      res.status(400).json({ error: 'kind must be test or lesson' });
      return;
    }

    const stateSnapshot = await db.collection('user_content_state')
      .where('userId', '==', req.uid)
      .where('saved', '==', true)
      .get();
    const states = stateSnapshot.docs.map((doc) => doc.data() as UserContentStateDoc);
    const [tests, lessons] = await Promise.all([
      kind === 'lesson' ? Promise.resolve([]) : getCatalog('test'),
      kind === 'test' ? Promise.resolve([]) : getCatalog('lesson'),
    ]);
    const catalogs = new Map<string, Record<string, unknown>>();
    for (const item of tests) {
      const view = toTestFrontendView(item);
      catalogs.set(`${item.kind}:${item.id}`, {
        ...view,
        topics: item.topics,
        isPublished: item.isPublished,
      });
    }
    for (const item of lessons) {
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
    const counts: Record<ContentKind | 'all', number> = {
      all: items.length,
      test: items.filter((item) => item.kind === 'test').length,
      lesson: items.filter((item) => item.kind === 'lesson').length,
    };
    res.json({ items, counts });
  } catch (error) {
    console.error('[GET /api/bookmarks]', error);
    res.status(500).json({ error: 'Failed to fetch bookmarks' });
  }
});
