import type { ExamDoc, ExamFrontendView } from '@tiengduc/api-contracts';

export function toExamFrontendView(exam: ExamDoc): ExamFrontendView & Record<string, unknown> {
  return {
    id: exam.id,
    ...(exam.publicId ? { publicId: exam.publicId } : {}),
    kind: 'exam',
    level: exam.level,
    title: exam.title,
    description: exam.description,
    ...(exam.cardNote ? { cardNote: exam.cardNote } : {}),
    skill: exam.skill,
    provider: exam.provider,
    durationMinutes: exam.timing.durationMinutes,
    navigation: exam.timing.navigation,
    itemCount: exam.stats.itemCount,
    maxScore: exam.grading.maxScore,
    ...(exam.grading.targetScore !== undefined ? { targetScore: exam.grading.targetScore } : {}),
  };
}
