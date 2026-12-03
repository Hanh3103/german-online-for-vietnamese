import type { ContentMode, ExamDoc } from '@tiengduc/api-contracts';

export function isModeAvailable(exam: ExamDoc, mode: ContentMode): boolean {
  return exam.availableModes.includes(mode);
}

export function timedDurationSeconds(exam: ExamDoc): number {
  return Math.max(0, exam.timing.durationMinutes) * 60;
}

export function examMayPause(exam: ExamDoc): boolean {
  return exam.timing.allowPause;
}
