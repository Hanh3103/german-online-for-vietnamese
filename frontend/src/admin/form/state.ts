import type {
  CatalogBase,
  ChoiceOption,
  ExamDoc,
  ExamItem,
  ExamPart,
  LessonBlock,
  LessonDoc,
  LocalizedText,
  Stimulus,
  TipDoc,
} from '@tiengduc/api-contracts';
import type {
  AdminAnswerKeysDoc,
  AdminExamBundle,
  AdminLessonBundle,
  AdminTipBundle,
  PreviewKey,
} from '../types';

export interface RubricCriterion {
  id: string;
  label: string;
  maxPoints: number;
}

export interface RubricForm {
  id: string;
  criteria: RubricCriterion[];
}

interface FormBase {
  keys: Record<string, PreviewKey>;
  transcripts: Record<string, { body: string; vocabIds?: string[] }>;
  rubrics: Record<string, RubricForm>;
}

export interface ExamFormState extends FormBase {
  catalog: ExamDoc;
  parts: ExamPart[];
}

export interface LessonFormState extends FormBase {
  catalog: LessonDoc;
  blocks: LessonBlock[];
}

export interface TipFormState extends FormBase {
  catalog: TipDoc;
  blocks: LessonBlock[];
}

// ── Empty templates ───────────────────────────────────────────────────────────

export function emptyPart(number: number): ExamPart {
  return {
    id: `part-${number}`,
    number,
    title: '',
    instructions: '',
    stimuli: [],
    items: [],
  };
}

export function emptyExamForm(): ExamFormState {
  return {
    catalog: {
      id: 'new-exam',
      kind: 'exam',
      level: 'b1',
      title: '',
      availableModes: ['timed', 'practice'],
      defaultMode: 'timed',
      isPublished: false,
      version: 1,
      skill: 'lesen',
      provider: 'goethe',
      isProOnly: false,
      timing: { durationMinutes: 20, allowPause: true, navigation: 'free' },
      grading: { method: 'auto', passingPercentage: 60, maxScore: 0 },
      stats: { partCount: 0, itemCount: 0, itemTypeCounts: {}, vocabCount: 0 },
    },
    parts: [emptyPart(1)],
    keys: {},
    transcripts: {},
    rubrics: {},
  };
}

export function emptyLessonForm(): LessonFormState {
  return {
    catalog: {
      id: 'new-lesson',
      kind: 'lesson',
      level: 'b1',
      title: '',
      availableModes: ['practice'],
      defaultMode: "practice",
      isProOnly: false,
      isPublished: false,
      version: 1,
      skill: 'lesen',
      track: 'practice',
      theme: '',
      estimatedMinutes: 10,
      stats: { blockCount: 0, exerciseCount: 0, vocabCount: 0 },
    },
    blocks: [{ id: 'block-1', type: 'text', body: { vi: '' }, format: 'markdown' }],
    keys: {},
    transcripts: {},
    rubrics: {},
  };
}

export function emptyTipForm(): TipFormState {
  return {
    catalog: {
      id: 'new-tip',
      kind: 'tip',
      level: 'b1',
      title: '',
      availableModes: ['practice'],
      defaultMode: 'practice',
      isProOnly: false,
      isPublished: false,
      version: 1,
      skill: 'lesen',
      estimatedMinutes: 3,
      stats: { blockCount: 0, exerciseCount: 0, vocabCount: 0 },
    },
    blocks: [{ id: 'block-1', type: 'text', body: { vi: '' }, format: 'markdown' }],
    keys: {},
    transcripts: {},
    rubrics: {},
  };
}

// ── Loading an existing bundle into the form ──────────────────────────────────

export function examFormFromBundle(bundle: AdminExamBundle): ExamFormState {
  return {
    catalog: structuredClone(bundle.catalog),
    parts: structuredClone(bundle.content.parts),
    keys: structuredClone(bundle.keys.keys),
    transcripts: structuredClone(bundle.keys.transcripts ?? {}),
    rubrics: structuredClone((bundle.keys.rubrics ?? {}) as Record<string, RubricForm>),
  };
}

export function lessonFormFromBundle(bundle: AdminLessonBundle): LessonFormState {
  return {
    catalog: structuredClone(bundle.catalog),
    blocks: structuredClone(bundle.content.blocks),
    keys: structuredClone(bundle.keys.keys),
    transcripts: structuredClone(bundle.keys.transcripts ?? {}),
    rubrics: structuredClone((bundle.keys.rubrics ?? {}) as Record<string, RubricForm>),
  };
}

export function tipFormFromBundle(bundle: AdminTipBundle): TipFormState {
  return {
    catalog: structuredClone(bundle.catalog),
    blocks: structuredClone(bundle.content.blocks),
    keys: structuredClone(bundle.keys.keys),
    transcripts: structuredClone(bundle.keys.transcripts ?? {}),
    rubrics: structuredClone((bundle.keys.rubrics ?? {}) as Record<string, RubricForm>),
  };
}

// ── Cleaning helpers ──────────────────────────────────────────────────────────

function cleanStrings(values: string[]): string[] {
  return values.map((value) => value.trim()).filter(Boolean);
}

function cleanLocalized(value: LocalizedText): LocalizedText {
  return {
    vi: typeof value.vi === 'string' ? value.vi : '',
    ...(value.en?.trim() ? { en: value.en } : {}),
    ...(value.de?.trim() ? { de: value.de } : {}),
  };
}

function cleanOptions(options: ChoiceOption[]): ChoiceOption[] {
  return options.map((option) => ({
    id: option.id.trim(),
    label: option.label,
    text: option.text,
  }));
}

export function cleanStimulus(stimulus: Stimulus): Stimulus {
  switch (stimulus.type) {
    case 'text':
      return {
        id: stimulus.id.trim(),
        type: 'text',
        ...(stimulus.title?.trim() ? { title: stimulus.title } : {}),
        body: stimulus.body,
        format: stimulus.format,
        ...(cleanStrings(stimulus.vocabIds ?? []).length
          ? { vocabIds: cleanStrings(stimulus.vocabIds ?? []) }
          : {}),
      };
    case 'audio':
      return {
        id: stimulus.id.trim(),
        type: 'audio',
        url: stimulus.url,
        durationSeconds: stimulus.durationSeconds,
        maxPlays: stimulus.maxPlays,
      };
    case 'image':
      return { id: stimulus.id.trim(), type: 'image', url: stimulus.url, alt: stimulus.alt };
  }
}

export function cleanItem(item: ExamItem): ExamItem {
  const base = {
    id: item.id.trim(),
    number: item.number,
    prompt: item.prompt,
    points: item.points,
    ...(item.stimulusId?.trim() ? { stimulusId: item.stimulusId.trim() } : {}),
  };

  switch (item.type) {
    case 'multiple-choice':
      return { ...base, type: 'multiple-choice', options: cleanOptions(item.options) };
    case 'true-false':
      return { ...base, type: 'true-false' };
    case 'matching':
      return { ...base, type: 'matching', poolId: item.poolId.trim() };
    case 'fill-in':
      return {
        ...base,
        type: 'fill-in',
        ...(item.placeholder?.trim() ? { placeholder: item.placeholder } : {}),
      };
    case 'writing':
      return {
        ...base,
        type: 'writing',
        taskKind: item.taskKind,
        minWords: item.minWords,
        maxWords: item.maxWords,
        contentPoints: cleanStrings(item.contentPoints),
      };
    case 'speaking':
      return {
        ...base,
        type: 'speaking',
        taskKind: item.taskKind,
        prepSeconds: item.prepSeconds,
        responseSeconds: item.responseSeconds,
      };
  }
}

function cleanPart(part: ExamPart): ExamPart {
  const pacing =
    part.pacing && (part.pacing.prepSeconds > 0 || part.pacing.answerSeconds > 0)
      ? { pacing: part.pacing }
      : {};
  const optionPools =
    part.optionPools && Object.keys(part.optionPools).length
      ? {
          optionPools: Object.fromEntries(
            Object.entries(part.optionPools)
              .filter(([key]) => key.trim())
              .map(([key, options]) => [key.trim(), cleanOptions(options)])
          ),
        }
      : {};

  return {
    id: part.id.trim(),
    number: part.number,
    title: part.title,
    instructions: part.instructions,
    stimuli: part.stimuli.map(cleanStimulus),
    items: part.items.map(cleanItem),
    ...pacing,
    ...optionPools,
  };
}

function cleanBlock(block: LessonBlock): LessonBlock {
  switch (block.type) {
    case 'text':
      return { id: block.id.trim(), type: 'text', body: cleanLocalized(block.body), format: 'markdown' };
    case 'tip':
      return { id: block.id.trim(), type: 'tip', body: cleanLocalized(block.body) };
    case 'vocab':
      return { id: block.id.trim(), type: 'vocab', entryIds: cleanStrings(block.entryIds) };
    case 'media':
      return { id: block.id.trim(), type: 'media', stimulus: cleanStimulus(block.stimulus) };
    case 'exercise':
      return {
        id: block.id.trim(),
        type: 'exercise',
        stimuli: (block.stimuli ?? []).map(cleanStimulus),
        items: block.items.map(cleanItem),
      };
  }
}

// ── Catalog builders ──────────────────────────────────────────────────────────

function cleanCatalogBase(catalog: CatalogBase): CatalogBase {
  return {
    id: catalog.id.trim(),
    kind: catalog.kind,
    level: catalog.level,
    title: catalog.title,
    availableModes: catalog.availableModes,
    defaultMode: catalog.defaultMode,
    isProOnly: catalog.isProOnly,
    isPublished: catalog.isPublished,
    version: catalog.version,
  };
}

function buildKeys(
  contentId: string,
  version: number,
  keys: Record<string, PreviewKey>,
  transcripts: Record<string, { body: string; vocabIds?: string[] }>,
  rubrics: Record<string, RubricForm>
): AdminAnswerKeysDoc {
  const cleanedKeys: Record<string, PreviewKey> = {};

  for (const [id, key] of Object.entries(keys)) {
    const itemId = id.trim();
    if (!itemId) continue;

    const answer =
      key.answer.kind === 'choice'
        ? { kind: 'choice' as const, optionId: key.answer.optionId.trim() }
        : key.answer.kind === 'text'
          ? { kind: 'text' as const, accepted: cleanStrings(key.answer.accepted) }
          : { kind: 'rubric' as const, rubricId: key.answer.rubricId.trim() };

    const explanation = key.explanation ? cleanLocalized(key.explanation) : undefined;
    const hasExplanation =
      !!explanation && !!(explanation.vi || explanation.en || explanation.de);
    const evidence =
      key.evidence && key.evidence.stimulusId.trim() && key.evidence.quote.trim()
        ? { stimulusId: key.evidence.stimulusId.trim(), quote: key.evidence.quote }
        : undefined;

    cleanedKeys[itemId] = {
      answer,
      ...(hasExplanation ? { explanation } : {}),
      ...(evidence ? { evidence } : {}),
    };
  }

  const cleanedTranscripts: Record<string, { body: string; vocabIds?: string[] }> = {};
  for (const [stimulusId, transcript] of Object.entries(transcripts)) {
    const id = stimulusId.trim();
    if (!id || !transcript.body.trim()) continue;
    cleanedTranscripts[id] = {
      body: transcript.body,
      ...(cleanStrings(transcript.vocabIds ?? []).length
        ? { vocabIds: cleanStrings(transcript.vocabIds ?? []) }
        : {}),
    };
  }

  const cleanedRubrics: Record<string, unknown> = {};
  for (const [rubricId, rubric] of Object.entries(rubrics)) {
    const id = rubric.id.trim() || rubricId.trim();
    if (!id) continue;
    const criteria = rubric.criteria
      .filter((criterion) => criterion.id.trim() || criterion.label.trim())
      .map((criterion) => ({
        id: criterion.id.trim(),
        label: criterion.label,
        maxPoints: criterion.maxPoints,
      }));
    if (!criteria.length) continue;
    cleanedRubrics[id] = { id, criteria };
  }

  return {
    contentId,
    version,
    keys: cleanedKeys,
    ...(Object.keys(cleanedTranscripts).length ? { transcripts: cleanedTranscripts } : {}),
    ...(Object.keys(cleanedRubrics).length ? { rubrics: cleanedRubrics } : {}),
  };
}

export function buildExamBundle(form: ExamFormState): AdminExamBundle {
  const base = cleanCatalogBase(form.catalog);
  const catalog: ExamDoc = {
    ...base,
    kind: 'exam',
    skill: form.catalog.skill,
    provider: form.catalog.provider,
    timing: form.catalog.timing,
    grading: {
      method: form.catalog.grading.method,
      passingPercentage: form.catalog.grading.passingPercentage,
      maxScore: form.catalog.grading.maxScore,
      ...(form.catalog.grading.targetScore !== undefined
        ? { targetScore: form.catalog.grading.targetScore }
        : {}),
    },
    stats: form.catalog.stats,
  };

  return {
    catalog,
    content: {
      examId: catalog.id,
      version: catalog.version,
      parts: form.parts.map(cleanPart),
    },
    keys: buildKeys(catalog.id, catalog.version, form.keys, form.transcripts, form.rubrics),
  };
}

export function buildLessonBundle(form: LessonFormState): AdminLessonBundle {
  const base = cleanCatalogBase(form.catalog);
  const catalog: LessonDoc = {
    ...base,
    kind: 'lesson',
    theme: form.catalog.theme.trim(),
    ...(form.catalog.skill ? { skill: form.catalog.skill } : {}),
    track: form.catalog.track,
    estimatedMinutes: form.catalog.estimatedMinutes,
    stats: form.catalog.stats,
  };

  return {
    catalog,
    content: {
      lessonId: catalog.id,
      version: catalog.version,
      blocks: form.blocks.map(cleanBlock),
    },
    keys: buildKeys(catalog.id, catalog.version, form.keys, form.transcripts, form.rubrics),
  };
}

export function buildTipBundle(form: TipFormState): AdminTipBundle {
  const base = cleanCatalogBase(form.catalog);
  const catalog: TipDoc = {
    ...base,
    kind: 'tip',
    ...(form.catalog.skill ? { skill: form.catalog.skill } : {}),
    estimatedMinutes: form.catalog.estimatedMinutes,
    stats: form.catalog.stats,
  };

  return {
    catalog,
    content: {
      tipId: catalog.id,
      version: catalog.version,
      blocks: form.blocks.map(cleanBlock),
    },
    keys: buildKeys(catalog.id, catalog.version, form.keys, form.transcripts, form.rubrics),
  };
}

// ── Key defaults ──────────────────────────────────────────────────────────────

export function defaultKeyForItem(item: ExamItem): PreviewKey {
  if (item.type === 'multiple-choice') {
    return { answer: { kind: 'choice', optionId: item.options[0]?.id ?? '' } };
  }
  if (item.type === 'true-false') {
    return { answer: { kind: 'choice', optionId: 'true' } };
  }
  if (item.type === 'matching') {
    return { answer: { kind: 'choice', optionId: '' } };
  }
  if (item.type === 'writing' || item.type === 'speaking') {
    return { answer: { kind: 'rubric', rubricId: '' } };
  }
  return { answer: { kind: 'text', accepted: [] } };
}
