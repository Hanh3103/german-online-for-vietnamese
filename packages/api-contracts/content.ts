export type ContentKind = 'test' | 'lesson';
export type Skill = 'lesen' | 'hoeren' | 'schreiben' | 'sprechen';
export type Provider = 'goethe' | 'telc' | 'oesd' | 'testdaf';
export type Level = 'a1' | 'a2' | 'b1' | 'b2' | 'c1';
export type ContentMode = 'timed' | 'practice';
export type LocalizedText = { vi: string; en?: string; de?: string };
export type ItemType =
  | 'multiple-choice'
  | 'true-false'
  | 'matching'
  | 'fill-in'
  | 'writing'
  | 'speaking';
export type TestFormat = 'full-simulation' | 'section-practice' | 'mini-test';
export type TestTimingKind = 'countdown' | 'audio-paced' | 'per-task';
export type LessonTrack = 'strategy' | 'vocabulary' | 'grammar' | 'culture';

export interface CatalogBase {
  id: string;
  publicId?: string;
  kind: ContentKind;
  level: Level;
  title: string;
  description: LocalizedText;
  topics: string[];
  cardNote?: LocalizedText;
  cover?: { imageUrl?: string };
  availableModes: ContentMode[];
  defaultMode: ContentMode;
  isProOnly: boolean;
  isPublished: boolean;
  version: number;
  createdAt?: string;
  updatedAt?: string;
}

export type Stimulus =
  | {
      id: string;
      type: 'text';
      title?: string;
      body: string;
      format: 'plain' | 'markdown';
      vocabIds?: string[];
    }
  | {
      id: string;
      type: 'audio';
      url: string;
      durationSeconds: number;
      maxPlays: number;
    }
  | { id: string; type: 'image'; url: string; alt: string };

export interface ChoiceOption {
  id: string;
  label: string;
  text: string;
}

interface ItemBase {
  id: string;
  number: number;
  prompt: string;
  points: number;
  stimulusId?: string;
}

export type TestItem =
  | (ItemBase & { type: 'multiple-choice'; options: ChoiceOption[] })
  | (ItemBase & { type: 'true-false' })
  | (ItemBase & { type: 'matching'; poolId: string })
  | (ItemBase & { type: 'fill-in'; placeholder?: string })
  | (ItemBase & {
      type: 'writing';
      taskKind: string;
      minWords: number;
      maxWords: number;
      contentPoints: string[];
    })
  | (ItemBase & {
      type: 'speaking';
      taskKind: string;
      prepSeconds: number;
      responseSeconds: number;
    });

export interface TestDoc extends CatalogBase {
  kind: 'test';
  skill: Skill;
  provider: Provider;
  testNumber: number;
  setId?: string;
  format: TestFormat;
  timing: {
    kind: TestTimingKind;
    durationMinutes: number;
    allowPause: boolean;
    navigation: 'free' | 'sequential';
  };
  grading: {
    method: 'auto' | 'ai' | 'hybrid';
    passingPercentage: number;
    maxScore: number;
    targetScore?: number;
  };
  stats: {
    partCount: number;
    itemCount: number;
    itemTypeCounts: Partial<Record<ItemType, number>>;
    vocabCount: number;
    audio?: { fileCount: number; totalSeconds: number; playsRange?: [number, number] };
  };
}

export interface TestFrontendView {
  id: string;
  publicId?: string;
  kind: 'test';
  level: Level;
  title: string;
  description: LocalizedText;
  cardNote?: LocalizedText;
  skill: Skill;
  provider: Provider;
  durationMinutes: number;
  navigation: 'free' | 'sequential';
  itemCount: number;
  maxScore: number;
  targetScore?: number;
}

export interface TestContentDoc {
  testId: string;
  version: number;
  parts: TestPart[];
}

export interface TestPart {
  id: string;
  number: number;
  title: string;
  instructions: string;
  stimuli: Stimulus[];
  pacing?: { prepSeconds: number; answerSeconds: number };
  optionPools?: Record<string, ChoiceOption[]>;
  items: TestItem[];
}

export interface ProductiveResponse {
  kind: 'text' | 'audio';
  text?: string;
  wordCount?: number;
  storagePath?: string;
  durationSeconds?: number;
}

export interface AttemptResult {
  correct: boolean | null;
  points: number;
  correctAnswer?: string;
}

export interface AttemptView {
  testId: string;
  testVersion: number;
  skill: Skill;
  provider: Provider;
  level: Level;
  titleSnapshot: string;
  mode: ContentMode;
  status: 'graded' | 'pending-review';
  score: { raw: number; max: number; percentage: number };
  passed: boolean | null;
  partScores: { partNumber: number; raw: number; max: number }[];
  results: Record<string, AttemptResult>;
  answers: Record<string, string>;
  responses?: Record<string, ProductiveResponse>;
  timeSpentSeconds: number;
  startedAt: string;
  submittedAt: string;
  createdAt: string;
}

export interface LessonDoc extends CatalogBase {
  kind: 'lesson';
  theme?: string;
  skill?: Skill;
  track: LessonTrack;
  order: number;
  unitId?: string;
  estimatedMinutes: number;
  stats: {
    blockCount: number;
    exerciseCount: number;
    vocabCount: number;
    audio?: { fileCount: number; totalSeconds: number };
  };
}

export type LessonBlock =
  | { id: string; type: 'text'; body: LocalizedText; format: 'markdown' }
  | { id: string; type: 'tip'; body: LocalizedText }
  | { id: string; type: 'vocab'; entryIds: string[] }
  | { id: string; type: 'media'; stimulus: Stimulus }
  | { id: string; type: 'exercise'; stimuli?: Stimulus[]; items: TestItem[] };

export interface UserContentStateView {
  status: 'not-started' | 'in-progress' | 'completed';
  progress?: { done: number; total: number; percentage: number };
  lastScore?: { raw: number; max: number; percentage: number };
  saved: boolean;
  savedAt?: string;
  lastBlockIndex?: number;
  doneBlockIds?: string[];
}

export interface UserProfileView {
  publicId: string;
}

export interface VocabEntry {
  id: string;
  lemma: string;
  forms: string[];
  article?: string;
  plural?: string;
  pos: string;
  meaning: LocalizedText;
  level: Level;
  topics: string[];
  examples: { de: string; vi: string }[];
}

export interface VocabSource {
  kind: ContentKind;
  contentId: string;
  stimulusId?: string;
  sentence?: string;
}

export type CatalogItem = (TestFrontendView | LessonDoc) & {
  user: UserContentStateView | null;
};
