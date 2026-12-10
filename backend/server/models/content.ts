import type {
  AttemptView,
  ContentKind,
  ContentMode,
  LessonBlock,
  LocalizedText,
  ProductiveResponse,
  Skill,
  VocabEntry,
  VocabSource,
} from '@tiengduc/api-contracts';

export interface Rubric {
  id: string;
  criteria: { id: string; label: string; maxPoints: number }[];
}

export interface ItemKey {
  answer:
    | { kind: 'choice'; optionId: string }
    | { kind: 'text'; accepted: string[] }
    | { kind: 'rubric'; rubricId: string };
  explanation?: LocalizedText;
  evidence?: { stimulusId: string; quote: string };
}

export interface AnswerKeysDoc {
  contentId: string;
  version: number;
  keys: Record<string, ItemKey>;
  transcripts?: Record<string, { body: string; vocabIds?: string[] }>;
  rubrics?: Record<string, Rubric>;
}

export interface ExamDraftDoc {
  userId: string;
  examId: string;
  examVersion: number;
  mode: ContentMode;
  answers: Record<string, string>;
  responses?: Record<string, ProductiveResponse>;
  activePartIndex: number;
  currentItemIndex: number;
  secondsRemaining: number | null;
  secondsSpent?: number;
  audioPlays: Record<string, number>;
  highlights: { id: string; stimulusId: string; text: string; color: string }[];
  startedAt: string;
  updatedAt: string;
}

export interface AttemptDoc extends AttemptView {
  userId: string;
}

export interface LessonContentDoc {
  lessonId: string;
  version: number;
  blocks: LessonBlock[];
}

export interface TipContentDoc {
  tipId: string;
  version: number;
  blocks: LessonBlock[];
}

export interface UserContentStateDoc {
  userId: string;
  kind: ContentKind;
  contentId: string;
  skill?: Skill;
  saved: boolean;
  savedAt?: string;
  status: 'not-started' | 'in-progress' | 'completed';
  progress?: { done: number; total: number; percentage: number };
  lastScore?: { raw: number; max: number; percentage: number };
  bestPercentage?: number;
  lastMode?: ContentMode;
  attemptCount?: number;
  lastAttemptId?: string;
  lastBlockIndex?: number;
  doneBlockIds?: string[];
  completedAt?: string;
  updatedAt: string;
}

export interface UserStatsDoc {
  userId: string;
  timeZone: string;
  dailyGoal: { count: number; countsFrom: ContentKind[] };
  today: { day: string; completedKeys: string[] };
  streak: { current: number; longest: number; lastQualifiedDay?: string };
  updatedAt: string;
}

export interface UserVocabDoc {
  userId: string;
  entryId: string;
  note?: string;
  sources: VocabSource[];
  savedAt: string;
}

export interface VocabEntryDoc extends VocabEntry {
  deprecated?: boolean;
}
