import type { LessonDoc, TestFrontendView, UserContentStateView } from '@tiengduc/api-contracts';
import type { ExamTest, HearingLesson } from '../types';

export function toExamTest(
  test: TestFrontendView & { user?: UserContentStateView | null }
): ExamTest {
  const user = test.user;
  const score = user?.lastScore;
  const targetText = test.targetScore !== undefined
    ? `Mục tiêu: Đạt ${test.targetScore}/${test.maxScore} điểm`
    : test.cardNote?.vi ?? '';
  const savedDate = user?.savedAt
    ? new Date(user.savedAt).toLocaleDateString('vi-VN')
    : undefined;
  return {
    id: test.id,
    title: test.title,
    theme: test.provider,
    provider: test.provider,
    skill: test.skill,
    badge: test.level.toUpperCase() as ExamTest['badge'],
    level: test.level as ExamTest['level'],
    description: test.description.vi,
    durationMinutes: test.durationMinutes,
    questionsCount: test.itemCount,
    status: user?.status ?? 'not-started',
    progressPercentage: user?.progress?.percentage ?? 0,
    answeredQuestions: user?.progress?.done ?? 0,
    totalQuestions: user?.progress?.total ?? test.itemCount,
    scoreAchieved: score?.raw,
    maxScore: score?.max ?? test.maxScore,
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
