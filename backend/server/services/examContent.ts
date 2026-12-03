import type { CatalogBase, ExamContentDoc, ExamDoc, ExamItem } from '@tiengduc/api-contracts';
import type { AnswerKeysDoc } from '../models/content.js';
import { signedAudioUrl } from './audio.js';
import { getCatalogItem, readDocument } from './catalogCache.js';
import { getVocabEntries } from './vocabIndex.js';

type JsonRecord = Record<string, unknown>;

export function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function timestampString(value: unknown, fallback = new Date().toISOString()): string {
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (isRecord(value) && typeof value.toDate === 'function') {
    const date = (value.toDate as () => Date)();
    return date.toISOString();
  }
  return fallback;
}

export function asExam(value: CatalogBase): ExamDoc {
  return value as ExamDoc;
}

export async function loadExam(examId: string): Promise<ExamDoc | undefined> {
  const value = await getCatalogItem('exam', examId);
  return value ? asExam(value) : undefined;
}

export async function loadExamBundle(examId: string) {
  const [exam, content, keys] = await Promise.all([
    loadExam(examId),
    readDocument('exam_content', examId),
    readDocument('exam_keys', examId),
  ]);
  if (!exam || !content) return undefined;
  return {
    exam,
    content: content as ExamContentDoc,
    keys: (keys ?? { contentId: examId, version: exam.version, keys: {} }) as AnswerKeysDoc,
  };
}

export async function responseParts(
  examId: string,
  content: ExamContentDoc,
  durationSeconds: number
): Promise<ExamContentDoc> {
  const expiresAt = Date.now() + Math.max(durationSeconds, 60) * 1000 + 15 * 60 * 1000;
  return {
    ...content,
    parts: await Promise.all(content.parts.map(async (part) => ({
      ...part,
      stimuli: await Promise.all(part.stimuli.map(async (stimulus) => {
        if (stimulus.type !== 'audio') return stimulus;
        return {
          ...stimulus,
          url: await signedAudioUrl(stimulus.url, expiresAt),
        };
      })),
    }))),
  };
}

export async function glossaryFor(ids: string[]) {
  if (!ids.length) return {};
  const wanted = new Set(ids);
  const entries = await getVocabEntries();
  return Object.fromEntries(
    entries.filter((entry) => wanted.has(entry.id)).map((entry) => [entry.id, entry])
  );
}

export function allItems(content: ExamContentDoc): ExamItem[] {
  return content.parts.flatMap((part) => part.items);
}

export function answersFrom(value: unknown): Record<string, string> | undefined {
  if (!isRecord(value)) return undefined;
  const result: Record<string, string> = {};
  for (const [key, answer] of Object.entries(value)) {
    if (typeof answer !== 'string') return undefined;
    result[key] = answer;
  }
  return result;
}
