export type PublicIdEntity = 'user' | 'exam' | 'lesson' | 'tip';

const prefixes: Record<PublicIdEntity, string> = {
  user: 'U',
  exam: 'T',
  lesson: 'L',
  tip: 'P',
};

export function formatPublicId(entity: PublicIdEntity, number: number): string {
  if (!Number.isSafeInteger(number) || number < 1) {
    throw new Error('Public ID number must be a positive safe integer');
  }
  return `${prefixes[entity]}${number}`;
}

export function parsePublicId(entity: PublicIdEntity, value: string): number | undefined {
  const match = new RegExp(`^${prefixes[entity]}([1-9]\\d*)$`).exec(value);
  if (!match) return undefined;
  const number = Number(match[1]);
  return Number.isSafeInteger(number) ? number : undefined;
}
