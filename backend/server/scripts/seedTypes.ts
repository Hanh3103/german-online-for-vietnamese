export type ExamSkill = 'lesen' | 'hoeren' | 'schreiben' | 'sprechen';
export type TestTheme = 'goethe' | 'telc' | 'oesd' | 'testdaf';
export type TestContentType = 'exam' | 'practice';
export type ExamLevel = 'a1' | 'a2' | 'b1' | 'b2' | 'c1';

export interface QuestionOption {
  id: string;
  label: string;
  text: string;
}

export interface ExamQuestion {
  id: string;
  number: number;
  questionText: string;
  questionType?: 'multiple-choice' | 'fill-in';
  options?: QuestionOption[];
  correctAnswerId?: string;
  correctAnswerText?: string;
  acceptedAnswers?: string[];
  wordBank?: string[];
  blankPlaceholder?: string;
  explanation: string;
  highlightInText?: string;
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
  writingTasks?: {
    id: string;
    prompt: string;
    instructions?: string;
    preparationTimeSeconds?: number;
    responseTimeSeconds?: number;
    minimumWords?: number;
    maximumWords?: number;
  }[];
  speakingTasks?: {
    id: string;
    prompt: string;
    instructions?: string;
    preparationTimeSeconds?: number;
    responseTimeSeconds?: number;
    minimumWords?: number;
    maximumWords?: number;
  }[];
  responseGuidance?: string;
  rubric?: { id: string; title: string; description: string; maxPoints: number }[];
}

export interface ExamTest {
  id: string;
  title: string;
  theme?: TestTheme;
  provider?: TestTheme;
  skill?: ExamSkill;
  contentType?: TestContentType;
  badge: 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
  level: ExamLevel;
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
