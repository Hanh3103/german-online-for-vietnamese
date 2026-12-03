import type {
  CatalogItem,
  ContentKind,
  ContentMode,
  AttemptView,
  LessonBlock,
  LessonDoc,
  ProductiveResponse,
  TestContentDoc,
  TestFrontendView,
  UserProfileView,
  UserContentStateView,
  VocabEntry,
} from '@tiengduc/api-contracts';

const API_BASE = import.meta.env.VITE_API_URL ?? '';
type TokenProvider = () => Promise<string | null>;

let tokenProvider: TokenProvider = async () => null;

export function setApiTokenProvider(provider: TokenProvider) {
  tokenProvider = provider;
}

export function getApiToken() {
  return tokenProvider();
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('content-type')) headers.set('content-type', 'application/json');
  const token = await tokenProvider();
  if (token) headers.set('authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const responseText = await response.text();
  let payload: unknown;
  try {
    payload = responseText ? JSON.parse(responseText) : null;
  } catch {
    throw new ApiError('Server returned invalid JSON', response.status);
  }
  if (!response.ok) {
    const message =
      typeof payload === 'object' && payload !== null && 'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : `Request failed (${response.status})`;
    throw new ApiError(message, response.status, payload);
  }
  return payload as T;
}

function queryString(params: Record<string, string | undefined>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const value = query.toString();
  return value ? `?${value}` : '';
}

export function listTests(filters: {
  skill?: string;
  level?: string;
  provider?: string;
  duration?: string;
  status?: string;
  q?: string;
} = {}) {
  return apiRequest<(TestFrontendView & { user: UserContentStateView | null })[]>(
    `/api/tests${queryString(filters)}`
  );
}

export function getTest(testId: string) {
  return apiRequest<TestFrontendView & { user: UserContentStateView | null }>(
    `/api/tests/${encodeURIComponent(testId)}`
  );
}

export function startTest(testId: string, mode: ContentMode) {
  return apiRequest<{
    test: TestFrontendView;
    content: TestContentDoc;
    draft: Record<string, unknown> | null;
    glossary: Record<string, VocabEntry>;
  }>(`/api/tests/${encodeURIComponent(testId)}/start`, {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

export function getTestTranscripts(testId: string) {
  return apiRequest<{
    transcripts: Record<string, { body: string; vocabIds?: string[] }>;
    glossary: Record<string, VocabEntry>;
  }>(`/api/tests/${encodeURIComponent(testId)}/transcripts`);
}

export function saveTestDraft(testId: string, draft: Record<string, unknown>) {
  return apiRequest<{ ok: boolean }>(`/api/tests/${encodeURIComponent(testId)}/draft`, {
    method: 'PUT',
    body: JSON.stringify(draft),
  });
}

export function checkTestAnswer(testId: string, itemId: string, answer: string) {
  return apiRequest<{
    correct: boolean;
    points: number;
    correctAnswer?: string;
    explanation?: { vi: string };
    evidence?: { stimulusId: string; quote: string };
  }>(`/api/tests/${encodeURIComponent(testId)}/check`, {
    method: 'POST',
    body: JSON.stringify({ mode: 'practice', itemId, answer }),
  });
}

export function submitTest(testId: string, data: {
  mode: ContentMode;
  answers: Record<string, string>;
  responses?: Record<string, ProductiveResponse>;
  timeSpentSeconds: number;
}) {
  return apiRequest<{
    persisted: boolean;
    attempt: AttemptView & { id?: string; date?: string };
    review: Record<string, unknown>;
    streak: { current: number; longest: number; qualifiedToday: boolean } | null;
    glossary?: Record<string, VocabEntry>;
    transcripts?: Record<string, { body: string; vocabIds?: string[] }>;
  }>(`/api/tests/${encodeURIComponent(testId)}/submit`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function setBookmark(kind: ContentKind, contentId: string, saved: boolean) {
  const collection = kind === 'test' ? 'tests' : 'lessons';
  return apiRequest<{ ok: boolean; saved: boolean }>(
    `/api/${collection}/${encodeURIComponent(contentId)}/bookmark`,
    { method: 'PUT', body: JSON.stringify({ saved }) }
  );
}

export function listLessons(filters: {
  skill?: string;
  level?: string;
  topic?: string;
  track?: string;
  status?: string;
  q?: string;
} = {}) {
  return apiRequest<(LessonDoc & { user: UserContentStateView | null })[]>(
    `/api/lessons${queryString(filters)}`
  );
}

export function getLessonContent(lessonId: string) {
  return apiRequest<{
    version: number;
    blocks: LessonBlock[];
    glossary: Record<string, VocabEntry>;
  }>(`/api/lessons/${encodeURIComponent(lessonId)}/content`);
}

export function saveLessonProgress(lessonId: string, data: {
  lastBlockIndex: number;
  doneBlockIds: string[];
}) {
  return apiRequest<{
    status: string;
    progress: { done: number; total: number; percentage: number };
  }>(
    `/api/lessons/${encodeURIComponent(lessonId)}/progress`,
    { method: 'PUT', body: JSON.stringify(data) }
  );
}

export function checkLessonAnswer(lessonId: string, itemId: string, answer: string) {
  return apiRequest<{
    correct: boolean;
    points: number;
    correctAnswer?: string;
    explanation?: { vi: string };
    evidence?: { stimulusId: string; quote: string };
  }>(`/api/lessons/${encodeURIComponent(lessonId)}/check`, {
    method: 'POST',
    body: JSON.stringify({ itemId, answer }),
  });
}

export function getLessonTranscripts(lessonId: string) {
  return apiRequest<{
    transcripts: Record<string, { body: string; vocabIds?: string[] }>;
    glossary: Record<string, VocabEntry>;
  }>(`/api/lessons/${encodeURIComponent(lessonId)}/transcripts`);
}

export function getBookmarks(kind: ContentKind | 'all' = 'all') {
  return apiRequest<{
    items: CatalogItem[];
    counts: { all: number; test: number; lesson: number };
  }>(`/api/bookmarks?kind=${kind}`);
}

export function listAttempts(limit = 50) {
  return apiRequest<(AttemptView & { id: string })[]>(
    `/api/attempts${queryString({ limit: String(limit) })}`
  );
}

export function initializeMyProfile() {
  return apiRequest<UserProfileView>('/api/me/profile', { method: 'POST' });
}

export function getStats() {
  return apiRequest<{
    streak: { current: number; longest: number; qualifiedToday: boolean; atRisk: boolean };
    dailyGoal: { count: number; countsFrom: ContentKind[] };
    remainingToday: number;
  }>('/api/me/stats');
}

export function searchVocabulary(query: string, limit = 5) {
  return apiRequest<{
    results: { entry: VocabEntry; matchType: 'form' | 'lemma-prefix' | 'meaning'; saved: boolean | null }[];
  }>(`/api/vocab/lookup${queryString({ q: query, limit: String(limit) })}`);
}

export function saveVocabulary(entryId: string, source?: {
  kind: ContentKind;
  contentId: string;
  stimulusId?: string;
  sentence?: string;
}) {
  return apiRequest<{ entryId: string; savedAt: string; sources: unknown[] }>(
    `/api/vocab/notebook/${encodeURIComponent(entryId)}`,
    { method: 'PUT', body: JSON.stringify({ ...(source ? { source } : {}) }) }
  );
}

export function listVocabularyNotebook() {
  return apiRequest<{
    items: { entry: VocabEntry; note: string; sources: unknown[]; savedAt: string }[];
    nextCursor: string | null;
    total: number;
  }>('/api/vocab/notebook');
}

export function removeVocabulary(entryId: string) {
  return apiRequest<{ ok: boolean }>(
    `/api/vocab/notebook/${encodeURIComponent(entryId)}`,
    { method: 'DELETE' }
  );
}
