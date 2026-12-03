export type ExamSkill = 'lesen' | 'hoeren' | 'schreiben' | 'sprechen';

export type NavSection =
  | 'lesen'
  | 'hoeren'
  | 'schreiben'
  | 'sprechen'
  | 'grammatik'
  | 'wortschatz'
  | 'tipps'
  | 'gespeichert'
  | 'historie'
  | 'profil';

export type TestTheme = 'goethe' | 'telc' | 'oesd' | 'testdaf';
export type ExamProvider = TestTheme;
export type TestContentType = 'exam' | 'practice';
export type TestSourceType = 'official' | 'magazine' | 'custom';

export type ExamLevel = 'all' | 'a1' | 'a2' | 'b1' | 'b2' | 'c1';

export type ExamStatus = 'all' | 'in-progress' | 'completed' | 'not-started';

export type ExamDurationFilter = 'all' | 'under30' | '60-65' | '90';

export interface QuestionOption {
  id: string;
  label: string; // A, B, C, Richtig, Falsch, etc.
  text: string;
}

export type QuestionType = 'multiple-choice' | 'fill-in';

export interface ExamQuestion {
  id: string;
  number: number;
  questionText: string;
  questionType?: QuestionType; // 'multiple-choice' (default) or 'fill-in'
  options?: QuestionOption[]; // For multiple-choice questions
  correctAnswerId?: string; // For multiple-choice
  correctAnswerText?: string; // For fill-in-the-blank questions
  acceptedAnswers?: string[]; // Alternative accepted words for fill-in
  wordBank?: string[]; // Optional clickable word suggestions for fill-in
  blankPlaceholder?: string; // e.g. "Nhập từ..."
  explanation: string; // Detailed Vietnamese explanation
  highlightInText?: string; // Text fragment to highlight
  vocabHighlights?: { word: string; meaning: string }[];
}

export interface ExamPart {
  partNumber: number;
  partTitle: string;
  instructions: string;
  readingPassage?: string;
  audioScript?: string;
  audioUrl?: string;
  audioStoragePath?: string;
  questions: ExamQuestion[];
  writingTasks?: OpenResponseTask[];
  speakingTasks?: OpenResponseTask[];
  responseGuidance?: string;
  rubric?: EvaluationCriterion[];
}

export interface OpenResponseTask {
  id: string;
  prompt: string;
  instructions?: string;
  preparationTimeSeconds?: number;
  responseTimeSeconds?: number;
  minimumWords?: number;
  maximumWords?: number;
}

export interface EvaluationCriterion {
  id: string;
  title: string;
  description: string;
  maxPoints: number;
}

export interface TestDocument {
  contentType: TestContentType;
  skill: ExamSkill;
  theme?: TestTheme;
  sourceType: TestSourceType;
  sourceName?: string;
  issue?: string;
  page?: string;
  title: string;
  description: string;
  level: 'a1' | 'a2' | 'b1' | 'b2';
  badge?: 'A1' | 'A2' | 'B1' | 'B2';
  durationMinutes?: number;
  questionsCount: number;
  passingPercentage?: number;
  targetScoreText?: string;
  isProOnly: boolean;
  isPublished: boolean;
  parts: ExamPart[];
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ExamTest {
  id: string;
  title: string;
  theme?: TestTheme;
  provider?: ExamProvider;
  skill?: ExamSkill;
  contentType?: TestContentType;
  badge: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  level: 'a1' | 'a2' | 'b1' | 'b2' | 'c1';
  description: string;
  durationMinutes: number;
  questionsCount: number;
  status: 'in-progress' | 'completed' | 'not-started';
  progressPercentage?: number;
  answeredQuestions?: number;
  totalQuestions?: number;
  scoreAchieved?: number;
  maxScore?: number;
  saved: boolean;
  savedDate?: string;
  targetScoreText: string;
  parts: ExamPart[];
}

export interface VocabItem {
  id: string;
  entryId?: string;
  word: string;
  article: 'der' | 'die' | 'das' | '';
  plural: string;
  meaningVi: string;
  exampleDe: string;
  exampleVi: string;
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  topic: string;
  bookmarked: boolean;
}

export interface ExamAttemptRecord {
  id: string;
  testId: string;
  testTitle: string;
  levelBadge: string;
  date: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  timeSpentSeconds: number;
  passed: boolean;
  mode: 'timed' | 'practice';
}

export interface HearingSentence {
  id: string;
  number: number;
  timeRange: string;
  germanText: string;
  phonetic: string;
  vietnameseMeaning: string;
  vocab?: { word: string; meaning: string }[];
}

export interface HearingLesson {
  id: string;
  level: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  title: string;
  description: string;
  duration: string;
  questionsCount: number;
  type: 'VIDEO' | 'AUDIO';
  status: 'in-progress' | 'not-started' | 'completed';
  saved?: boolean;
  color: string;
  completedModes: number;
  totalModes: number;
  target: string;
  category?: string;
  sentences?: HearingSentence[];
}
