import type { ExamSkill, ExamLevel, ExamProvider, ExamStatus, ExamDurationFilter, ExamViewModel } from '../types';

export type SkillPageTab = 'lessons' | 'exams' | 'strategy';

export interface SkillPageConfig {
  skill: ExamSkill;
  title: string;
  subtitle?: string;
  /** Tab labels and their panel renderers */
  tabs: SkillPageTabConfig[];
}

/** Configuration for a single tab within a skill page */
export interface SkillPageTabConfig {
  key: SkillPageTab;
  label: string;
  /** Number of items in the unfiltered list (for the tab badge) */
  getCount: (lessonsCount: number, examsCount: number, tipsCount?: number) => string;
  /** Tab type: determines which filter rows and panel to show */
  tabType: 'lessons' | 'exams' | 'strategy';
  /** Promo banner shown on lessons tab (exams tab only) */
  promoBanner?: {
    title: string;
    description: string;
    buttonText: string;
  };
  /** Filter row configurations for this tab */
  filterRows?: FilterRowConfig[];
}

/** Filter row configuration */
export interface FilterRowConfig {
  type: 'search' | 'select' | 'chips';
  key: string;
  label?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  /** For chips: function to get dynamic counts */
  getCounts?: () => Record<string, number>;
}

/** Props passed to each tab's panel renderer */
export interface SkillPanelProps {
  skill: ExamSkill;
  catalogLoading: boolean;
  catalogError: string | null;
  lessons: any[];
  exams: ExamViewModel[];
  /** URL tab state, controlled */
  activeTab: SkillPageTab;
  setActiveTab: (tab: SkillPageTab) => void;
  /** Filters state */
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedLevel: ExamLevel;
  setSelectedLevel: (l: ExamLevel) => void;
  selectedProvider: ExamProvider | 'all';
  setSelectedProvider: (p: ExamProvider | 'all') => void;
  selectedDuration: ExamDurationFilter;
  setSelectedDuration: (f: ExamDurationFilter) => void;
  selectedStatus: ExamStatus;
  setSelectedStatus: (s: ExamStatus) => void;
  /** Callbacks */
  onOpenLesson: (lesson: any) => void;
  onToggleBookmark: (lessonId: string) => void;
  onStartExam?: (exam: ExamViewModel) => void;
}

/** Upper-first string helper (pure function, not prototype extension) */
export const upperFirst = (s: string): string =>
  s ? s.charAt(0).toUpperCase() + s.slice(1) : '';

// Re-export types for consumers
export type {
  ExamSkill,
  ExamLevel,
  ExamProvider,
  ExamStatus,
  ExamDurationFilter,
  ExamViewModel,
};

/** Filter row definitions per tab type */
export const lessonFilterRows: FilterRowConfig[] = [
  {
    type: 'search',
    key: 'search',
    placeholder: 'Tìm kiếm bài học theo tên bài, chủ đề...',
  },
  {
    type: 'select',
    key: 'status',
    label: 'Trạng thái',
    options: [
      { value: 'all', label: 'Tất cả trạng thái' },
      { value: 'in-progress', label: 'Đang học' },
      { value: 'completed', label: 'Đã hoàn thành' },
      { value: 'not-started', label: 'Chưa học' },
    ],
  },
  {
    type: 'chips',
    key: 'level',
    label: 'CẤP ĐỘ:',
    options: [
      { value: 'all', label: 'Tất cả' },
      { value: 'a1', label: 'A1' },
      { value: 'a2', label: 'A2' },
      { value: 'b1', label: 'B1' },
      { value: 'b2', label: 'B2' },
      { value: 'c1', label: 'C1' },
    ],
  },
  {
    type: 'chips',
    key: 'track',
    label: 'LOẠI:',
    // Dynamic - will be populated based on data
    options: [],
  },
  {
    type: 'chips',
    key: 'topic',
    label: 'CHỦ ĐỀ:',
    // Dynamic - will be populated based on data
    options: [],
  },
];

/**
 * Lesen lesson filters: level + topic only.
 * Lesen lessons are text-based, so there is deliberately no media-type row.
 */
export const lesenLessonFilterRows: FilterRowConfig[] = [
  {
    type: 'search',
    key: 'search',
    placeholder: 'Tìm kiếm bài học theo tên bài, chủ đề...',
  },
  {
    type: 'select',
    key: 'status',
    label: 'Trạng thái',
    options: [
      { value: 'all', label: 'Tất cả trạng thái' },
      { value: 'in-progress', label: 'Đang học' },
      { value: 'completed', label: 'Đã hoàn thành' },
      { value: 'not-started', label: 'Chưa học' },
    ],
  },
  {
    type: 'chips',
    key: 'level',
    label: 'CẤP ĐỘ:',
    options: [
      { value: 'all', label: 'Tất cả' },
      { value: 'a1', label: 'A1' },
      { value: 'a2', label: 'A2' },
      { value: 'b1', label: 'B1' },
      { value: 'b2', label: 'B2' },
      { value: 'c1', label: 'C1' },
    ],
  },
  {
    type: 'chips',
    key: 'topic',
    label: 'CHỦ ĐỀ:',
    // Dynamic - populated from the lessons returned by the API.
    options: [],
  },
];

export const examFilterRows: FilterRowConfig[] = [
  {
    type: 'search',
    key: 'search',
    placeholder: 'Tìm kiếm đề thi theo tên bài, chủ đề...',
  },
  {
    type: 'select',
    key: 'status',
    label: 'Trạng thái',
    options: [
      { value: 'all', label: 'Tất cả trạng thái' },
      { value: 'in-progress', label: 'Đang làm' },
      { value: 'completed', label: 'Hoàn thành' },
      { value: 'not-started', label: 'Chưa làm' },
    ],
  },
  {
    type: 'chips',
    key: 'level',
    label: 'CẤP ĐỘ:',
    options: [
      { value: 'all', label: 'Tất cả' },
      { value: 'a1', label: 'A1' },
      { value: 'a2', label: 'A2' },
      { value: 'b1', label: 'B1' },
      { value: 'b2', label: 'B2' },
      { value: 'c1', label: 'C1' },
    ],
  },
  {
    type: 'chips',
    key: 'provider',
    label: 'NHÀ CUNG CẤP:',
    options: [
      { value: 'all', label: 'Tất cả' },
      { value: 'goethe', label: 'Goethe' },
      { value: 'telc', label: 'TELC' },
      { value: 'oesd', label: 'ÖSD' },
      { value: 'testdaf', label: 'TestDaF' },
    ],
  },
  {
    type: 'chips',
    key: 'duration',
    label: 'THỜI GIAN:',
    options: [
      { value: 'all', label: 'Tất cả' },
      { value: 'under30', label: 'Dưới 30 phút' },
      { value: '60-65', label: '60-65 phút' },
      { value: '90', label: '90 phút' },
    ],
  },
];

/** Hören config (reference) */
export const hoerenConfig: SkillPageConfig = {
  skill: 'hoeren',
  title: 'Hören',
  tabs: [
    {
      key: 'lessons',
      label: 'Luyện nghe chuyên sâu',
      getCount: (lessonsCount, examsCount) => `(${lessonsCount} bài)`,
      tabType: 'lessons',
      promoBanner: {
        title: 'Đề thi mẫu Goethe & TELC',
        description: 'Bạn muốn thi thử trọn vẹn đề thi nghe Hören chuẩn format?',
        buttonText: 'Xem & Làm đề thi ngay',
      },
      filterRows: lessonFilterRows,
    },
    {
      key: 'exams',
      label: 'Đề thi thử Hören',
      getCount: (_, examsCount) => `(${examsCount} đề)`,
      tabType: 'exams',
      filterRows: examFilterRows,
    },
    {
      key: 'strategy',
      label: 'Chiến thuật ghi điểm',
      getCount: (_lessons, _exams, tipsCount = 0) => `(${tipsCount} mẹo)`,
      tabType: 'strategy',
    },
  ],
};

/** Lesen config */
export const lessonsConfig: SkillPageConfig = {
  skill: 'lesen',
  title: 'Lesen',
  tabs: [
    {
      key: 'lessons',
      label: 'Luyện đọc chuyên sâu',
      getCount: (lessonsCount, examsCount) => `(${lessonsCount} bài)`,
      tabType: 'lessons',
      promoBanner: {
        title: 'Đề thi mẫu Goethe & TELC',
        description: 'Bạn muốn thi thử trọn vẹn đề thi đọc Lesen chuẩn format?',
        buttonText: 'Xem & Làm đề thi ngay',
      },
      filterRows: lesenLessonFilterRows,
    },
    {
      key: 'exams',
      label: 'Đề thi thử Lesen',
      getCount: (_, examsCount) => `(${examsCount} đề)`,
      tabType: 'exams',
      filterRows: examFilterRows,
    },
    {
      key: 'strategy',
      label: 'Chiến thuật ghi điểm',
      getCount: (_lessons, _exams, tipsCount = 0) => `(${tipsCount} mẹo)`,
      tabType: 'strategy',
    },
  ],
};