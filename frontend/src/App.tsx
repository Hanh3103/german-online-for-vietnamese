/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  NavSection,
  ExamViewModel,
  VocabItem,
  ExamAttemptRecord,
} from './types';
import type {
  AttemptView,
  ExamContentDoc,
  ExamFrontendView,
  ExamItem,
  LessonDoc,
  TipDoc,
  UserContentStateView,
} from '@tiengduc/api-contracts';
import {
  checkExamAnswer,
  getApiToken,
  initializeMyProfile,
  getLessonContent,
  getStats,
  listAttempts,
  listLessons,
  listExams,
  listTipps,
  getTipContent,
  listVocabularyNotebook,
  removeVocabulary,
  setBookmark,
  startExam,
  submitExam,
} from './lib/api';
import { useAuth } from './auth/AuthProvider';
import { toExamViewModel } from './lib/adapters';
import { useMediaQuery } from './lib/useMediaQuery';
import { LeftSidebar } from './components/LeftSidebar';
import { TopBar } from './components/TopBar';
import { ExamModal } from './components/ExamModal';
import { VocabView } from './components/VocabView';
import { SavedExamsView } from './components/SavedExamsView';
import { HistoryView } from './components/HistoryView';
import { ProfileView } from './components/ProfileView';
import { SkillLibraryPage } from './components/SkillLibraryPage';
import { hoerenConfig, lessonsConfig } from './components/SkillPageConfig';
import { MascotAndStreak } from './components/MascotAndStreak';
import { Toast, ToastMessage } from './components/Toast';
import { ExamRunner } from './components/ExamRunner';
import { LessonViewer } from './components/LessonViewer';
import { LessonsCatalogView } from './components/LessonsCatalogView';
import { StrategyTipsView } from './components/StrategyTipsView';

type CatalogExam = ExamFrontendView & { user: UserContentStateView | null };
type CatalogLesson = LessonDoc & { user: UserContentStateView | null };
type CatalogTip = TipDoc & { user: UserContentStateView | null };

function readGuestBookmarks(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem('tiengduc.guestBookmarks') ?? '[]');
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : [];
  } catch (error) {
    console.error('Unable to read guest bookmarks', error);
    return [];
  }
}

function readGuestVocab(): VocabItem[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem('tiengduc.guestVocabulary') ?? '[]');
    if (!Array.isArray(stored)) return [];
    return stored.flatMap((item) => {
      if (typeof item !== 'object' || item === null || !('id' in item) || !('vocab' in item)) return [];
      const { id, vocab } = item as { id: unknown; vocab: unknown };
      return typeof id === 'string' && typeof vocab === 'object' && vocab !== null
        ? [{ ...(vocab as Omit<VocabItem, 'id'>), id, entryId: id }]
        : [];
    });
  } catch (error) {
    console.error('Unable to read guest vocabulary', error);
    return [];
  }
}

export default function App() {
  const {
    user: authUser,
    ready: authReady,
    configured: firebaseConfigured,
    authError,
    signInWithEmail,
    createAccount,
    signInWithGoogle,
    signOut,
  } = useAuth();

  // Navigation & Layout
  const [activeNav, setActiveNav] = useState<NavSection>('lesen');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  // Below the `lg` breakpoint the sidebar always stays in its compact icon form.
  const isSmallScreen = useMediaQuery('(max-width: 1023px)');
  const isSidebarCompact = isSidebarCollapsed || isSmallScreen;

  // Data State
  const [catalogExams, setCatalogExams] = useState<CatalogExam[]>([]);
  const [catalogLessons, setCatalogLessons] = useState<CatalogLesson[]>([]);
  const [catalogTips, setCatalogTips] = useState<CatalogTip[]>([]);
  const [exams, setExams] = useState<ExamViewModel[]>([]);
  const [vocabList, setVocabList] = useState<VocabItem[]>([]);
  const [historyList, setHistoryList] = useState<ExamAttemptRecord[]>([]);
  const [streakCount, setStreakCount] = useState<number>(0);
  const [dailyGoalCount, setDailyGoalCount] = useState<number | null>(null);
  const [remainingToday, setRemainingToday] = useState<number | null>(null);
  const [hasAccountData, setHasAccountData] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Modals & Active Test
  const [selectedExamForModal, setSelectedExamForModal] = useState<ExamViewModel | null>(null);
  const [pendingModeConflict, setPendingModeConflict] = useState<{
    exam: ExamViewModel;
    mode: 'timed' | 'practice';
  } | null>(null);
  const [runningExam, setRunningExam] = useState<{
    exam: ExamFrontendView;
    content: Awaited<ReturnType<typeof startExam>>['content'];
    draft: Record<string, unknown> | null;
    glossary: Awaited<ReturnType<typeof startExam>>['glossary'];
    mode: 'timed' | 'practice';
    onlyItemIds?: string[];
    disablePersistence?: boolean;
    localRetry?: boolean;
    retryReview?: Record<string, { correct?: boolean | null; points?: number; correctAnswer?: string; explanation?: { vi?: string; en?: string; de?: string } }>;
    retryResults?: Record<string, { correct?: boolean | null; points?: number; correctAnswer?: string }>;
  } | null>(null);
  const [runningLesson, setRunningLesson] = useState<{
    kind: 'lesson' | 'tip';
    lesson: CatalogLesson | CatalogTip;
    blocks: Awaited<ReturnType<typeof getLessonContent>>['blocks'];
    glossary: Awaited<ReturnType<typeof getLessonContent>>['glossary'];
  } | null>(null);
  const [examResult, setExamResult] = useState<{
    exam: ExamFrontendView;
    content: ExamContentDoc;
    attempt: AttemptView & { id?: string; date?: string };
    review: Record<string, { correct?: boolean | null; points?: number; correctAnswer?: string; explanation?: { vi?: string; en?: string; de?: string }; evidence?: { stimulusId?: string; quote?: string } }>;
    mode: 'timed' | 'practice';
  } | null>(null);
  const [examReviewFilter, setExamReviewFilter] = useState<'all' | 'wrong' | 'unanswered' | 'correct'>('all');
  const [isOpenStreakFlyout, setIsOpenStreakFlyout] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = (
    title: string,
    subtext?: string,
    actionText?: string,
    onAction?: () => void
  ) => {
    const id = `toast-${Date.now()}`;
    const newToast: ToastMessage = { id, title, subtext, actionText, onAction };
    setToasts((prev) => [...prev, newToast]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const handleDismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const loadCatalog = useCallback(async (options?: { silent?: boolean }) => {
    if (!authReady) return;
    const silent = options?.silent === true;
    if (!silent) {
      setCatalogLoading(true);
      setCatalogExams([]);
      setCatalogLessons([]);
      setCatalogTips([]);
      setExams([]);
    }
    try {
      const [examItems, lessonItems, tipItems] = await Promise.all([
        listExams({ skill: 'all' }),
        listLessons({ skill: 'all' }),
        listTipps({ skill: 'all' }),
      ]);
      const guestBookmarks = readGuestBookmarks();
      const mergeGuestProgress = <T extends { id: string; stats: { blockCount: number }; user: CatalogExam['user'] }>(
        items: T[],
        kind: 'lesson' | 'tip'
      ): T[] => items.map((item) => {
        if (item.user) return item;
        const saved = guestBookmarks.includes(item.id);
        try {
          const key = kind === 'tip' ? `tiengduc.tipProgress.${item.id}` : `tiengduc.lessonProgress.${item.id}`;
          const raw = localStorage.getItem(key);
          if (!raw) {
            return saved ? { ...item, user: { status: 'not-started', saved, progress: { done: 0, total: item.stats.blockCount, percentage: 0 } } } : item;
          }
          const p = JSON.parse(raw) as { lastBlockIndex?: number; doneBlockIds?: string[]; questionCorrect?: number; questionTotal?: number };
          const doneIds = Array.isArray(p.doneBlockIds) ? p.doneBlockIds : [];
          const total = item.stats.blockCount ?? 0;
          const complete = total > 0 && doneIds.length >= total;
          const started = doneIds.length > 0 || (typeof p.lastBlockIndex === 'number' && p.lastBlockIndex >= 0);
          const status: 'completed' | 'in-progress' | 'not-started' = complete ? 'completed' : started ? 'in-progress' : 'not-started';
          const qTotal = typeof p.questionTotal === 'number' && p.questionTotal > 0 ? p.questionTotal : 0;
          const qCorrect = typeof p.questionCorrect === 'number' ? Math.max(0, Math.min(p.questionCorrect, qTotal)) : 0;
          const progress = qTotal > 0
            ? { done: qCorrect, total: qTotal, percentage: Math.round((qCorrect / qTotal) * 100) }
            : { done: Math.min(doneIds.length, total), total, percentage: total > 0 ? Math.round((Math.min(doneIds.length, total) / total) * 100) : 0 };
          return {
            ...item,
            user: {
              status,
              saved,
              progress,
              lastBlockIndex: typeof p.lastBlockIndex === 'number' ? p.lastBlockIndex : 0,
              doneBlockIds: doneIds,
            },
          };
        } catch {
          return saved ? { ...item, user: { status: 'not-started', saved } } : item;
        }
      });

      const examsWithGuestBookmarks = examItems.map((exam) => ({
        ...exam,
        user: exam.user ?? (guestBookmarks.includes(exam.id)
          ? { status: 'not-started' as const, saved: true }
          : null),
      }));
      const lessonsWithGuestBookmarks = mergeGuestProgress(
        lessonItems.map((lesson) => ({ ...lesson })),
        'lesson'
      );
      const tipsWithGuestBookmarks = mergeGuestProgress(
        tipItems.map((tip) => ({ ...tip })),
        'tip'
      );
      setCatalogExams(examsWithGuestBookmarks);
      setCatalogLessons(lessonsWithGuestBookmarks);
      setCatalogTips(tipsWithGuestBookmarks);
      setExams(examsWithGuestBookmarks.map(toExamViewModel));
      setCatalogError(null);
    } catch (error) {
      if (!silent) {
        setCatalogError(error instanceof Error ? error.message : 'Không tải được thư viện nội dung.');
      }
    } finally {
      if (!silent) setCatalogLoading(false);
    }
  }, [authReady, authUser?.uid]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    let active = true;
    setHistoryList([]);
    setStreakCount(0);
    setDailyGoalCount(null);
    setRemainingToday(null);
    setHasAccountData(false);
    if (!authReady) return () => { active = false; };

    const loadAccountData = async () => {
      try {
        // In dev mode the backend uses the fixed dev-user even without a real token.
        await initializeMyProfile();
        // Load each account resource independently so one failing endpoint
        // (e.g. attempts) doesn't hide saved vocabulary.
        const [notebookResult, statsResult, attemptsResult] = await Promise.allSettled([
          listVocabularyNotebook(),
          getStats(),
          listAttempts(),
        ]);
        if (!active) return;
        if (notebookResult.status === 'fulfilled') {
          setVocabList(notebookResult.value.items.map(({ entry }) => ({
            id: entry.id,
            entryId: entry.id,
            word: `${entry.article ? `${entry.article} ` : ''}${entry.lemma}`,
            article: entry.article === 'der' || entry.article === 'die' || entry.article === 'das' ? entry.article : '',
            plural: entry.plural ?? '',
            meaningVi: entry.meaning.vi,
            exampleDe: entry.examples[0]?.de ?? '',
            exampleVi: entry.examples[0]?.vi ?? '',
            level: entry.level.toUpperCase() as VocabItem['level'],
            topic: entry.topics[0] ?? 'Chung',
            bookmarked: true,
          })));
        } else {
          console.error('Unable to load vocabulary notebook', notebookResult.reason);
        }
        if (statsResult.status === 'fulfilled') {
          setStreakCount(statsResult.value.streak.current);
          setDailyGoalCount(statsResult.value.dailyGoal.count);
          setRemainingToday(statsResult.value.remainingToday);
        }
        if (attemptsResult.status === 'fulfilled') {
          setHistoryList(attemptsResult.value.map((attempt) => ({
            id: attempt.id,
            examId: attempt.examId,
            examTitle: attempt.titleSnapshot,
            levelBadge: attempt.level.toUpperCase(),
            date: new Date(attempt.submittedAt).toLocaleDateString('vi-VN'),
            score: attempt.score.raw,
            totalQuestions: attempt.score.max,
            percentage: attempt.score.percentage,
            timeSpentSeconds: attempt.timeSpentSeconds,
            passed: attempt.passed ?? false,
            mode: attempt.mode,
          })));
        }
        setHasAccountData(true);
      } catch (error) {
        console.error('Unable to load account content state', error);
        // Keep the current list on transient load errors so saved words don't appear to disappear.
        if (active) {
          setVocabList((prev) => (prev.length > 0 ? prev : readGuestVocab()));
          showToast('Không tải được dữ liệu tài khoản', error instanceof Error ? error.message : undefined);
        }
      }
    };
    void loadAccountData();
    return () => { active = false; };
  }, [authReady, authUser?.uid]);

  // Bookmark Toggle
  const handleToggleBookmark = async (examId: string) => {
    const current = exams.find((exam) => exam.id === examId);
    if (!current) return;
    const nextSaved = !current.saved;
    const previous = exams;
    const previousCatalog = catalogExams;
    setExams((prev) =>
      prev.map((exam) => exam.id === examId
        ? { ...exam, saved: nextSaved, savedDate: nextSaved ? 'Hôm nay' : undefined }
        : exam)
    );
    setCatalogExams((prev) => prev.map((exam) => exam.id === examId
      ? { ...exam, user: { ...(exam.user ?? { status: 'not-started' }), saved: nextSaved } }
      : exam));
    try {
      if (await getApiToken()) {
        await setBookmark('exam', examId, nextSaved);
      } else {
        const ids = new Set(readGuestBookmarks());
        if (nextSaved) ids.add(examId);
        else ids.delete(examId);
        localStorage.setItem('tiengduc.guestBookmarks', JSON.stringify([...ids]));
      }
      showToast(nextSaved ? 'Đã lưu vào mục yêu thích.' : 'Đã bỏ lưu đề.');
    } catch (error) {
      setExams(previous);
      setCatalogExams(previousCatalog);
      showToast('Không thể cập nhật mục đã lưu', error instanceof Error ? error.message : undefined);
    }
  };

  const handleToggleLessonBookmark = async (lessonId: string) => {
    const current = catalogLessons.find((lesson) => lesson.id === lessonId);
    if (!current) return;
    const nextSaved = !current.user?.saved;
    setCatalogLessons((previous) => previous.map((lesson) => lesson.id === lessonId
      ? { ...lesson, user: { ...(lesson.user ?? { status: 'not-started' }), saved: nextSaved } }
      : lesson));
    try {
      if (await getApiToken()) {
        await setBookmark('lesson', lessonId, nextSaved);
      } else {
        const ids = new Set(readGuestBookmarks());
        if (nextSaved) ids.add(lessonId);
        else ids.delete(lessonId);
        localStorage.setItem('tiengduc.guestBookmarks', JSON.stringify([...ids]));
      }
      showToast(nextSaved ? 'Đã lưu bài học.' : 'Đã bỏ lưu bài học.');
    } catch (error) {
      setCatalogLessons((previous) => previous.map((lesson) => lesson.id === lessonId
        ? { ...lesson, user: current.user }
        : lesson));
      showToast('Không thể cập nhật mục đã lưu', error instanceof Error ? error.message : undefined);
    }
  };

  // Vocab Bookmark Toggle
  const handleToggleVocabBookmark = async (vocabId: string) => {
    const vocab = vocabList.find((item) => item.id === vocabId);
    if (!vocab) return;
    try {
      if (vocab.entryId && await getApiToken()) {
        await removeVocabulary(vocab.entryId);
      } else {
        const stored = JSON.parse(localStorage.getItem('tiengduc.guestVocabulary') ?? '[]') as { id: string }[];
        localStorage.setItem('tiengduc.guestVocabulary', JSON.stringify(stored.filter((item) => item.id !== (vocab.entryId ?? vocab.id))));
      }
      setVocabList((prev) => prev.filter((item) => item.id !== vocabId));
      showToast('Đã xóa từ khỏi sổ từ vựng.');
    } catch (error) {
      showToast('Không thể xóa từ vựng', error instanceof Error ? error.message : undefined);
    }
  };

  // Add vocabulary found in an exam or lesson.
  const handleAddVocab = async (newVocab: Omit<VocabItem, 'id'>) => {
    const item: VocabItem = { ...newVocab, id: newVocab.entryId ?? `v-${Date.now()}` };
    if (!vocabList.some((vocab) => vocab.entryId && vocab.entryId === item.entryId)) {
      setVocabList((prev) => [item, ...prev]);
    }
  };

  // Start Exam
  const handleStartExam = async (exam: ExamViewModel, mode: 'timed' | 'practice') => {
    setSelectedExamForModal(null);
    try {
      if (!catalogExams.some((item) => item.id === exam.id)) {
        throw new Error('Không tìm thấy dữ liệu bài thi.');
      }
      const result = await startExam(exam.id, mode);
      setRunningExam({
        exam: result.exam,
        content: result.content,
        draft: result.draft,
        glossary: result.glossary,
        mode,
      });
    } catch (error) {
      const status = (error as { status?: number })?.status;
      if (status === 409) {
        setPendingModeConflict({ exam, mode });
        return;
      }
      showToast('Không thể bắt đầu bài thi', error instanceof Error ? error.message : undefined);
    }
  };

  const confirmModeConflictRestart = async () => {
    if (!pendingModeConflict) return;
    const { exam, mode } = pendingModeConflict;
    setPendingModeConflict(null);
    try {
      const result = await startExam(exam.id, mode, { forceNew: true });
      setRunningExam({
        exam: result.exam,
        content: result.content,
        draft: result.draft,
        glossary: result.glossary,
        mode,
      });
      void loadCatalog({ silent: true });
    } catch (retryError) {
      showToast('Không thể bắt đầu bài thi', retryError instanceof Error ? retryError.message : undefined);
    }
  };

  const handleOpenLesson = async (lessonId: string) => {
    try {
      const tip = catalogTips.find((item) => item.id === lessonId);
      if (tip) {
        const content = await getTipContent(lessonId);
        const guestProgress = !tip.user && localStorage.getItem(`tiengduc.tipProgress.${lessonId}`);
        const user = tip.user ?? (guestProgress ? JSON.parse(guestProgress) as UserContentStateView : null);
        setRunningLesson({
          kind: 'tip',
          lesson: { ...tip, user },
          blocks: content.blocks,
          glossary: content.glossary,
        });
        return;
      }
      const lesson = catalogLessons.find((item) => item.id === lessonId);
      if (!lesson) throw new Error('Không tìm thấy nội dung.');
      const content = await getLessonContent(lessonId);
      const guestProgress = !lesson.user && localStorage.getItem(`tiengduc.lessonProgress.${lessonId}`);
      const user = lesson.user ?? (guestProgress ? JSON.parse(guestProgress) as UserContentStateView : null);
      setRunningLesson({
        kind: 'lesson',
        lesson: { ...lesson, user },
        blocks: content.blocks,
        glossary: content.glossary,
      });
    } catch (error) {
      showToast('Không thể mở nội dung', error instanceof Error ? error.message : undefined);
    }
  };

  const savedCount = exams.filter((t) => t.saved).length +
    catalogLessons.filter((lesson) => lesson.user?.saved).length +
    catalogTips.filter((tip) => tip.user?.saved).length;
  const completedCount = exams.filter((t) => t.status === 'completed').length;

  if (runningExam) {
    return (
      <>
        <Toast toasts={toasts} onDismiss={handleDismissToast} />
        <ExamRunner
          exam={runningExam.exam}
          content={runningExam.content}
          draft={runningExam.draft}
          glossary={runningExam.glossary}
          mode={runningExam.mode}
          onlyItemIds={runningExam.onlyItemIds}
          disablePersistence={runningExam.disablePersistence}
          onExit={() => setRunningExam(null)}
          onSubmit={runningExam.localRetry ? async (data) => {
            // Local retry: grade selected wrong/unanswered subset via server check endpoint (no full-attempt persistence).
            const items = runningExam.content.parts.flatMap((p) => p.items).filter((it) => (runningExam.onlyItemIds ?? []).includes(it.id));
            let raw = 0;
            let max = 0;
            const results: Record<string, { correct: boolean | null; points: number; correctAnswer?: string }> = {};
            const review: Record<string, { correct?: boolean | null; points?: number; correctAnswer?: string; explanation?: { vi?: string } }> = {};
            for (const item of items) {
              max += item.points;
              const chosen = data.answers[item.id] ?? '';
              if (item.type === 'writing' || item.type === 'speaking') {
                results[item.id] = { correct: null, points: 0 };
                review[item.id] = { correct: null, points: 0 };
                continue;
              }
              if (!chosen.trim()) {
                const prevCorrect = runningExam.retryResults?.[item.id]?.correctAnswer ?? runningExam.retryReview?.[item.id]?.correctAnswer;
                results[item.id] = { correct: false, points: 0, ...(prevCorrect ? { correctAnswer: prevCorrect } : {}) };
                review[item.id] = { correct: false, points: 0, ...(prevCorrect ? { correctAnswer: prevCorrect } : {}), ...(runningExam.retryReview?.[item.id]?.explanation?.vi ? { explanation: { vi: runningExam.retryReview[item.id].explanation!.vi! } } : {}) };
                continue;
              }
              try {
                const checked = await checkExamAnswer(runningExam.exam.id, item.id, chosen);
                const isCorrect = checked.correct === true;
                const points = isCorrect ? item.points : 0;
                if (isCorrect) raw += points;
                results[item.id] = { correct: isCorrect, points, ...(checked.correctAnswer ? { correctAnswer: checked.correctAnswer } : {}) };
                review[item.id] = {
                  correct: isCorrect,
                  points,
                  ...(checked.correctAnswer ? { correctAnswer: checked.correctAnswer } : {}),
                  ...(checked.explanation?.vi ? { explanation: { vi: checked.explanation.vi } } : runningExam.retryReview?.[item.id]?.explanation?.vi ? { explanation: { vi: runningExam.retryReview[item.id].explanation!.vi! } } : {}),
                };
              } catch {
                const prevId = runningExam.retryResults?.[item.id]?.correctAnswer;
                const isCorrect = typeof prevId === 'string' ? chosen === prevId : null;
                const points = isCorrect ? item.points : 0;
                if (isCorrect) raw += points;
                results[item.id] = { correct: isCorrect, points, ...(prevId ? { correctAnswer: prevId } : {}) };
                review[item.id] = { correct: isCorrect, points, ...(prevId ? { correctAnswer: prevId } : {}), ...(runningExam.retryReview?.[item.id]?.explanation?.vi ? { explanation: { vi: runningExam.retryReview[item.id].explanation!.vi! } } : {}) };
              }
            }
            const percentage = max === 0 ? 0 : Math.round((raw / max) * 100);
            const now = new Date().toISOString();
            return {
              persisted: false,
              attempt: {
                examId: runningExam.exam.id,
                examVersion: 0,
                skill: runningExam.exam.skill,
                provider: runningExam.exam.provider,
                level: runningExam.exam.level,
                titleSnapshot: runningExam.exam.title,
                mode: data.mode,
                status: 'graded',
                score: { raw, max, percentage },
                passed: null,
                partScores: [],
                results,
                answers: data.answers,
                responses: data.responses,
                timeSpentSeconds: data.timeSpentSeconds,
                startedAt: now,
                submittedAt: now,
                createdAt: now,
              },
              review,
              streak: null,
              userState: undefined,
            } as unknown as Awaited<ReturnType<typeof submitExam>>;
          } : undefined}
          onCompleted={(response) => {
            const attempt = response.attempt;
            const state = response.userState;
            const completed = state?.status === 'completed';
            const progress = state?.progress ?? {
              done: attempt.score.raw,
              total: attempt.score.max,
              percentage: attempt.score.percentage,
            };
            const historyRecord: ExamAttemptRecord = {
              id: attempt.id ?? `guest-${Date.now()}`,
              examId: runningExam.exam.id,
              examTitle: runningExam.exam.title,
              levelBadge: runningExam.exam.level.toUpperCase(),
              date: new Date(attempt.date ?? attempt.submittedAt).toLocaleDateString('vi-VN'),
              score: attempt.score.raw,
              totalQuestions: attempt.score.max,
              percentage: attempt.score.percentage,
              timeSpentSeconds: attempt.timeSpentSeconds,
              passed: attempt.passed ?? false,
              mode: attempt.mode,
            };
            setHistoryList((previous) => [historyRecord, ...previous]);
            setExams((previous) => previous.map((exam) => exam.id === runningExam.exam.id
              ? {
                  ...exam,
                  status: completed ? 'completed' : 'in-progress',
                  progressPercentage: progress.percentage,
                  scoreAchieved: attempt.score.raw,
                  answeredQuestions: progress.done,
                  totalQuestions: progress.total,
                  lastMode: attempt.mode,
                }
              : exam));
            setCatalogExams((previous) => previous.map((exam) => exam.id === runningExam.exam.id
              ? {
                  ...exam,
                  user: {
                    ...(exam.user ?? { saved: false, status: 'not-started' }),
                    status: completed ? 'completed' : 'in-progress',
                    progress,
                    lastScore: attempt.score,
                    lastMode: attempt.mode,
                  },
                }
              : exam));
            if (response.streak) setStreakCount(response.streak.current);
            setExamResult({
              exam: runningExam.exam,
              content: runningExam.content,
              attempt,
              review: (response.review ?? {}) as Record<string, { correct?: boolean | null; points?: number; correctAnswer?: string; explanation?: { vi?: string; en?: string; de?: string }; evidence?: { stimulusId?: string; quote?: string } }>,
              mode: attempt.mode,
            });
            setExamReviewFilter('all');
            setRunningExam(null);
          }}
          onSaveVocab={handleAddVocab}
          onShowToast={(message) => showToast(message)}
        />
      </>
    );
  }
  if (examResult) {
    const { attempt, content, review } = examResult;
    const minutes = Math.floor(attempt.timeSpentSeconds / 60);
    const seconds = attempt.timeSpentSeconds % 60;
    const formatChoice = (item: ExamItem, value: string | undefined, partOptionPools?: Record<string, { id: string; text: string }[]>) => {
      if (!value) return '';
      if (item.type === 'multiple-choice') {
        const option = item.options.find((o) => o.id === value);
        return option ? `${option.label}. ${option.text}` : value;
      }
      if (item.type === 'true-false') {
        if (value === 'true') return 'Richtig';
        if (value === 'false') return 'Falsch';
        return value;
      }
      if (item.type === 'matching') {
        const pool = partOptionPools?.[item.poolId] ?? [];
        const option = pool.find((o) => o.id === value);
        return option ? option.text : value;
      }
      return value;
    };

    const rows = content.parts.flatMap((part) =>
      part.items.map((item) => {
        const result = attempt.results[item.id];
        const reviewItem = review[item.id];
        const answer = attempt.answers[item.id];
        const response = attempt.responses?.[item.id];
        const answered = item.type === 'writing' || item.type === 'speaking'
          ? typeof response?.text === 'string' && response.text.trim().length > 0
          : typeof answer === 'string' && answer.trim().length > 0;
        const status: 'correct' | 'wrong' | 'skipped' | 'pending' =
          !answered ? 'skipped'
            : result?.correct === true ? 'correct'
              : result?.correct === false ? 'wrong'
                : 'pending';
        const chosen = item.type === 'writing' || item.type === 'speaking'
          ? (response?.text ?? '')
          : formatChoice(item, answer, part.optionPools as Record<string, { id: string; text: string }[]> | undefined);
        const correctAnswerRaw = reviewItem?.correctAnswer ?? result?.correctAnswer;
        const correctAnswer = item.type === 'writing' || item.type === 'speaking'
          ? ''
          : formatChoice(item, correctAnswerRaw, part.optionPools as Record<string, { id: string; text: string }[]> | undefined);
        const explanation = reviewItem?.explanation?.vi ?? '';
        return { part, item, status, chosen, correctAnswer, explanation, points: result?.points ?? 0 };
      })
    );
    const correctCount = rows.filter((r) => r.status === 'correct').length;
    const wrongCount = rows.filter((r) => r.status === 'wrong').length;
    const skippedCount = rows.filter((r) => r.status === 'skipped').length;
    const pendingCount = rows.filter((r) => r.status === 'pending').length;
    const wrongOrSkippedIds = rows.filter((r) => r.status === 'wrong' || r.status === 'skipped').map((r) => r.item.id);
    const filteredRows = rows.filter((r) => {
      if (examReviewFilter === 'all') return true;
      if (examReviewFilter === 'correct') return r.status === 'correct';
      if (examReviewFilter === 'wrong') return r.status === 'wrong';
      return r.status === 'skipped';
    });

    const statusMeta = {
      correct: { label: 'Đúng', className: 'border-[color:var(--color-lavender)]/25 bg-[var(--color-iris)]/15 text-[var(--color-lavender)]' },
      wrong: { label: 'Sai', className: 'border-[color:var(--color-lavender)]/15 bg-[var(--color-indigo-elevated)]/40 text-[var(--color-ash)]' },
      skipped: { label: 'Bỏ qua', className: 'border-[color:var(--color-lavender)]/15 bg-transparent text-[var(--color-ash)]' },
      pending: { label: 'Chờ chấm', className: 'border-[color:var(--color-lavender)]/20 bg-[var(--color-indigo-elevated)]/30 text-[var(--color-ash)]' },
    } as const;

    const jumpToQuestion = (itemId: string) => {
      const el = document.getElementById(`review-item-${itemId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const restartExam = async (onlyItemIds?: string[]) => {
      const exam = exams.find((e) => e.id === examResult.exam.id);
      const mode = examResult.mode;
      if (!exam) {
        showToast('Không thể mở lại bài thi', 'Không tìm thấy bài thi trong danh sách.');
        return;
      }
      try {
        if (onlyItemIds && onlyItemIds.length > 0) {
          // Local retry session: only selected questions, blank, no draft/attempt persistence.
          setExamResult(null);
          setExamReviewFilter('all');
          const selected = new Set(onlyItemIds);
          const filteredContent = {
            ...examResult.content,
            parts: examResult.content.parts
              .map((p) => ({ ...p, items: p.items.filter((it) => selected.has(it.id)) }))
              .filter((p) => p.items.length > 0),
          };
          setRunningExam({
            exam: examResult.exam,
            content: filteredContent,
            draft: { answers: {}, responses: {}, currentItemIndex: 0, secondsRemaining: null },
            glossary: {},
            mode: 'practice',
            disablePersistence: true,
            localRetry: true,
            retryReview: examResult.review,
            retryResults: examResult.attempt.results,
          });
          return;
        }

        const result = await startExam(exam.id, mode, { forceNew: true });
        setExamResult(null);
        setExamReviewFilter('all');
        setRunningExam({
          exam: result.exam,
          content: result.content,
          draft: result.draft,
          glossary: result.glossary,
          mode,
        });
      } catch (error) {
        showToast('Không thể bắt đầu lại bài thi', error instanceof Error ? error.message : undefined);
      }
    };

    return (
      <div className="min-h-screen bg-[var(--color-void)] px-4 py-8 text-[var(--color-lilac-white)]">
        <div className="mx-auto max-w-5xl">
          <div className="reflect-panel rounded-2xl p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-lavender)]">Kết quả bài thi</p>
            <h1 className="mt-2 font-display text-2xl font-black text-[var(--color-lilac-white)] sm:text-3xl">{examResult.exam.title}</h1>
            <p className="mt-1 text-sm text-[var(--color-ash)]">
              {examResult.exam.level.toUpperCase()} · {examResult.exam.provider.toUpperCase()} · {examResult.mode === 'timed' ? 'Có bấm giờ' : 'Luyện tập tự do'}
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-[color:var(--color-lavender)]/20 bg-[var(--color-indigo-elevated)]/50 p-4">
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-ash)]">Điểm</p>
                <p className="mt-1 text-2xl font-black text-[var(--color-lilac-white)]">
                  {attempt.score.raw}<span className="text-sm font-semibold text-[var(--color-ash)]">/{attempt.score.max}</span>
                </p>
              </div>
              <div className="rounded-xl border border-[color:var(--color-lavender)]/20 bg-[var(--color-indigo-elevated)]/50 p-4">
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-ash)]">Tỷ lệ đúng</p>
                <p className="mt-1 text-2xl font-black text-[var(--color-lavender)]">{attempt.score.percentage}%</p>
              </div>
              <div className="rounded-xl border border-[color:var(--color-lavender)]/20 bg-[var(--color-indigo-elevated)]/50 p-4">
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-ash)]">Thời gian</p>
                <p className="mt-1 text-2xl font-black text-[var(--color-lilac-white)]">{minutes}:{String(seconds).padStart(2, '0')}</p>
              </div>
              <div className={`rounded-xl border p-4 ${attempt.passed ? 'border-[color:var(--color-lavender)]/35 bg-[var(--color-iris)]/15' : 'border-[color:var(--color-lavender)]/15 bg-[var(--color-indigo-elevated)]/30'}`}>
                <p className="text-[11px] uppercase tracking-wide text-[var(--color-ash)]">Trạng thái</p>
                <p className="mt-1 text-xl font-black text-[var(--color-lilac-white)]">{attempt.passed ? 'Đạt yêu cầu' : 'Chưa đạt'}</p>
                <p className="mt-1 text-xs text-[var(--color-ash)]">
                  {attempt.passed ? 'Bạn đã đạt mục tiêu cho bài thi này.' : 'Bạn có thể xem lại và luyện tập thêm.'}
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2 text-sm">
              <span className="rounded-full border border-[color:var(--color-lavender)]/25 bg-[var(--color-iris)]/15 px-3 py-1 text-[var(--color-lilac-white)]">Đúng: {correctCount}</span>
              <span className="rounded-full border border-[color:var(--color-lavender)]/20 bg-[var(--color-indigo-elevated)]/40 px-3 py-1 text-[var(--color-ash)]">Sai: {wrongCount}</span>
              <span className="rounded-full border border-[color:var(--color-lavender)]/15 px-3 py-1 text-[var(--color-ash)]">Bỏ qua: {skippedCount}</span>
              {pendingCount > 0 && (
                <span className="rounded-full border border-[color:var(--color-lavender)]/20 bg-[var(--color-indigo-elevated)]/30 px-3 py-1 text-[var(--color-ash)]">Chờ chấm: {pendingCount}</span>
              )}
            </div>

            <div className="mt-8 grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
              <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start">
                <div className="rounded-2xl border border-[color:var(--color-lavender)]/15 bg-[var(--color-indigo-elevated)]/25 p-4">
                  <h2 className="text-sm font-bold text-[var(--color-lilac-white)]">Điều hướng câu hỏi</h2>
                  <p className="mt-1 text-xs text-[var(--color-ash)]">Bấm để nhảy đến câu cần xem.</p>
                  <div className="mt-4 space-y-4">
                    {content.parts.map((part) => {
                      const partRows = rows.filter((r) => r.part.id === part.id);
                      return (
                        <div key={part.id}>
                          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-lavender)]">
                            Teil {part.number}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {partRows.map(({ item, status }) => {
                              const isWrong = status === 'wrong';
                              const isSkipped = status === 'skipped';
                              const isCorrect = status === 'correct';
                              const cls = isCorrect
                                ? 'border-[color:var(--color-lavender)]/35 bg-[var(--color-iris)]/20 text-[var(--color-lilac-white)]'
                                : isWrong
                                  ? 'border-[color:var(--color-lavender)]/20 bg-[var(--color-indigo-elevated)]/70 text-[var(--color-ash)]'
                                  : isSkipped
                                    ? 'border-dashed border-[color:var(--color-lavender)]/25 bg-transparent text-[var(--color-ash)]'
                                    : 'border-[color:var(--color-lavender)]/20 bg-[var(--color-midnight)]/60 text-[var(--color-ash)]';
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => jumpToQuestion(item.id)}
                                  title={statusMeta[status].label}
                                  className={`h-9 min-w-9 rounded-lg border px-2 text-xs font-bold transition-colors hover:border-[color:var(--color-lavender)]/60 ${cls}`}
                                >
                                  {item.number}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-[var(--color-ash)]">
                    <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--color-iris)]"></span>Đúng</span>
                    <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm border border-[color:var(--color-lavender)]/30 bg-[var(--color-indigo-elevated)]"></span>Sai</span>
                    <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[color:var(--color-lavender)]/40"></span>Bỏ qua</span>
                  </div>
                </div>
              </aside>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-[var(--color-lilac-white)]">Xem lại câu hỏi</h2>
                  <div className="flex flex-wrap gap-2">
                    {([
                      ['all', `Tất cả (${rows.length})`],
                      ['wrong', `Sai (${wrongCount})`],
                      ['unanswered', `Chưa trả lời (${skippedCount})`],
                      ['correct', `Đúng (${correctCount})`],
                    ] as const).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setExamReviewFilter(key)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          examReviewFilter === key
                            ? 'border-[color:var(--color-lavender)] bg-[var(--color-iris)]/20 text-[var(--color-lilac-white)]'
                            : 'border-[color:var(--color-lavender)]/20 bg-[var(--color-indigo-elevated)]/30 text-[var(--color-ash)] hover:border-[color:var(--color-lavender)]/45'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {content.parts.map((part) => {
                  const partRows = filteredRows.filter((r) => r.part.id === part.id);
                  if (partRows.length === 0) return null;
                  return (
                    <section key={part.id} className="rounded-2xl border border-[color:var(--color-lavender)]/15 bg-[var(--color-indigo-elevated)]/25 p-4 sm:p-5">
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-lavender)]">Teil {part.number}</p>
                          <h3 className="mt-1 text-base font-semibold text-[var(--color-lilac-white)]">{part.title}</h3>
                        </div>
                        <p className="text-xs text-[var(--color-ash)]">
                          {partRows.filter((r) => r.status === 'correct').length}/{partRows.length} đúng
                        </p>
                      </div>

                      <div className="space-y-3">
                        {partRows.map(({ item, status, chosen, correctAnswer, explanation, points }) => {
                          const meta = statusMeta[status];
                          return (
                            <div key={item.id} id={`review-item-${item.id}`} className="scroll-mt-24 rounded-xl border border-[color:var(--color-lavender)]/15 bg-[var(--color-midnight)]/70 p-4">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ash)]">Câu {item.number}</p>
                                  <p className="mt-1 text-sm font-medium leading-6 text-[var(--color-lilac-white)]">{item.prompt}</p>
                                </div>
                                <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${meta.className}`}>
                                  {meta.label}
                                </span>
                              </div>

                              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                <div className="rounded-lg border border-[color:var(--color-lavender)]/10 bg-[var(--color-indigo-elevated)]/30 p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-ash)]">Bạn chọn</p>
                                  <p className={`mt-1 text-sm ${chosen ? 'text-[var(--color-lilac-white)]' : 'text-[var(--color-ash)]'}`}>
                                    {chosen || (status === 'skipped' ? 'Chưa trả lời' : status === 'pending' ? 'Đã gửi (chờ chấm)' : '—')}
                                  </p>
                                </div>
                                <div className="rounded-lg border border-[color:var(--color-lavender)]/10 bg-[var(--color-indigo-elevated)]/30 p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-ash)]">Đáp án đúng</p>
                                  <p className="mt-1 text-sm text-[var(--color-lilac-white)]">
                                    {correctAnswer || (status === 'pending' ? 'Cần giáo viên/chấm thủ công' : '—')}
                                  </p>
                                </div>
                              </div>

                              {(explanation || status === 'pending') && (
                                <div className="mt-3 rounded-lg border border-[color:var(--color-lavender)]/10 bg-[var(--color-void)]/30 p-3">
                                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-lavender)]">Giải thích</p>
                                  <p className="mt-1 text-sm leading-6 text-[var(--color-ash)]">
                                    {explanation || 'Câu hỏi này cần được chấm thủ công, nên chưa có đáp án tự động.'}
                                  </p>
                                </div>
                              )}

                              <p className="mt-3 text-[11px] text-[var(--color-ash)]">Điểm: {points}/{item.points}</p>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}

                {filteredRows.length === 0 && (
                  <div className="rounded-xl border border-[color:var(--color-lavender)]/15 bg-[var(--color-indigo-elevated)]/20 p-4 text-sm text-[var(--color-ash)]">
                    Không có câu hỏi nào trong bộ lọc này.
                  </div>
                )}
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void restartExam(wrongOrSkippedIds)}
                disabled={wrongOrSkippedIds.length === 0}
                className="inline-flex items-center gap-2 rounded-lg border border-[color:var(--color-lavender)]/35 bg-[var(--color-indigo-elevated)] px-4 py-2.5 text-sm font-bold text-[var(--color-lilac-white)] transition-colors hover:bg-[var(--color-iris)]/15 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Làm lại câu sai/chưa làm ({wrongOrSkippedIds.length})
              </button>
              <button
                type="button"
                onClick={() => void restartExam()}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-iris)] px-4 py-2.5 text-sm font-bold text-[var(--color-lilac-white)] transition-opacity hover:opacity-90"
              >
                Thi lại
              </button>
              <button
                type="button"
                onClick={() => { setExamResult(null); setExamReviewFilter('all'); }}
                className="inline-flex items-center gap-2 rounded-lg border border-[color:var(--color-lavender)]/20 px-4 py-2.5 text-sm font-bold text-[var(--color-ash)] transition-colors hover:text-[var(--color-lilac-white)]"
              >
                Quay lại danh sách
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (runningLesson) {
    return (
      <>
        <Toast toasts={toasts} onDismiss={handleDismissToast} />
        <LessonViewer
          lesson={runningLesson.lesson as CatalogLesson}
          blocks={runningLesson.blocks}
          glossary={runningLesson.glossary}
          onClose={() => {
            setRunningLesson(null);
            void loadCatalog({ silent: true });
          }}
          onSaveVocab={handleAddVocab}
          onShowToast={showToast}
          contentKind={runningLesson.kind}
        />
      </>
    );
  }

  return (
    <div className="min-h-full flex cosmic-canvas text-[#a8a6b7] selection:bg-[#9382ff]/30 selection:text-[#f4f0ff]">
      {/* Toast Notification Layer */}
      <Toast toasts={toasts} onDismiss={handleDismissToast} />

      {/* BEGIN: LeftSidebar (Collapsible) */}
      <LeftSidebar
        isCollapsed={isSidebarCompact}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        activeNav={activeNav}
        onSelectNav={(nav) => setActiveNav(nav)}
        savedCount={savedCount}
        vocabCount={vocabList.length}
      />

      {/* Main Content Wrapper */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ml-[3.5rem] sm:ml-[4.75rem] ${
          isSidebarCompact ? 'lg:ml-[4.75rem]' : 'lg:ml-[14.5rem]'
        }`}
      >
        {/* TopBar */}
        <TopBar
          streakCount={streakCount}
          onOpenStreak={() => setIsOpenStreakFlyout(!isOpenStreakFlyout)}
          onSelectNav={(nav) => setActiveNav(nav as NavSection)}
        />

        {/* Dynamic Main Body Content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* TAB: LESEN (Reading) */}
          {activeNav === 'lesen' && (
            <SkillLibraryPage
              {...lessonsConfig}
              lessons={catalogLessons.filter(
                (lesson) => lesson.skill === 'lesen' && lesson.track === 'practice'
              )}
              tips={catalogTips.filter((tip) => tip.skill === 'lesen')}
              exams={catalogExams.filter((exam) => exam.skill === 'lesen').map(toExamViewModel)}
              catalogLoading={catalogLoading}
              catalogError={catalogError}
              onOpenLesson={(lesson) => void handleOpenLesson(lesson.id)}
              onToggleLessonBookmark={(lessonId) => void handleToggleLessonBookmark(lessonId)}
              onToggleExamBookmark={(examId) => void handleToggleBookmark(examId)}
              onStartExam={(exam) => setSelectedExamForModal(exam)}
              onRetry={() => void loadCatalog()}
            />
          )}

          {/* TAB: HÖREN (Listening) */}
          {activeNav === 'hoeren' && (
            <SkillLibraryPage
              {...hoerenConfig}
              lessons={catalogLessons.filter(
                (lesson) => lesson.skill === 'hoeren' && lesson.track === 'practice'
              )}
              tips={catalogTips.filter((tip) => tip.skill === 'hoeren')}
              exams={catalogExams.filter((exam) => exam.skill === 'hoeren').map(toExamViewModel)}
              catalogLoading={catalogLoading}
              catalogError={catalogError}
              onOpenLesson={(lesson) => void handleOpenLesson(lesson.id)}
              onToggleLessonBookmark={(lessonId) => void handleToggleLessonBookmark(lessonId)}
              onToggleExamBookmark={(examId) => void handleToggleBookmark(examId)}
              onStartExam={(exam) => setSelectedExamForModal(exam)}
              onRetry={() => void loadCatalog()}
            />
          )}

          {/* TAB: SCHREIBEN / SPRECHEN */}
          {(activeNav === 'schreiben' || activeNav === 'sprechen') && (
            <LessonsCatalogView
              title={activeNav === 'schreiben' ? 'Schreiben – Lektionen' : 'Sprechen – Lektionen'}
              loading={catalogLoading}
              error={catalogError}
              lessons={catalogLessons.filter(
                (lesson) => lesson.skill === activeNav && lesson.track === 'practice'
              )}
              onOpenLesson={(lesson) => void handleOpenLesson(lesson.id)}
              onToggleBookmark={(lessonId) => void handleToggleLessonBookmark(lessonId)}
            />
          )}

          {/* TAB: WORTSCHATZ (Vocabulary) */}
          {activeNav === 'wortschatz' && (
            <VocabView
              vocabList={vocabList}
              onToggleVocabBookmark={handleToggleVocabBookmark}
              lessons={catalogLessons.filter((lesson) => lesson.track === 'vocabulary')}
              lessonsLoading={catalogLoading}
              lessonsError={catalogError}
              onOpenLesson={(lesson) => void handleOpenLesson(lesson.id)}
              onToggleLessonBookmark={(lessonId) => void handleToggleLessonBookmark(lessonId)}
            />
          )}

          {/* TAB: GRAMMATIK (Grammar) */}
          {activeNav === 'grammatik' && (
            <LessonsCatalogView
              title="Ngữ pháp tiếng Đức"
              loading={catalogLoading}
              error={catalogError}
              lessons={catalogLessons.filter((lesson) => lesson.track === 'grammar')}
              onOpenLesson={(lesson) => void handleOpenLesson(lesson.id)}
              onToggleBookmark={(lessonId) => void handleToggleLessonBookmark(lessonId)}
            />
          )}

          {/* TAB: TIPPS & TRICKS (Exam Tips) */}
          {activeNav === 'tipps' && (
            <StrategyTipsView
              title="Mẹo làm bài thi"
              subtitle="Tổng hợp chiến thuật và mẹo ghi điểm cho từng kỹ năng."
              showSkill
              tips={catalogTips}
              loading={catalogLoading}
              error={catalogError}
              onOpenTip={(tip) => void handleOpenLesson(tip.id)}
              onRetry={() => void loadCatalog()}
            />
          )}

          {/* TAB: GESPEICHERT (Saved Tests) */}
          {activeNav === 'gespeichert' && (
            <SavedExamsView
              exams={exams}
              lessons={catalogLessons}
              onToggleBookmark={handleToggleBookmark}
              onToggleLessonBookmark={handleToggleLessonBookmark}
              onOpenExamModal={(t) => setSelectedExamForModal(t)}
              onOpenLesson={(lesson) => void handleOpenLesson(lesson.id)}
              onGoToAllExams={() => setActiveNav('lesen')}
            />
          )}

          {/* TAB: HISTORIE (Test History) */}
          {activeNav === 'historie' && (
            <HistoryView
              historyList={historyList}
              onRetryExam={(examId) => {
                const target = exams.find((t) => t.id === examId);
                if (target) setSelectedExamForModal(target);
              }}
            />
          )}

          {/* TAB: MEIN PROFIL (Profile) */}
          {activeNav === 'profil' && (
            <ProfileView
              streakCount={streakCount}
              totalCompletedExams={completedCount}
              hasAccountData={hasAccountData}
              user={authUser}
              authReady={authReady}
              firebaseConfigured={firebaseConfigured}
              authError={authError}
              onSignIn={signInWithEmail}
              onCreateAccount={createAccount}
              onSignInWithGoogle={signInWithGoogle}
              onSignOut={signOut}
            />
          )}
        </main>
      </div>

      {/* Confirmation Modal */}
      <ExamModal
        exam={selectedExamForModal}
        onClose={() => setSelectedExamForModal(null)}
        onStartExam={handleStartExam}
      />

      {pendingModeConflict && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-void)]/70 p-4 backdrop-blur-sm"
          role="presentation"
          onClick={() => setPendingModeConflict(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mode-conflict-title"
            className="reflect-panel w-full max-w-md rounded-2xl p-6 text-[var(--color-lilac-white)] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="mode-conflict-title" className="text-2xl font-bold leading-tight text-[var(--color-lilac-white)]">
              Đổi chế độ làm bài?
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-[var(--color-ash)]">
              Bài thi <span className="font-semibold text-[var(--color-lilac-white)]">{pendingModeConflict.exam.title}</span> đang có tiến trình ở chế độ khác.
              Bắt đầu lại với chế độ{' '}
              <span className="font-semibold text-[var(--color-lilac-white)]">
                {pendingModeConflict.mode === 'timed' ? 'Có bấm giờ' : 'Luyện tập tự do'}
              </span>{' '}
              sẽ xóa tiến trình cũ.
            </p>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingModeConflict(null)}
                className="rounded-xl border border-[color:var(--color-lavender)]/30 bg-[var(--color-indigo-elevated)] px-4 py-2.5 text-sm font-semibold text-[var(--color-lilac-white)] transition-colors hover:bg-[var(--color-indigo-elevated)]/80"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void confirmModeConflictRestart()}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-iris)] px-4 py-2.5 text-sm font-semibold text-[var(--color-lilac-white)] shadow-[0_0_16px_color-mix(in_srgb,var(--color-iris)_35%,transparent)] transition-opacity hover:opacity-90"
              >
                Bắt đầu lại
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Mascot Helper (Hamster) & Streak Flyout */}
      <MascotAndStreak
        streakCount={streakCount}
        dailyGoalCount={dailyGoalCount}
        remainingToday={remainingToday}
        isOpenFlyout={isOpenStreakFlyout}
        onToggleFlyout={() => setIsOpenStreakFlyout(!isOpenStreakFlyout)}
      />
    </div>
  );
}
