import type { TestDoc, TestFrontendView } from '@tiengduc/api-contracts';

export function toTestFrontendView(test: TestDoc): TestFrontendView & Record<string, unknown> {
  return {
    id: test.id,
    ...(test.publicId ? { publicId: test.publicId } : {}),
    kind: 'test',
    level: test.level,
    title: test.title,
    description: test.description,
    ...(test.cardNote ? { cardNote: test.cardNote } : {}),
    skill: test.skill,
    provider: test.provider,
    durationMinutes: test.timing.durationMinutes,
    navigation: test.timing.navigation,
    itemCount: test.stats.itemCount,
    maxScore: test.grading.maxScore,
    ...(test.grading.targetScore !== undefined ? { targetScore: test.grading.targetScore } : {}),
  };
}
