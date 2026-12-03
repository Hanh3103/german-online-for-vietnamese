import type { LessonDoc, ExamFrontendView, UserContentStateView } from '@tiengduc/api-contracts';
import type { ExamViewModel, HearingLesson } from '../types';

export function toExamViewModel(
  exam: ExamFrontendView & { user?: UserContentStateView | null }
): ExamViewModel {
  const user = exam.user;
  const score = user?.lastScore;
  const targetText = exam.targetScore !== undefined
    ? `Mục tiêu: Đạt ${exam.targetScore}/${exam.maxScore} điểm`
    : exam.cardNote?.vi ?? '';
  const savedDate = user?.savedAt
    ? new Date(user.savedAt).toLocaleDateString('vi-VN')
    : undefined;
  return {
    id: exam.id,
    title: exam.title,
    theme: exam.provider,
    provider: exam.provider,
    skill: exam.skill,
    badge: exam.level.toUpperCase() as ExamViewModel['badge'],
    level: exam.level as ExamViewModel['level'],
    description: exam.description.vi,
    durationMinutes: exam.durationMinutes,
    questionsCount: exam.itemCount,
    status: user?.status ?? 'not-started',
    progressPercentage: user?.progress?.percentage ?? 0,
    answeredQuestions: user?.progress?.done ?? 0,
    totalQuestions: user?.progress?.total ?? exam.itemCount,
    scoreAchieved: score?.raw,
    maxScore: score?.max ?? exam.maxScore,
    saved: user?.saved ?? false,
    savedDate,
    targetScoreText: targetText,
    parts: [],
  };
}

export function toHearingLesson(lesson: LessonDoc & { user?: UserContentStateView | null }): HearingLesson {
  const user = lesson.user;
  return {
    id: lesson.id,
    level: lesson.level.toUpperCase() as HearingLesson['level'],
    title: lesson.title,
    description: lesson.description.vi,
    duration: `${lesson.estimatedMinutes} phút`,
    questionsCount: lesson.stats.exerciseCount,
    type: 'AUDIO',
    status: user?.status ?? 'not-started',
    saved: user?.saved ?? false,
    color: 'from-[#0c3d3b] to-[#0b1c31]',
    completedModes: user?.progress?.done ?? 0,
    totalModes: lesson.stats.blockCount,
    target: lesson.track,
    category: lesson.topics[0] ?? 'Hören',
  };
}
