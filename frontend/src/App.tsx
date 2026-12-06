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
import type { LessonDoc, ExamFrontendView, TipDoc, UserContentStateView } from '@tiengduc/api-contracts';
import {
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
} from './lib/api';
import { useAuth } from './auth/AuthProvider';
import { toExamViewModel } from './lib/adapters';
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
  const [runningExam, setRunningExam] = useState<{
    exam: ExamFrontendView;
    content: Awaited<ReturnType<typeof startExam>>['content'];
    draft: Record<string, unknown> | null;
    glossary: Awaited<ReturnType<typeof startExam>>['glossary'];
    mode: 'timed' | 'practice';
  } | null>(null);
  const [runningLesson, setRunningLesson] = useState<{
    kind: 'lesson' | 'tip';
    lesson: CatalogLesson | CatalogTip;
    blocks: Awaited<ReturnType<typeof getLessonContent>>['blocks'];
    glossary: Awaited<ReturnType<typeof getLessonContent>>['glossary'];
  } | null>(null);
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

  const loadCatalog = useCallback(async () => {
    if (!authReady) return;
    setCatalogLoading(true);
    setCatalogExams([]);
    setCatalogLessons([]);
    setCatalogTips([]);
    setExams([]);
    try {
      const [examItems, lessonItems, tipItems] = await Promise.all([
        listExams({ skill: 'all' }),
        listLessons({ skill: 'all' }),
        listTipps({ skill: 'all' }),
      ]);
      const guestBookmarks = readGuestBookmarks();
      const examsWithGuestBookmarks = examItems.map((exam) => ({
        ...exam,
        user: exam.user ?? (guestBookmarks.includes(exam.id)
          ? { status: 'not-started' as const, saved: true }
          : null),
      }));
      const lessonsWithGuestBookmarks = lessonItems.map((lesson) => ({
        ...lesson,
        user: lesson.user ?? (guestBookmarks.includes(lesson.id)
          ? { status: 'not-started' as const, saved: true }
          : null),
      }));
      const tipsWithGuestBookmarks = tipItems.map((tip) => ({
        ...tip,
        user: tip.user ?? (guestBookmarks.includes(tip.id)
          ? { status: 'not-started' as const, saved: true }
          : null),
      }));
      setCatalogExams(examsWithGuestBookmarks);
      setCatalogLessons(lessonsWithGuestBookmarks);
      setCatalogTips(tipsWithGuestBookmarks);
      setExams(examsWithGuestBookmarks.map(toExamViewModel));
      setCatalogError(null);
    } catch (error) {
      setCatalogError(error instanceof Error ? error.message : 'Không tải được thư viện nội dung.');
    } finally {
      setCatalogLoading(false);
    }
  }, [authReady, authUser?.uid]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    let active = true;
    setVocabList(readGuestVocab());
    setHistoryList([]);
    setStreakCount(0);
    setDailyGoalCount(null);
    setRemainingToday(null);
    setHasAccountData(false);
    if (!authReady || !authUser) {
      return () => { active = false; };
    }

    const loadAccountData = async () => {
      try {
        if (!await getApiToken()) return;
        await initializeMyProfile();
        const [notebook, stats, attempts] = await Promise.all([
          listVocabularyNotebook(),
          getStats(),
          listAttempts(),
        ]);
        if (!active) return;
        setVocabList(notebook.items.map(({ entry }) => ({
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
        setStreakCount(stats.streak.current);
        setDailyGoalCount(stats.dailyGoal.count);
        setRemainingToday(stats.remainingToday);
        setHistoryList(attempts.map((attempt) => ({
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
        setHasAccountData(true);
      } catch (error) {
        console.error('Unable to load account content state', error);
        if (active) showToast('Không tải được dữ liệu tài khoản', error instanceof Error ? error.message : undefined);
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
      showToast('Không thể bắt đầu bài thi', error instanceof Error ? error.message : undefined);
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
          onExit={() => setRunningExam(null)}
          onCompleted={(response) => {
            const attempt = response.attempt;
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
                  status: 'completed',
                  progressPercentage: 100,
                  scoreAchieved: attempt.score.raw,
                  answeredQuestions: attempt.score.max,
                }
              : exam));
            setCatalogExams((previous) => previous.map((exam) => exam.id === runningExam.exam.id
              ? {
                  ...exam,
                  user: {
                    ...(exam.user ?? { saved: false, status: 'not-started' }),
                    status: 'completed',
                    progress: { done: exam.itemCount, total: exam.itemCount, percentage: 100 },
                    lastScore: attempt.score,
                  },
                }
              : exam));
            if (response.streak) setStreakCount(response.streak.current);
            showToast(
              `Hoàn thành bài thi: ${attempt.score.raw}/${attempt.score.max} điểm (${attempt.score.percentage}%)`,
              attempt.passed ? 'Bạn đã đạt mục tiêu.' : 'Hãy xem lại các câu trả lời nhé.'
            );
            setRunningExam(null);
          }}
          onSaveVocab={handleAddVocab}
          onShowToast={(message) => showToast(message)}
        />
      </>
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
          onClose={() => setRunningLesson(null)}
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
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
        activeNav={activeNav}
        onSelectNav={(nav) => setActiveNav(nav)}
        savedCount={savedCount}
        vocabCount={vocabList.length}
      />

      {/* Main Content Wrapper */}
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ease-in-out ${
          isSidebarCollapsed ? 'ml-[4.75rem]' : 'ml-[16.5rem]'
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
              skill={activeNav}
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
            />
          )}

          {/* TAB: GRAMMATIK (Grammar) */}
          {activeNav === 'grammatik' && (
            <LessonsCatalogView
              skill="lesen"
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
