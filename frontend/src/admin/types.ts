import type {
  ExamContentDoc,
  ExamDoc,
  LessonBlock,
  LessonDoc,
  TipDoc,
  LocalizedText,
} from '@tiengduc/api-contracts';

export type AdminKind = 'exam' | 'lesson' | 'tip';

export type PreviewKey = {
  answer:
    | { kind: 'choice'; optionId: string }
    | { kind: 'text'; accepted: string[] }
    | { kind: 'rubric'; rubricId: string };
  explanation?: LocalizedText;
  evidence?: { stimulusId: string; quote: string };
};

/** Mirrors backend `AnswerKeysDoc`; admin-only, never sent to learners. */
export interface AdminAnswerKeysDoc {
  contentId: string;
  version: number;
  keys: Record<string, PreviewKey>;
  transcripts?: Record<string, { body: string; vocabIds?: string[] }>;
  rubrics?: Record<string, unknown>;
}

/** Mirrors backend `LessonContentDoc`. */
export interface AdminLessonContentDoc {
  lessonId: string;
  version: number;
  blocks: LessonBlock[];
}

/** Mirrors backend `TipContentDoc`. */
export interface AdminTipContentDoc {
  tipId: string;
  version: number;
  blocks: LessonBlock[];
}

export interface AdminExamBundle {
  catalog: ExamDoc;
  content: ExamContentDoc;
  keys: AdminAnswerKeysDoc;
}

export interface AdminLessonBundle {
  catalog: LessonDoc;
  content: AdminLessonContentDoc;
  keys: AdminAnswerKeysDoc;
}

export interface AdminTipBundle {
  catalog: TipDoc;
  content: AdminTipContentDoc;
  keys: AdminAnswerKeysDoc;
}

export type AdminBundle = AdminExamBundle | AdminLessonBundle | AdminTipBundle;
export type AdminCatalogItem = ExamDoc | LessonDoc | TipDoc;
