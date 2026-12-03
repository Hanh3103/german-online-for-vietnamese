import assert from 'node:assert/strict';
import test from 'node:test';
import { currentStreak, dayInTimeZone, dailyGoalStatus, qualifyDailyCompletion } from '../../services/streak.js';

test('uses the configured time zone for the day boundary', () => {
  const instant = new Date('2026-12-02T16:30:00.000Z');
  assert.equal(dayInTimeZone(instant, 'Asia/Ho_Chi_Minh'), '2026-12-02');
  assert.equal(dayInTimeZone(instant, 'America/Los_Angeles'), '2026-12-02');
});

test('counts one completion per content item per day and extends consecutive streaks', () => {
  const first = qualifyDailyCompletion(undefined, 'u1', 'exam', 't1', new Date('2026-12-01T10:00:00.000Z'));
  const duplicate = qualifyDailyCompletion(first, 'u1', 'exam', 't1', new Date('2026-12-01T11:00:00.000Z'));
  assert.equal(duplicate.today.completedKeys.length, 1);
  assert.equal(duplicate.streak.current, 1);
  const next = qualifyDailyCompletion(duplicate, 'u1', 'lesson', 'l1', new Date('2026-12-02T10:00:00.000Z'));
  assert.equal(next.streak.current, 2);
  assert.equal(next.streak.longest, 2);
});

test('resets after a missed day and computes expired streaks as zero', () => {
  const first = qualifyDailyCompletion(undefined, 'u1', 'lesson', 'l1', new Date('2026-12-01T10:00:00.000Z'));
  const afterGap = qualifyDailyCompletion(first, 'u1', 'exam', 't1', new Date('2026-12-03T10:00:00.000Z'));
  assert.equal(afterGap.streak.current, 1);
  assert.equal(afterGap.streak.longest, 1);
  assert.equal(currentStreak(afterGap, new Date('2026-12-05T10:00:00.000Z')), 0);
});

test('returns daily goal status for the current time zone day', () => {
  const stats = qualifyDailyCompletion(undefined, 'u1', 'exam', 't1', new Date('2026-12-02T10:00:00.000Z'));
  assert.equal(dailyGoalStatus(stats, new Date('2026-12-02T11:00:00.000Z')).qualifiedToday, true);
});
