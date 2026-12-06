import type {
  CatalogBase,
  ContentKind,
  ContentMode,
  LessonDoc,
  TipDoc,
  ExamContentDoc,
  ExamDoc,
} from '@tiengduc/api-contracts';
import type { AnswerKeysDoc, LessonContentDoc, TipContentDoc } from '../models/content.js';

export class ContentValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentValidationError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ContentValidationError(`${field} must be a non-empty string`);
  }
  return value.trim();
}

function integer(value: unknown, field: string, min = 0): number {
  if (!Number.isInteger(value) || (value as number) < min) {
    throw new ContentValidationError(`${field} must be an integer >= ${min}`);
  }
  return value as number;
}

function modes(value: unknown, kind: ContentKind): ContentMode[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ContentValidationError('availableModes must be a non-empty array');
  }
  const result = value.map((mode) => {
    if (mode !== 'timed' && mode !== 'practice') {
      throw new ContentValidationError('availableModes contains an unsupported mode');
    }
    return mode;
  });
  if (new Set(result).size !== result.length) {
    throw new ContentValidationError('availableModes must not contain duplicates');
  }
  if ((kind === 'lesson' || kind === 'tip') && (result.length !== 1 || result[0] !== 'practice')) {
    throw new ContentValidationError('Lessons and tips must only allow practice mode');
  }
  return result;
}

function validateCatalogBase(input: Record<string, unknown>, kind: ContentKind): CatalogBase {
  if (input.kind !== kind) throw new ContentValidationError(`kind must be ${kind}`);
  if (isRecord(input.cover) && 'theme' in input.cover) {
    throw new ContentValidationError('theme must be a top-level lesson field');
  }
  const level = requiredString(input.level, 'level');
  if (!['a1', 'a2', 'b1', 'b2', 'c1'].includes(level)) {
    throw new ContentValidationError('level is unsupported');
  }
  if (!isRecord(input.description) || typeof input.description.vi !== 'string') {
    throw new ContentValidationError('description.vi must be a string');
  }
  const availableModes = modes(input.availableModes, kind);
  if (!availableModes.includes(input.defaultMode as ContentMode)) {
    throw new ContentValidationError('availableModes must include defaultMode');
  }
  if (typeof input.isProOnly !== 'boolean' || typeof input.isPublished !== 'boolean') {
    throw new ContentValidationError('isProOnly and isPublished must be booleans');
  }
  const version = integer(input.version, 'version', 1);
  return {
    id: requiredString(input.id, 'id'),
    kind,
    level: level as CatalogBase['level'],
    title: requiredString(input.title, 'title'),
    description: input.description as CatalogBase['description'],
    ...(isRecord(input.cardNote) ? { cardNote: input.cardNote as CatalogBase['cardNote'] } : {}),
    ...(isRecord(input.cover) ? { cover: input.cover as CatalogBase['cover'] } : {}),
    availableModes,
    defaultMode: input.defaultMode as ContentMode,
    isProOnly: input.isProOnly,
    isPublished: input.isPublished,
    version,
  };
}

function isItem(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  return typeof value.id === 'string' &&
    typeof value.type === 'string' &&
    typeof value.number === 'number' &&
    typeof value.prompt === 'string' &&
    typeof value.points === 'number' &&
    Number.isFinite(value.points) &&
    value.points >= 0;
}

export function deriveExamStats(content: ExamContentDoc, vocabIds = new Set<string>()) {
  const items = content.parts.flatMap((part) => part.items);
  const itemTypeCounts: Record<string, number> = {};
  const audio = content.parts.flatMap((part) => part.stimuli).filter((stimulus) => stimulus.type === 'audio');
  for (const item of items) itemTypeCounts[item.type] = (itemTypeCounts[item.type] ?? 0) + 1;
  return {
    partCount: content.parts.length,
    itemCount: items.length,
    itemTypeCounts,
    vocabCount: vocabIds.size,
    ...(audio.length
      ? {
          audio: {
            fileCount: audio.length,
            totalSeconds: audio.reduce((total, item) => total + item.durationSeconds, 0),
            playsRange: [
              Math.min(...audio.map((item) => item.maxPlays)),
              Math.max(...audio.map((item) => item.maxPlays)),
            ] as [number, number],
          },
        }
      : {}),
  };
}

export function validateExamBundle(input: unknown): {
  catalog: ExamDoc;
  content: ExamContentDoc;
  keys: AnswerKeysDoc;
} {
  if (!isRecord(input) || !isRecord(input.catalog) || !isRecord(input.content) || !isRecord(input.keys)) {
    throw new ContentValidationError('Body must contain catalog, content, and keys objects');
  }
  const base = validateCatalogBase(input.catalog, 'exam');
  const catalogInput = input.catalog;
  if ('theme' in catalogInput) {
    throw new ContentValidationError('theme is only supported for lessons');
  }
  const skill = requiredString(catalogInput.skill, 'skill');
  const provider = requiredString(catalogInput.provider, 'provider');
  if (!['lesen', 'hoeren', 'schreiben', 'sprechen'].includes(skill)) {
    throw new ContentValidationError('skill is unsupported');
  }
  if (!['goethe', 'telc', 'oesd', 'testdaf'].includes(provider)) {
    throw new ContentValidationError('provider is unsupported');
  }
  const timing = catalogInput.timing;
  if (!isRecord(timing)) throw new ContentValidationError('timing is required');
  const grading = catalogInput.grading;
  if (!isRecord(grading)) throw new ContentValidationError('grading is required');
  const content = input.content as unknown as ExamContentDoc;
  const keys = input.keys as unknown as AnswerKeysDoc;
  if (content.examId !== base.id || content.version !== base.version || !Array.isArray(content.parts)) {
    throw new ContentValidationError('content id/version must match the catalog');
  }
  if (keys.contentId !== base.id || keys.version !== base.version || !isRecord(keys.keys)) {
    throw new ContentValidationError('keys id/version must match the catalog');
  }
  const seenIds = new Set<string>();
  const seenItems = new Set<string>();
  for (const [partIndex, partValue] of content.parts.entries()) {
    if (!isRecord(partValue) || !Array.isArray(partValue.stimuli) || !Array.isArray(partValue.items)) {
      throw new ContentValidationError(`parts[${partIndex}] must include stimuli and items arrays`);
    }
    for (const stimulus of partValue.stimuli) {
      if (!isRecord(stimulus) || typeof stimulus.id !== 'string' || seenIds.has(stimulus.id)) {
        throw new ContentValidationError('stimulus ids must be unique');
      }
      seenIds.add(stimulus.id);
    }
    for (const itemValue of partValue.items) {
      if (!isItem(itemValue) || seenItems.has(itemValue.id)) {
        throw new ContentValidationError('item ids must be unique and items must have valid fields');
      }
      seenItems.add(itemValue.id);
      if (itemValue.stimulusId && !seenIds.has(String(itemValue.stimulusId))) {
        throw new ContentValidationError(`Item ${itemValue.id} references an unknown stimulus`);
      }
      if (catalogInput.isPublished && !keys.keys[itemValue.id]) {
        throw new ContentValidationError(`Published item ${itemValue.id} has no answer key`);
      }
    }
  }
  const maxScore = content.parts.flatMap((part) => part.items).reduce((sum, item) => sum + item.points, 0);
  const targetScore = grading.targetScore;
  if (targetScore !== undefined && (typeof targetScore !== 'number' || targetScore > maxScore || targetScore < 0)) {
    throw new ContentValidationError('targetScore must be between zero and maxScore');
  }
  const passingPercentage = grading.passingPercentage;
  if (typeof passingPercentage !== 'number' || passingPercentage < 1 || passingPercentage > 100) {
    throw new ContentValidationError('passingPercentage must be between 1 and 100');
  }
  const durationMinutes = integer(timing.durationMinutes, 'timing.durationMinutes', 1);
  const format = requiredString(catalogInput.format, 'format');
  if (!['full-simulation', 'section-practice', 'mini-test'].includes(format)) {
    throw new ContentValidationError('format is unsupported');
  }
  const exam = {
    ...base,
    kind: 'exam' as const,
    skill: skill as ExamDoc['skill'],
    provider: provider as ExamDoc['provider'],
    examNumber: integer(catalogInput.examNumber, 'examNumber', 1),
    ...(typeof catalogInput.setId === 'string' ? { setId: catalogInput.setId } : {}),
    format: format as ExamDoc['format'],
    timing: {
      kind: requiredString(timing.kind, 'timing.kind') as ExamDoc['timing']['kind'],
      durationMinutes,
      allowPause: timing.allowPause === true,
      navigation: timing.navigation === 'sequential' ? 'sequential' as const : 'free' as const,
    },
    grading: {
      method: (['auto', 'ai', 'hybrid'].includes(String(grading.method)) ? grading.method : 'auto') as ExamDoc['grading']['method'],
      passingPercentage,
      maxScore,
      ...(targetScore !== undefined ? { targetScore } : {}),
    },
    stats: deriveExamStats(content),
  } satisfies ExamDoc;
  if (catalogInput.isPublished && content.parts.length === 0) {
    throw new ContentValidationError('Published exams require at least one part');
  }
  return { catalog: exam, content, keys };
}

export function validateLessonBundle(input: unknown): {
  catalog: LessonDoc;
  content: LessonContentDoc;
  keys: AnswerKeysDoc;
} {
  if (!isRecord(input) || !isRecord(input.catalog) || !isRecord(input.content) || !isRecord(input.keys)) {
    throw new ContentValidationError('Body must contain catalog, content, and keys objects');
  }
  const base = validateCatalogBase(input.catalog, 'lesson');
  const catalogInput = input.catalog;
  const content = input.content as unknown as LessonContentDoc;
  const keys = input.keys as unknown as AnswerKeysDoc;
  if (content.lessonId !== base.id || content.version !== base.version || !Array.isArray(content.blocks)) {
    throw new ContentValidationError('lesson content id/version must match the catalog');
  }
  if (keys.contentId !== base.id || keys.version !== base.version || !isRecord(keys.keys)) {
    throw new ContentValidationError('lesson keys id/version must match the catalog');
  }
  const track = requiredString(catalogInput.track, 'track');
  if (!['practice', 'vocabulary', 'grammar', 'culture'].includes(track)) {
    throw new ContentValidationError('track is unsupported');
  }
  const theme = catalogInput.theme === undefined
    ? undefined
    : requiredString(catalogInput.theme, 'theme');
  const blocks = content.blocks;
  const blockIds = new Set<string>();
  let exercises = 0;
  const itemIds = new Set<string>();
  for (const block of blocks) {
    if (!isRecord(block) || typeof block.id !== 'string' || blockIds.has(block.id)) {
      throw new ContentValidationError('lesson block ids must be unique');
    }
    blockIds.add(block.id);
    if (block.type === 'exercise') {
      exercises++;
      if (!Array.isArray(block.items)) throw new ContentValidationError('exercise blocks require items');
      for (const item of block.items) {
        if (!isItem(item) || itemIds.has(item.id)) {
          throw new ContentValidationError('lesson exercise items must have unique valid ids');
        }
        itemIds.add(item.id);
        if (catalogInput.isPublished && !keys.keys[item.id]) {
          throw new ContentValidationError(`Published lesson exercise ${item.id} has no answer key`);
        }
      }
    }
  }
  return {
    catalog: {
      ...base,
      kind: 'lesson',
      ...(theme ? { theme } : {}),
      ...(catalogInput.skill ? { skill: catalogInput.skill as LessonDoc['skill'] } : {}),
      track: track as LessonDoc['track'],
      order: integer(catalogInput.order, 'order'),
      ...(typeof catalogInput.unitId === 'string' ? { unitId: catalogInput.unitId } : {}),
      estimatedMinutes: integer(catalogInput.estimatedMinutes, 'estimatedMinutes', 1),
      stats: {
        blockCount: blocks.length,
        exerciseCount: exercises,
        vocabCount: blocks.reduce(
          (total, block) => total + (isRecord(block) && block.type === 'vocab' && Array.isArray(block.entryIds) ? block.entryIds.length : 0),
          0
        ),
      },
    },
    content,
    keys,
  };
}

export function validateTipBundle(input: unknown): {
  catalog: TipDoc;
  content: TipContentDoc;
  keys: AnswerKeysDoc;
} {
  if (!isRecord(input) || !isRecord(input.catalog) || !isRecord(input.content) || !isRecord(input.keys)) {
    throw new ContentValidationError('Body must contain catalog, content, and keys objects');
  }
  const base = validateCatalogBase(input.catalog, 'tip');
  const catalogInput = input.catalog;
  const content = input.content as unknown as TipContentDoc;
  const keys = input.keys as unknown as AnswerKeysDoc;
  if (content.tipId !== base.id || content.version !== base.version || !Array.isArray(content.blocks)) {
    throw new ContentValidationError('tip content id/version must match the catalog');
  }
  if (keys.contentId !== base.id || keys.version !== base.version || !isRecord(keys.keys)) {
    throw new ContentValidationError('tip keys id/version must match the catalog');
  }
  const theme = catalogInput.theme === undefined
    ? undefined
    : requiredString(catalogInput.theme, 'theme');
  const blocks = content.blocks;
  const blockIds = new Set<string>();
  let exercises = 0;
  const itemIds = new Set<string>();
  for (const block of blocks) {
    if (!isRecord(block) || typeof block.id !== 'string' || blockIds.has(block.id)) {
      throw new ContentValidationError('tip block ids must be unique');
    }
    blockIds.add(block.id);
    if (block.type === 'exercise') {
      exercises++;
      if (!Array.isArray(block.items)) throw new ContentValidationError('exercise blocks require items');
      for (const item of block.items) {
        if (!isItem(item) || itemIds.has(item.id)) {
          throw new ContentValidationError('tip exercise items must have unique valid ids');
        }
        itemIds.add(item.id);
        if (catalogInput.isPublished && !keys.keys[item.id]) {
          throw new ContentValidationError(`Published tip exercise ${item.id} has no answer key`);
        }
      }
    }
  }
  return {
    catalog: {
      ...base,
      kind: 'tip',
      ...(theme ? { theme } : {}),
      ...(catalogInput.skill ? { skill: catalogInput.skill as TipDoc['skill'] } : {}),
      order: integer(catalogInput.order, 'order'),
      estimatedMinutes: integer(catalogInput.estimatedMinutes, 'estimatedMinutes', 1),
      stats: {
        blockCount: blocks.length,
        exerciseCount: exercises,
        vocabCount: blocks.reduce(
          (total, block) => total + (isRecord(block) && block.type === 'vocab' && Array.isArray(block.entryIds) ? block.entryIds.length : 0),
          0
        ),
      },
    },
    content,
    keys,
  };
}
