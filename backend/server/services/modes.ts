import type { ContentMode, TestDoc } from '@tiengduc/api-contracts';

export function isModeAvailable(test: TestDoc, mode: ContentMode): boolean {
  return test.availableModes.includes(mode);
}

export function timedDurationSeconds(test: TestDoc): number {
  return Math.max(0, test.timing.durationMinutes) * 60;
}

export function testMayPause(test: TestDoc): boolean {
  return test.timing.allowPause;
}
