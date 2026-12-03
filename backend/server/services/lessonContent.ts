import type { CatalogBase, LessonDoc } from '@tiengduc/api-contracts';
import type { AnswerKeysDoc, LessonContentDoc } from '../models/content.js';
import { getCatalogItem, readDocument } from './catalogCache.js';

export function asLesson(value: CatalogBase): LessonDoc {
  return value as LessonDoc;
}

export async function loadLesson(lessonId: string): Promise<LessonDoc | undefined> {
  const value = await getCatalogItem('lesson', lessonId);
  return value ? asLesson(value) : undefined;
}

export async function loadLessonBundle(lessonId: string) {
  const [lesson, content, keys] = await Promise.all([
    loadLesson(lessonId),
    readDocument('lesson_content', lessonId),
    readDocument('lesson_keys', lessonId),
  ]);
  if (!lesson || !content) return undefined;
  return {
    lesson,
    content: content as LessonContentDoc,
    keys: (keys ?? { contentId: lessonId, version: lesson.version, keys: {} }) as AnswerKeysDoc,
  };
}
