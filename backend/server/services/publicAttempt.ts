export function withoutUserId<T extends { userId?: unknown }>(attempt: T): Omit<T, 'userId'> {
  const { userId: _userId, ...publicAttempt } = attempt;
  return publicAttempt;
}
