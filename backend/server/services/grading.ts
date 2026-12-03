import type {
  ContentMode,
  ProductiveResponse,
  Provider,
  Skill,
  ExamDoc,
  ExamItem,
  ExamPart,
} from '@tiengduc/api-contracts';
import type { AnswerKeysDoc, AttemptDoc, ItemKey } from '../models/content.js';

export interface ItemGrade {
  correct: boolean | null;
  points: number;
  correctAnswer?: string;
}

export function normalizeAnswer(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('de-DE');
}

export function gradeItem(item: ExamItem, answer: string | undefined, key: ItemKey | undefined): ItemGrade {
  if (!key || item.type === 'writing' || item.type === 'speaking') {
    return { correct: null, points: 0 };
  }

  const expected =
    key.answer.kind === 'choice'
      ? key.answer.optionId
      : key.answer.kind === 'text'
        ? key.answer.accepted[0]
        : undefined;
  if (answer === undefined || expected === undefined) {
    return { correct: false, points: 0, ...(expected ? { correctAnswer: expected } : {}) };
  }

  const correct =
    key.answer.kind === 'choice'
      ? answer === key.answer.optionId
      : key.answer.kind === 'text'
        ? key.answer.accepted.some((accepted) => normalizeAnswer(answer) === normalizeAnswer(accepted))
        : false;
  return {
    correct,
    points: correct ? item.points : 0,
    ...(expected !== undefined ? { correctAnswer: expected } : {}),
  };
}

export function gradeAttempt(input: {
  exam: ExamDoc;
  parts: ExamPart[];
  keys: AnswerKeysDoc;
  mode: ContentMode;
  answers: Record<string, string>;
  responses?: Record<string, ProductiveResponse>;
  timeSpentSeconds: number;
  userId?: string;
  now?: Date;
}): {
  attempt: Omit<AttemptDoc, 'userId'> & { userId?: string };
  review: Record<string, ItemGrade & { explanation?: unknown; evidence?: unknown }>;
} {
  const now = input.now ?? new Date();
  const results: AttemptDoc['results'] = {};
  const review: Record<string, ItemGrade & { explanation?: unknown; evidence?: unknown }> = {};
  const partScores: AttemptDoc['partScores'] = [];
  let raw = 0;
  let max = 0;
  let pending = false;

  for (const part of input.parts) {
    let partRaw = 0;
    let partMax = 0;
    for (const item of part.items) {
      const key = input.keys.keys[item.id];
      const grade = gradeItem(item, input.answers[item.id], key);
      partMax += item.points;
      partRaw += grade.points;
      max += item.points;
      raw += grade.points;
      if (grade.correct === null) pending = true;
      results[item.id] = grade;
      review[item.id] = {
        ...grade,
        ...(key?.explanation ? { explanation: key.explanation } : {}),
        ...(key?.evidence ? { evidence: key.evidence } : {}),
      };
    }
    partScores.push({ partNumber: part.number, raw: partRaw, max: partMax });
  }

  const percentage = max === 0 ? 0 : Math.round((raw / max) * 100);
  const startedAt = now.toISOString();
  const attempt: Omit<AttemptDoc, 'userId'> & { userId?: string } = {
    ...(input.userId ? { userId: input.userId } : {}),
    examId: input.exam.id,
    examVersion: input.exam.version,
    skill: input.exam.skill as Skill,
    provider: input.exam.provider as Provider,
    level: input.exam.level,
    titleSnapshot: input.exam.title,
    mode: input.mode,
    status: pending ? 'pending-review' : 'graded',
    score: { raw, max, percentage },
    passed: pending ? null : percentage >= input.exam.grading.passingPercentage,
    partScores,
    results,
    answers: input.answers,
    ...(input.responses ? { responses: input.responses } : {}),
    timeSpentSeconds: Math.max(0, Math.floor(input.timeSpentSeconds)),
    startedAt,
    submittedAt: startedAt,
    createdAt: startedAt,
  };
  return { attempt, review };
}
