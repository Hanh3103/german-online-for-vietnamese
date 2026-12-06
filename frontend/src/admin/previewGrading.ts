import type { ExamItem } from '@tiengduc/api-contracts';
import type { AdminAnswerKeysDoc } from './types';

export interface PreviewCheck {
  correct: boolean;
  correctAnswer?: string;
  explanation?: { vi: string };
}

function normalize(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('de-DE');
}

/** Client-side grading for preview only, mirroring backend `gradeItem`. */
export function checkPreviewItem(
  item: ExamItem,
  answer: string | undefined,
  keys: AdminAnswerKeysDoc
): PreviewCheck {
  const key = keys.keys[item.id];
  if (!key || item.type === 'writing' || item.type === 'speaking') {
    return { correct: false };
  }

  const explanation = key.explanation ? { vi: key.explanation.vi } : undefined;
  const withExplanation = explanation ? { explanation } : {};

  if (key.answer.kind === 'choice') {
    const { optionId } = key.answer;
    const correct = answer === optionId;
    const selected = item.type === 'multiple-choice'
      ? item.options.find((candidate) => candidate.id === optionId)
      : undefined;
    return {
      correct,
      correctAnswer: selected ? `${selected.label}. ${selected.text}` : optionId,
      ...withExplanation,
    };
  }

  if (key.answer.kind === 'text') {
    const expected = key.answer.accepted[0];
    const correct = answer !== undefined
      && key.answer.accepted.some((accepted) => normalize(accepted) === normalize(answer));
    return {
      correct,
      ...(expected !== undefined ? { correctAnswer: expected } : {}),
      ...withExplanation,
    };
  }

  return { correct: false, ...withExplanation };
}
