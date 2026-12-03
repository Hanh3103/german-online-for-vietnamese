import type { ContentKind } from '@tiengduc/api-contracts';
import type { UserStatsDoc } from '../models/content.js';

const defaultStats = (userId: string, timeZone: string, day: string, now: Date): UserStatsDoc => ({
  userId,
  timeZone,
  dailyGoal: { count: 1, countsFrom: ['test', 'lesson'] },
  today: { day, completedKeys: [] },
  streak: { current: 0, longest: 0 },
  updatedAt: now.toISOString(),
});

export function dayInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function previousDay(day: string): string {
  const value = new Date(`${day}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
}

export function qualifyDailyCompletion(
  existing: UserStatsDoc | undefined,
  userId: string,
  kind: ContentKind,
  contentId: string,
  now = new Date(),
  preferredTimeZone = 'Asia/Ho_Chi_Minh'
): UserStatsDoc {
  const timeZone = existing?.timeZone ?? preferredTimeZone;
  let day: string;
  try {
    day = dayInTimeZone(now, timeZone);
  } catch {
    throw new Error(`Invalid user time zone: ${timeZone}`);
  }
  const current = existing ?? defaultStats(userId, timeZone, day, now);
  const today = current.today.day === day
    ? [...current.today.completedKeys]
    : [];
  const key = `${kind}_${contentId}`;
  if (current.dailyGoal.countsFrom.includes(kind) && !today.includes(key)) {
    today.push(key);
  }

  let streak = { ...current.streak };
  if (
    today.length >= current.dailyGoal.count &&
    streak.lastQualifiedDay !== day
  ) {
    streak = {
      current:
        streak.lastQualifiedDay === previousDay(day)
          ? streak.current + 1
          : 1,
      longest: Math.max(streak.longest, streak.current === 0 ? 1 :
        streak.lastQualifiedDay === previousDay(day) ? streak.current + 1 : 1),
      lastQualifiedDay: day,
    };
  }

  return {
    ...current,
    timeZone,
    today: { day, completedKeys: today },
    streak,
    updatedAt: now.toISOString(),
  };
}

export function currentStreak(stats: UserStatsDoc | undefined, now = new Date()): number {
  if (!stats?.streak.lastQualifiedDay) return 0;
  const today = dayInTimeZone(now, stats.timeZone);
  const yesterday = previousDay(today);
  return stats.streak.lastQualifiedDay === today || stats.streak.lastQualifiedDay === yesterday
    ? stats.streak.current
    : 0;
}

export function dailyGoalStatus(stats: UserStatsDoc | undefined, now = new Date()) {
  if (!stats) {
    return { remainingToday: 1, qualifiedToday: false, atRisk: false };
  }
  const today = dayInTimeZone(now, stats.timeZone);
  const completed = stats.today.day === today ? stats.today.completedKeys.length : 0;
  const remainingToday = Math.max(0, stats.dailyGoal.count - completed);
  const qualifiedToday = stats.streak.lastQualifiedDay === today;
  const streak = currentStreak(stats, now);
  return { remainingToday, qualifiedToday, atRisk: streak > 0 && !qualifiedToday };
}
