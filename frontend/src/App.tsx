/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Search,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';
import {
  NavSection,
  ExamLevel,
  ExamProvider,
  ExamStatus,
  ExamDurationFilter,
  ExamViewModel,
  VocabItem,
  ExamAttemptRecord,
} from './types';
import type { LessonDoc, ExamFrontendView, UserContentStateView } from '@tiengduc/api-contracts';
import {
  getApiToken,
  initializeMyProfile,
  getLessonContent,
  getStats,
  listAttempts,
  listLessons,
  listExams,
  listVocabularyNotebook,
  removeVocabulary,
  setBookmark,
  startExam,
} from './lib/api';
import { useAuth } from './auth/AuthProvider';
import { toExamViewModel, toHearingLesson } from './lib/adapters';
import { LeftSidebar } from './components/LeftSidebar';
import { TopBar } from './components/TopBar';
import { ExamCard } from './components/ExamCard';
import { ExamModal } from './components/ExamModal';
import { VocabView } from './components/VocabView';
import { SavedExamsView } from './components/SavedExamsView';
import { HistoryView } from './components/HistoryView';
import { ProfileView } from './components/ProfileView';
import { SkillOverviewView } from './components/SkillOverviewView';
import { MascotAndStreak } from './components/MascotAndStreak';
import { Toast, ToastMessage } from './components/Toast';
import { ExamRunner } from './components/ExamRunner';
import { LessonViewer } from './components/LessonViewer';
import { LessonsCatalogView } from './components/LessonsCatalogView';

type CatalogExam = ExamFrontendView & { user: UserContentStateView | null };
type CatalogLesson = LessonDoc & { user: UserContentStateView | null };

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
  const [exams, setExams] = useState<ExamViewModel[]>([]);
  const [vocabList, setVocabList] = useState<VocabItem[]>([]);
  const [historyList, setHistoryList] = useState<ExamAttemptRecord[]>([]);
  const [streakCount, setStreakCount] = useState<number>(0);
  const [dailyGoalCount, setDailyGoalCount] = useState<number | null>(null);
  const [remainingToday, setRemainingToday] = useState<number | null>(null);
  const [hasAccountData, setHasAccountData] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Filters State for Lesen & Hören
  const [selectedLevel, setSelectedLevel] = useState<ExamLevel>('all');
  const [selectedTheme, setSelectedTheme] = useState<ExamProvider | 'all'>('all');
  const [selectedDuration, setSelectedDuration] = useState<ExamDurationFilter>('all');
  const [selectedStatus, setSelectedStatus] = useState<ExamStatus>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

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
    lesson: CatalogLesson;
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

  useEffect(() => {
    let active = true;
    if (!authReady) return () => { active = false; };
    setCatalogLoading(true);
    setCatalogExams([]);
    setCatalogLessons([]);
    setExams([]);
    const loadCatalog = async () => {
      try {
        const [examItems, lessonItems] = await Promise.all([
          listExams({ skill: 'all' }),
          listLessons({ skill: 'all' }),
        ]);
        if (!active) return;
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
        setCatalogExams(examsWithGuestBookmarks);
        setCatalogLessons(lessonsWithGuestBookmarks);
        setExams(examsWithGuestBookmarks.map(toExamViewModel));
        setCatalogError(null);
      } catch (error) {
        if (active) {
          setCatalogError(error instanceof Error ? error.message : 'Không tải được thư viện nội dung.');
        }
      } finally {
        if (active) setCatalogLoading(false);
      }
    };
    void loadCatalog();
    return () => { active = false; };
  }, [authReady, authUser?.uid]);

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
      const lesson = catalogLessons.find((item) => item.id === lessonId);
      if (!lesson) throw new Error('Không tìm thấy bài học.');
      const content = await getLessonContent(lessonId);
      const guestProgress = !lesson.user && localStorage.getItem(`tiengduc.lessonProgress.${lessonId}`);
      const user = lesson.user ?? (guestProgress ? JSON.parse(guestProgress) as UserContentStateView : null);
      setRunningLesson({
        lesson: { ...lesson, user },
        blocks: content.blocks,
        glossary: content.glossary,
      });
    } catch (error) {
      showToast('Không thể mở bài học', error instanceof Error ? error.message : undefined);
    }
  };

  // Filter Logic for Lesen & Hören
  const filteredExams = exams.filter((exam) => {
    // Skill match
    // Level match
    const matchesSkill = exam.skill === 'lesen';
    const matchesLevel =
      selectedLevel === 'all' || exam.level.toLowerCase() === selectedLevel.toLowerCase();

    // Theme match
    const matchesTheme =
      selectedTheme === 'all' || (exam.theme ?? exam.provider) === selectedTheme;

    // Status match
    const matchesStatus =
      selectedStatus === 'all' || exam.status === selectedStatus;

    // Duration match
    let matchesDuration = true;
    if (selectedDuration === 'under30') {
      matchesDuration = exam.durationMinutes <= 30;
    } else if (selectedDuration === '60-65') {
      matchesDuration = exam.durationMinutes >= 60 && exam.durationMinutes <= 65;
    } else if (selectedDuration === '90') {
      matchesDuration = exam.durationMinutes >= 90;
    }

    // Search query
    const matchesSearch =
      searchQuery === '' ||
      exam.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      exam.description.toLowerCase().includes(searchQuery.toLowerCase());

    return (
      matchesLevel &&
      matchesSkill &&
      matchesTheme &&
      matchesStatus &&
      matchesDuration &&
      matchesSearch
    );
  });

  const resetFilters = () => {
    setSelectedLevel('all');
    setSelectedTheme('all');
    setSelectedDuration('all');
    setSelectedStatus('all');
    setSearchQuery('');
  };

  const savedCount = exams.filter((t) => t.saved).length +
    catalogLessons.filter((lesson) => lesson.user?.saved).length;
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
          lesson={runningLesson.lesson}
          blocks={runningLesson.blocks}
          glossary={runningLesson.glossary}
          onClose={() => setRunningLesson(null)}
          onSaveVocab={handleAddVocab}
          onShowToast={showToast}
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
          {/* TAB 1: LESEN (Reading) - Exact Replica of Attached Mockup */}
          {activeNav === 'lesen' && (
            <>
              {/* HeaderSection */}
              <div className="mb-8">
                <div className="text-center max-w-3xl mx-auto">
                  <h1 className="text-3xl sm:text-5xl font-black tracking-tight cosmic-text-gradient font-display drop-shadow">
                    Lesen
                  </h1>
                  <p className="text-xs sm:text-sm text-[#a8a6b7] mt-3 max-w-2xl leading-relaxed">
                    Bộ sưu tập đề thi thử kỹ năng Đọc (Lesen) định dạng chuẩn Goethe và
                    telc có đáp án và giải thích chi tiết
                  </p>
                </div>
              </div>

              {/* SearchAndFilters Panel */}
              <section className="reflect-panel rounded-2xl p-4 sm:p-5 mb-8 space-y-4">
                <div className="w-full flex flex-col gap-3.5">
                  {/* Row 1: Search & Status dropdown */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 w-full">
                    {/* Search bar */}
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#918ea0]" />
                      <input
                        type="text"
                        placeholder="Tìm kiếm đề thi theo tên bài, chủ đề..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 text-xs sm:text-sm bg-[#10093a] border border-[#9382ff]/20 rounded-xl text-[#f4f0ff] placeholder-[#918ea0] focus:outline-none focus:ring-1 focus:ring-[#9382ff] focus:border-[#9382ff] transition-all"
                      />
                    </div>

                    {/* Status Dropdown */}
                    <div className="relative w-full sm:w-64">
                      <select
                        value={selectedStatus}
                        onChange={(e) =>
                          setSelectedStatus(e.target.value as ExamStatus)
                        }
                        className="w-full pl-3.5 pr-8 py-2 text-xs sm:text-sm bg-[#10093a] border border-[#9382ff]/20 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#9382ff] focus:border-[#9382ff] transition-all font-semibold text-[#f4f0ff] cursor-pointer appearance-none"
                      >
                        <option className="bg-[#060317] text-[#f4f0ff]" value="all">
                          Tất cả trạng thái
                        </option>
                        <option className="bg-[#060317] text-[#f4f0ff]" value="in-progress">
                          Đang làm
                        </option>
                        <option className="bg-[#060317] text-[#f4f0ff]" value="completed">
                          Hoàn thành
                        </option>
                        <option className="bg-[#060317] text-[#f4f0ff]" value="not-started">
                          Chưa làm
                        </option>
                      </select>
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[#9382ff]">
                        <ChevronDown className="w-4 h-4" />
                      </div>
                    </div>
                  </div>

                  {/* Row 2: CẤP ĐỘ Chips */}
                  <div className="border-t border-[#9382ff]/10 pt-3.5">
                    <div className="flex min-h-7 flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase text-[#918ea0]">
                      <span className="w-[72px] shrink-0 font-bold">CẤP ĐỘ:</span>
                      {['all', 'a1', 'a2', 'b1', 'b2', 'c1'].map((level) => (
                        <button
                          key={level}
                          onClick={() => setSelectedLevel(level as ExamLevel)}
                          className={`inline-flex h-7 items-center justify-center whitespace-nowrap rounded-full px-3 text-[10px] font-mono cursor-pointer transition-all ${
                            selectedLevel === level
                              ? 'bg-[#9382ff] text-[#030014] font-bold shadow-xs'
                              : 'bg-[#10093a] border border-[#9382ff]/15 text-[#a8a6b7] hover:text-[#f4f0ff]'
                          }`}
                          type="button"
                        >
                          {level === 'all' ? 'Tất cả' : level.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Row 3: CHỦ ĐỀ / ĐƠN VỊ THI Chips */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#9382ff]/10 pt-3 w-full">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      <span className="w-[72px] shrink-0 text-[10px] font-mono font-bold text-[#918ea0] uppercase whitespace-nowrap">
                        CHỦ ĐỀ:
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {['all', 'goethe', 'telc', 'oesd', 'testdaf'].map((p) => {
                          const isSelected = selectedTheme === p;
                          const label =
                            p === 'all'
                              ? 'Tất cả'
                              : p === 'goethe'
                              ? 'Goethe'
                              : p === 'telc'
                              ? 'telc'
                              : p === 'oesd'
                              ? 'ÖSD'
                              : 'TestDaF';

                          return (
                            <button
                              key={p}
                              onClick={() => setSelectedTheme(p as ExamProvider | 'all')}
                              className={`inline-flex h-7 items-center justify-center rounded-full px-3 text-[10px] font-mono font-semibold whitespace-nowrap transition-all active:scale-95 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#9382ff] text-[#030014] shadow-[0_0_12px_rgba(147,130,255,0.4)]'
                                  : 'bg-[#10093a] text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#180e55] border border-[#9382ff]/15'
                              }`}
                              type="button"
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                  </div>

                  {/* Row 4: THỜI GIAN Chips */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#9382ff]/10 pt-3 w-full">
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      <span className="w-[72px] shrink-0 text-[10px] font-mono font-bold text-[#918ea0] uppercase whitespace-nowrap">
                        THỜI GIAN:
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {[
                          { key: 'all', label: 'Tất cả' },
                          { key: 'under30', label: '≤ 30 phút' },
                          { key: '60-65', label: '60–65 phút' },
                          { key: '90', label: '90 phút' },
                        ].map((t) => {
                          const isSelected = selectedDuration === t.key;
                          return (
                            <button
                              key={t.key}
                              onClick={() =>
                                setSelectedDuration(t.key as ExamDurationFilter)
                              }
                              className={`inline-flex h-7 items-center justify-center rounded-full px-3 text-[10px] font-mono font-semibold whitespace-nowrap transition-all active:scale-95 cursor-pointer ${
                                isSelected
                                  ? 'bg-[#9382ff] text-[#030014] shadow-[0_0_12px_rgba(147,130,255,0.4)]'
                                  : 'bg-[#10093a] text-[#a8a6b7] hover:text-[#f4f0ff] hover:bg-[#180e55] border border-[#9382ff]/15'
                              }`}
                              type="button"
                            >
                              {t.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* ExamCardsGrid */}
              {catalogLoading ? (
                <div className="reflect-panel rounded-2xl p-10 text-center text-sm">Đang tải thư viện đề thi…</div>
              ) : catalogError ? (
                <div className="reflect-panel rounded-2xl p-10 text-center">
                  <h3 className="font-bold text-[#f4f0ff]">Không tải được thư viện đề thi</h3>
                  <p className="mt-2 text-sm text-[#a8a6b7]">{catalogError}</p>
                </div>
              ) : filteredExams.length > 0 ? (
                <div className="gap-6 flex-col flex" id="examCardsGrid">
                  {filteredExams.map((exam) => (
                    <ExamCard
                      key={exam.id}
                      exam={exam}
                      onToggleBookmark={handleToggleBookmark}
                      onOpenExamModal={(t) => setSelectedExamForModal(t)}
                    />
                  ))}
                </div>
              ) : (
                /* Empty state when filters return 0 results */
                <div className="reflect-panel rounded-2xl p-10 text-center max-w-xl mx-auto my-6">
                  <Search className="w-10 h-10 text-[#918ea0] mx-auto mb-3 opacity-60" />
                  <h3 className="text-base font-bold text-[#f4f0ff] font-display">
                    Không tìm thấy đề thi phù hợp
                  </h3>
                  <p className="text-xs text-[#a8a6b7] mt-1 mb-4">
                    Thử đổi cấp độ, đơn vị tổ chức thi hoặc xóa bộ lọc để xem các đề
                    thi khác.
                  </p>
                  <button
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[5px] bg-[#5046e4] hover:bg-[#5f55ed] text-white text-xs font-bold transition-all shadow-[0_0_12px_rgba(80,70,228,0.4)] cursor-pointer"
                    type="button"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Đặt lại tất cả bộ lọc</span>
                  </button>
                </div>
              )}
            </>
          )}

          {/* TAB: HÖREN / SCHREIBEN / SPRECHEN */}
          {(activeNav === 'hoeren' ||
            activeNav === 'schreiben' ||
            activeNav === 'sprechen') && (
            activeNav === 'hoeren' ? (
              <SkillOverviewView
                hoerenExams={catalogExams.filter((exam) => exam.skill === 'hoeren').map(toExamViewModel)}
                hearingLessons={catalogLessons
                  .filter((lesson) => lesson.skill === 'hoeren')
                  .map(toHearingLesson)}
                strategyLessons={catalogLessons.filter(
                  (lesson) => lesson.skill === 'hoeren' && lesson.track === 'strategy'
                )}
                onOpenLesson={handleOpenLesson}
                onToggleLessonBookmark={(lessonId) => void handleToggleLessonBookmark(lessonId)}
                onStartExam={(exam) => setSelectedExamForModal(exam)}
                catalogLoading={catalogLoading}
                catalogError={catalogError}
              />
            ) : (
              <LessonsCatalogView
                skill={activeNav}
                loading={catalogLoading}
                error={catalogError}
                lessons={catalogLessons.filter((lesson) => lesson.skill === activeNav)}
                onOpenLesson={(lesson) => void handleOpenLesson(lesson.id)}
                onToggleBookmark={(lessonId) => void handleToggleLessonBookmark(lessonId)}
              />
            )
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
            <LessonsCatalogView
              skill="lesen"
              title="Chiến thuật & mẹo làm bài"
              loading={catalogLoading}
              error={catalogError}
              lessons={catalogLessons.filter((lesson) => lesson.track === 'strategy')}
              onOpenLesson={(lesson) => void handleOpenLesson(lesson.id)}
              onToggleBookmark={(lessonId) => void handleToggleLessonBookmark(lessonId)}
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
