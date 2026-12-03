import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { adminTestsRouter, testsRouter } from './routes/tests.js';
import { adminLessonsRouter, lessonsRouter } from './routes/lessons.js';
import { bookmarksRouter } from './routes/bookmarks.js';
import { attemptsRouter } from './routes/attempts.js';
import { meRouter } from './routes/me.js';
import { vocabRouter } from './routes/vocab.js';

const app = express();
const PORT = process.env.PORT || process.env.SERVER_PORT || 3001;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:3000' }));
app.use(express.json({ limit: '900kb' }));

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.json({
    service: 'tiengduc.online API',
    status: 'ok',
    endpoints: [
      '/api/health',
      '/api/tests',
      '/api/tests/:testId',
      '/api/lessons',
      '/api/lessons/:lessonId',
      '/api/admin/tests',
      '/api/admin/tests/:testId',
      '/api/admin/lessons',
      '/api/bookmarks',
      '/api/attempts',
      'POST /api/me/profile',
      '/api/me/stats',
      '/api/vocab',
    ],
  });
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/tests', testsRouter);
app.use('/api/admin/tests', adminTestsRouter);
app.use('/api/lessons', lessonsRouter);
app.use('/api/admin/lessons', adminLessonsRouter);
app.use('/api/bookmarks', bookmarksRouter);
app.use('/api/attempts', attemptsRouter);
app.use('/api/me', meRouter);
app.use('/api/vocab', vocabRouter);

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[ERROR]', err.message);
  if (err.status === 413) {
    res.status(413).json({ error: 'Request body exceeds the 900 KB limit' });
    return;
  }
  if (err.status === 400) {
    res.status(400).json({ error: 'Invalid JSON request body' });
    return;
  }
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`✅ API server running on http://localhost:${PORT}`);
});
