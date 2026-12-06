import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileText,
  RotateCcw,
  Search,
} from 'lucide-react';
import type { LessonDoc, TipDoc, UserContentStateView } from '@tiengduc/api-contracts';
import type {
  ExamDurationFilter,
  ExamLevel,
  ExamProvider,
  ExamStatus,
  FilterRowConfig,
  SkillPageConfig,
  SkillPageTab,
} from './SkillPageConfig';
import type { ExamViewModel } from '../types';
import { LessonsCatalogView } from './LessonsCatalogView';
import { StrategyTipsView } from './StrategyTipsView';
import { ExamCard } from './ExamCard';

type CatalogLesson = LessonDoc & { user: UserContentStateView | null };
type CatalogTip = TipDoc & { user: UserContentStateView | null };

export interface SkillLibraryPageProps extends SkillPageConfig {
  lessons: CatalogLesson[];
  tips?: CatalogTip[];
  exams: ExamViewModel[];
  catalogLoading: boolean;
  catalogError: string | null;
  onOpenLesson: (lesson: CatalogLesson) => void;
  onToggleLessonBookmark: (lessonId: string) => void;
  onToggleExamBookmark: (examId: string) => void;
  onStartExam: (exam: ExamViewModel) => void;
  onRetry: () => void;
}

const VALID_TABS: SkillPageTab[] = ['lessons', 'exams', 'strategy'];

function readTabFromUrl(): SkillPageTab {
  try {
    const tab = new URLSearchParams(window.location.search).get('tab');
    return VALID_TABS.includes(tab as SkillPageTab) ? (tab as SkillPageTab) : 'lessons';
  } catch {
    return 'lessons';
  }
}

/**
 * SkillLibraryPage - Shared, config-driven skill library page.
 *
 * Layout:
 * 1. Hero: title + subtitle
 * 2. Sub-tab navigation (lessons | exams | strategy) with URL persistence (?tab=...)
 * 3. Promo banner on the lessons tab (switches to exams tab)
 * 4. Active tab's filter card + result list
 * 5. Friendly loading / error / empty states per tab
 */
export const SkillLibraryPage: React.FC<SkillLibraryPageProps> = ({
  skill,
  title,
  subtitle,
  tabs,
  lessons,
  tips = [],
  exams,
  catalogLoading,
  catalogError,
  onOpenLesson,
  onToggleLessonBookmark,
  onToggleExamBookmark,
  onStartExam,
  onRetry,
}) => {
  const [activeTab, setActiveTab] = useState<SkillPageTab>(readTabFromUrl);

  // Keep the tab in sync with browser back/forward navigation.
  useEffect(() => {
    const handlePopState = () => setActiveTab(readTabFromUrl());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const selectTab = useCallback((tab: SkillPageTab) => {
    setActiveTab(tab);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', tab);
      window.history.pushState({ tab }, '', url.toString());
    } catch {
      // Ignore URL updates in non-browser environments.
    }
  }, []);

  // Shared filter state across tabs.
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<ExamLevel>('all');
  const [selectedProvider, setSelectedProvider] = useState<ExamProvider | 'all'>('all');
  const [selectedDuration, setSelectedDuration] = useState<ExamDurationFilter>('all');
  const [selectedStatus, setSelectedStatus] = useState<ExamStatus>('all');
  const [selectedTrack, setSelectedTrack] = useState<string>('all');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');

  const activeTabConfig = tabs.find((tab) => tab.key === activeTab) ?? tabs[0];

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedLevel('all');
    setSelectedProvider('all');
    setSelectedDuration('all');
    setSelectedStatus('all');
    setSelectedTrack('all');
    setSelectedTopic('all');
  };

  // Reset tab-specific filters when switching tabs, so a filter from one
  // list does not silently hide results in another.
  useEffect(() => {
    resetFilters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  /**
   * Lessons are practice content only. Strategy entries are tips and live in
   * the "Chiến thuật ghi điểm" tab and the "Mẹo làm bài thi" page.
   */
  const practiceLessons = useMemo(
    () => lessons.filter((lesson) => lesson.track === 'practice'),
    [lessons]
  );

  const filteredLessons = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return practiceLessons.filter((lesson) => {
      const searchMatch =
        !query ||
        lesson.title.toLowerCase().includes(query) ||
        lesson.description.vi.toLowerCase().includes(query);
      const levelMatch =
        selectedLevel === 'all' || lesson.level.toLowerCase() === selectedLevel;
      const statusMatch =
        selectedStatus === 'all' ||
        (lesson.user?.status ?? 'not-started') === selectedStatus;
      const trackMatch = selectedTrack === 'all' || lesson.track === selectedTrack;
      const topicMatch = selectedTopic === 'all' || lesson.theme === selectedTopic;
      return searchMatch && levelMatch && statusMatch && trackMatch && topicMatch;
    });
  }, [practiceLessons, searchQuery, selectedLevel, selectedStatus, selectedTrack, selectedTopic]);

  const filteredExams = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return exams.filter((exam) => {
      const searchMatch =
        !query ||
        exam.title.toLowerCase().includes(query) ||
        exam.description.toLowerCase().includes(query);
      const levelMatch = selectedLevel === 'all' || exam.level === selectedLevel;
      const providerMatch =
        selectedProvider === 'all' ||
        (exam.theme ?? exam.provider ?? 'goethe') === selectedProvider;
      const durationMatch =
        selectedDuration === 'all' ||
        (selectedDuration === 'under30' && exam.durationMinutes <= 30) ||
        (selectedDuration === '60-65' &&
          exam.durationMinutes >= 60 &&
          exam.durationMinutes <= 65) ||
        (selectedDuration === '90' && exam.durationMinutes >= 90);
      const statusMatch = selectedStatus === 'all' || exam.status === selectedStatus;
      return (
        searchMatch && levelMatch && providerMatch && durationMatch && statusMatch
      );
    });
  }, [
    exams,
    searchQuery,
    selectedLevel,
    selectedProvider,
    selectedDuration,
    selectedStatus,
  ]);

  const strategyTips = tips;

  const lessonTracks = useMemo(
    () =>
      Array.from(
        new Set(
          practiceLessons
            .map((lesson) => lesson.track)
            .filter((track): track is NonNullable<typeof track> => Boolean(track))
        )
      ),
    [practiceLessons]
  );

  const lessonTopics = useMemo(
    () =>
      Array.from(
        new Set(
          practiceLessons
            .map((lesson) => lesson.theme)
            .filter((topic): topic is string => Boolean(topic))
        )
      ),
    [practiceLessons]
  );

  const renderHero = () => (
    <div className="text-center max-w-3xl mx-auto pb-6">
      <h1 className="text-3xl sm:text-5xl font-black tracking-tight cosmic-text-gradient font-display drop-shadow">
        {title}
      </h1>
      {subtitle && (
        <p className="text-xs sm:text-sm text-[#a8a6b7] mt-3 leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
  );

  const renderSubtabs = () => (
    <div className="flex items-center justify-center">
      <div className="no-scrollbar w-full max-w-[720px] overflow-x-auto rounded-2xl bg-[#10093a] p-1 border border-[#9382ff]/20 text-xs shadow-md">
        <div className="grid min-w-[560px] grid-cols-3 sm:min-w-0">
          {tabs.map((tabConfig) => (
            <button
              key={tabConfig.key}
              type="button"
              onClick={() => selectTab(tabConfig.key)}
              className={`flex h-10 w-full items-center justify-center rounded-xl px-1 text-center font-bold transition-all cursor-pointer sm:px-2 ${
                activeTab === tabConfig.key
                  ? 'bg-gradient-to-r from-[#5046e4] to-[#9382ff] text-white shadow-[0_0_15px_rgba(147,130,255,0.3)]'
                  : 'text-[#918ea0] hover:text-[#f4f0ff]'
              }`}
            >
              <span className="truncate">
                {tabConfig.label}{' '}
                {tabConfig.getCount(practiceLessons.length, exams.length, strategyTips.length)}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const renderFilterRow = (row: FilterRowConfig) => {
    if (row.type === 'search') {
      return (
        <div key={row.key} className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#918ea0]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={row.placeholder}
            className="w-full pl-8 pr-3 py-2 text-xs bg-[#10093a] border border-[#9382ff]/20 rounded-xl text-[#f4f0ff] placeholder-[#918ea0] focus:outline-none focus:ring-1 focus:ring-[#9382ff]"
          />
        </div>
      );
    }

    if (row.type === 'select') {
      return (
        <div key={row.key} className="relative w-full sm:w-64">
          <select
            value={selectedStatus}
            onChange={(event) => setSelectedStatus(event.target.value as ExamStatus)}
            className="w-full pl-3.5 pr-8 py-2 text-xs bg-[#10093a] border border-[#9382ff]/20 rounded-xl focus:outline-none focus:ring-1 focus:ring-[#9382ff] font-semibold text-[#f4f0ff] cursor-pointer appearance-none"
          >
            {row.options?.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[#9382ff]">
            <ChevronDown className="w-4 h-4" />
          </div>
        </div>
      );
    }

    const options = row.options?.length
      ? row.options
      : row.key === 'track'
        ? [
            { value: 'all', label: `Tất cả (${lessons.length})` },
            ...lessonTracks.map((track) => ({
              value: track,
              label: `${track} (${lessons.filter((lesson) => lesson.track === track).length})`,
            })),
          ]
        : row.key === 'topic'
          ? [
              { value: 'all', label: `Tất cả chủ đề (${lessons.length})` },
              ...lessonTopics.map((topic) => ({
                value: topic,
                label: `${topic} (${lessons.filter((lesson) => lesson.theme === topic).length})`,
              })),
            ]
          : [];

    const selectedValue =
      row.key === 'level'
        ? selectedLevel
        : row.key === 'provider'
          ? selectedProvider
          : row.key === 'duration'
            ? selectedDuration
            : row.key === 'track'
              ? selectedTrack
              : row.key === 'topic'
                ? selectedTopic
                : 'all';

    const setValue = (value: string) => {
      if (row.key === 'level') setSelectedLevel(value as ExamLevel);
      else if (row.key === 'provider') setSelectedProvider(value as ExamProvider | 'all');
      else if (row.key === 'duration') setSelectedDuration(value as ExamDurationFilter);
      else if (row.key === 'track') setSelectedTrack(value);
      else if (row.key === 'topic') setSelectedTopic(value);
    };

    return (
      <div
        key={row.key}
        className="flex min-h-7 flex-wrap items-center gap-1.5 text-[10px] font-mono uppercase text-[#918ea0]"
      >
        {row.label && <span className="w-[72px] shrink-0 font-bold">{row.label}</span>}
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setValue(option.value)}
            className={`inline-flex h-7 items-center justify-center whitespace-nowrap rounded-full px-3 text-[10px] font-mono cursor-pointer transition-all ${
              selectedValue === option.value
                ? 'bg-[#9382ff] text-[#030014] font-bold shadow-xs'
                : 'bg-[#10093a] border border-[#9382ff]/15 text-[#a8a6b7] hover:text-[#f4f0ff]'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    );
  };

  const loadingState = (
    <div className="space-y-4" aria-busy="true" aria-label="Đang tải nội dung">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="reflect-panel rounded-2xl p-5 animate-pulse motion-reduce:animate-none"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="h-4 w-24 rounded-full bg-[#9382ff]/20" />
            <div className="h-4 w-32 rounded-full bg-[#9382ff]/10" />
          </div>
          <div className="mt-4 h-5 w-2/3 rounded bg-[#9382ff]/15" />
          <div className="mt-3 h-3 w-full rounded bg-[#9382ff]/10" />
          <div className="mt-2 h-3 w-4/5 rounded bg-[#9382ff]/10" />
        </div>
      ))}
    </div>
  );

  const errorState = (
    <div className="reflect-panel rounded-2xl p-10 text-center max-w-xl mx-auto">
      <h3 className="font-bold text-[#f4f0ff]">Không tải được nội dung</h3>
      <p className="mt-2 text-sm text-[#a8a6b7]">
        {catalogError || 'Đã xảy ra lỗi khi tải thư viện nội dung.'}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5046e4] text-white text-xs font-bold cursor-pointer hover:bg-[#5f55ed] transition-colors"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Thử lại</span>
      </button>
    </div>
  );

  const filterCard = (rows: FilterRowConfig[]) => (
    <section className="reflect-panel rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {rows
          .filter((row) => row.type === 'search' || row.type === 'select')
          .map(renderFilterRow)}
      </div>
      <div className="border-t border-[#9382ff]/10 pt-3.5 space-y-3">
        {rows.filter((row) => row.type === 'chips').map(renderFilterRow)}
      </div>
    </section>
  );

  const emptyLessonsState = (
    <div className="reflect-panel rounded-2xl p-10 text-center max-w-md mx-auto my-6">
      <Search className="w-10 h-10 text-[#918ea0] mx-auto mb-3 opacity-60" />
      <h3 className="text-base font-bold text-[#f4f0ff] font-display">
        Không tìm thấy bài học phù hợp
      </h3>
      <p className="text-xs text-[#a8a6b7] mt-1 mb-4">
        Thử tìm với từ khóa khác hoặc xóa bộ lọc để hiển thị đầy đủ thư viện bài học.
      </p>
      <button
        type="button"
        onClick={resetFilters}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5046e4] text-white text-xs font-bold cursor-pointer hover:bg-[#5f55ed] transition-colors"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Đặt lại bộ lọc</span>
      </button>
    </div>
  );

  const emptyExamsState = (
    <div className="reflect-panel rounded-2xl p-10 text-center max-w-md mx-auto my-6">
      <Search className="w-10 h-10 text-[#918ea0] mx-auto mb-3 opacity-60" />
      <h3 className="text-base font-bold text-[#f4f0ff] font-display">
        Không tìm thấy đề thi phù hợp
      </h3>
      <p className="text-xs text-[#a8a6b7] mt-1 mb-4">
        Thử đổi cấp độ, đơn vị tổ chức thi hoặc xóa bộ lọc để xem các đề thi khác.
      </p>
      <button
        type="button"
        onClick={resetFilters}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5046e4] text-white text-xs font-bold cursor-pointer hover:bg-[#5f55ed] transition-colors"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>Đặt lại bộ lọc</span>
      </button>
    </div>
  );

  const renderLessonsPanel = () => {
    const rows = activeTabConfig.filterRows ?? [];
    const showPromo = activeTabConfig.promoBanner && activeTab === 'lessons';

    return (
      <div className="space-y-6">
        {showPromo && (
          <div className="reflect-panel rounded-2xl p-5 border border-[#9382ff]/30 bg-gradient-to-r from-[#1b104a] via-[#10093a] to-[#060317] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#5046e4]/40 border border-[#9382ff]/40 text-[#c8bfff] flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(147,130,255,0.3)]">
                <FileText className="w-6 h-6 text-[#9382ff]" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-[#9382ff]/20 text-[#c8bfff] font-bold">
                    ĐỀ THI MẪU GOETHE &amp; TELC
                  </span>
                  <span className="text-[11px] text-emerald-400 font-mono font-medium">
                    ✓ Có sẵn {exams.length} bộ đề thi thử
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-[#f4f0ff] mt-1 font-display">
                  {activeTabConfig.promoBanner?.description}
                </h3>
                <p className="text-xs text-[#a8a6b7] mt-0.5">
                  Làm bài thi chuẩn format có bấm giờ thực tế và giải thích chi tiết đáp án.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => selectTab('exams')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#5046e4] to-[#9382ff] text-white text-xs font-bold shadow-[0_0_15px_rgba(147,130,255,0.4)] hover:opacity-95 transition-all cursor-pointer shrink-0"
            >
              <span>{activeTabConfig.promoBanner?.buttonText}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {filterCard(rows)}

        {catalogLoading ? (
          loadingState
        ) : catalogError ? (
          errorState
        ) : filteredLessons.length > 0 ? (
          <LessonsCatalogView
            skill={skill}
            hideHeader
            lessons={filteredLessons}
            onOpenLesson={onOpenLesson}
            onToggleBookmark={onToggleLessonBookmark}
          />
        ) : (
          emptyLessonsState
        )}
      </div>
    );
  };

  const renderExamsPanel = () => {
    const rows = activeTabConfig.filterRows ?? [];

    return (
      <div className="space-y-6">
        {filterCard(rows)}

        {catalogLoading ? (
          loadingState
        ) : catalogError ? (
          errorState
        ) : filteredExams.length > 0 ? (
          <div className="gap-6 flex-col flex" id="examCardsGrid">
            {filteredExams.map((exam) => (
              <ExamCard
                key={exam.id}
                exam={exam}
                onToggleBookmark={onToggleExamBookmark}
                onOpenExamModal={onStartExam}
              />
            ))}
          </div>
        ) : (
          emptyExamsState
        )}
      </div>
    );
  };

  const renderStrategyPanel = () => (
    <div className="space-y-6">
      <StrategyTipsView
        tips={strategyTips}
        loading={catalogLoading}
        error={catalogError}
        onOpenTip={(tip) => onOpenLesson(tip as unknown as CatalogLesson)}
        onRetry={onRetry}
      />
    </div>
  );

  const renderPanel = () => {
    if (activeTabConfig.tabType === 'lessons') return renderLessonsPanel();
    if (activeTabConfig.tabType === 'exams') return renderExamsPanel();
    return renderStrategyPanel();
  };

  return (
    <div className="space-y-7 text-[#c9c4d5]">
      {renderHero()}
      {renderSubtabs()}
      {renderPanel()}
    </div>
  );
};
