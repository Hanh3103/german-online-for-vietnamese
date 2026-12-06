import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { adminExamsRouter } from './routes/admin/exams.js';
import { adminLessonsRouter } from './routes/admin/lessons.js';
import { adminTippsRouter } from './routes/admin/tipps.js';
import { examsRouter } from './routes/public/exams.js';
import { lessonsRouter } from './routes/public/lessons.js';
import { tippsRouter } from './routes/public/tipps.js';
import { vocabRouter } from './routes/public/vocab.js';
import { bookmarksRouter, lessonBookmarkRouter, examBookmarkRouter, tipBookmarkRouter } from './routes/me/bookmarks.js';
import { attemptsRouter, examSubmissionRouter } from './routes/me/attempts.js';
import { meRouter } from './routes/me/stats.js';
import { draftsRouter } from './routes/me/drafts.js';
import { lessonProgressRouter, tipProgressRouter } from './routes/me/progress.js';
import { notebookRouter } from './routes/me/notebook.js';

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
      '/api/exams',
      '/api/exams/:examId',
      '/api/lessons',
      '/api/lessons/:lessonId',
      '/api/tipps',
      '/api/tipps/:tipId',
      '/api/admin/exams',
      '/api/admin/exams/:examId',
      '/api/admin/lessons',
      '/api/admin/tipps',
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
app.use('/api/exams', examsRouter);
app.use('/api/admin/exams', adminExamsRouter);
app.use('/api/exams', draftsRouter);
app.use('/api/exams', examBookmarkRouter);
app.use('/api/exams', examSubmissionRouter);
app.use('/api/lessons', lessonsRouter);
app.use('/api/admin/lessons', adminLessonsRouter);
app.use('/api/tipps', tippsRouter);
app.use('/api/admin/tipps', adminTippsRouter);
app.use('/api/lessons', lessonProgressRouter);
app.use('/api/lessons', lessonBookmarkRouter);
app.use('/api/tipps', tipProgressRouter);
app.use('/api/tipps', tipBookmarkRouter);
app.use('/api/bookmarks', bookmarksRouter);
app.use('/api/attempts', attemptsRouter);
app.use('/api/me', meRouter);
app.use('/api/vocab', vocabRouter);
app.use('/api/vocab', notebookRouter);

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
