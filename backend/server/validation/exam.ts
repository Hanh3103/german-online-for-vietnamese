import type {
  ExamPart,
  ExamQuestion,
  ExamSkill,
  EvaluationCriterion,
  OpenResponseTask,
  ExamContentType,
  ExamDocument,
  ExamSourceType,
  ExamProvider,
} from '../../../frontend/src/types.js';

const skills = ['lesen', 'hoeren', 'schreiben', 'sprechen'] as const;
const themes = ['goethe', 'telc', 'oesd', 'testdaf'] as const;
const contentTypes = ['exam', 'practice'] as const;
const sourceTypes = ['official', 'magazine', 'custom'] as const;
const levels = ['a1', 'a2', 'b1', 'b2'] as const;
const questionTypes = ['multiple-choice', 'fill-in'] as const;

const editableFields = new Set([
  'contentType',
  'skill',
  'theme',
  'sourceType',
  'sourceName',
  'issue',
  'page',
  'title',
  'description',
  'level',
  'badge',
  'durationMinutes',
  'questionsCount',
  'passingPercentage',
  'targetScoreText',
  'isProOnly',
  'isPublished',
  'parts',
]);

export class ExamValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ExamValidationError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function omitUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => omitUndefined(item)) as T;
  }
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .map(([key, item]) => [key, omitUndefined(item)])
    ) as T;
  }
  return value;
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ExamValidationError(`${field} must be a non-empty string`);
  }
  return value.trim();
}

function optionalString(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') {
    throw new ExamValidationError(`${field} must be a string`);
  }
  return value.trim();
}

function enumValue<const T extends readonly string[]>(
  value: unknown,
  values: T,
  field: string
): T[number] {
  if (typeof value !== 'string' || !values.includes(value)) {
    throw new ExamValidationError(`${field} must be one of: ${values.join(', ')}`);
  }
  return value as T[number];
}

function optionalEnumValue<const T extends readonly string[]>(
  value: unknown,
  values: T,
  field: string
): T[number] | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return enumValue(value, values, field);
}

function optionalNonNegativeInteger(value: unknown, field: string): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (!Number.isInteger(value) || (value as number) < 0) {
    throw new ExamValidationError(`${field} must be a non-negative integer`);
  }
  return value as number;
}

function optionalArray(value: unknown, field: string): unknown[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) {
    throw new ExamValidationError(`${field} must be an array`);
  }
  return value;
}

function parseQuestion(value: unknown, partNumber: number, index: number, published: boolean): ExamQuestion {
  if (!isRecord(value)) {
    throw new ExamValidationError(`parts[${partNumber - 1}].questions[${index}] must be an object`);
  }

  const questionType = optionalEnumValue(value.questionType, questionTypes, 'questionType') ?? 'multiple-choice';
  const options = optionalArray(value.options, 'question.options')?.map((option, optionIndex) => {
        if (!isRecord(option)) {
          throw new ExamValidationError(`Question option ${optionIndex + 1} must be an object`);
        }
        return {
          id: requiredString(option.id, 'option.id'),
          label: requiredString(option.label, 'option.label'),
          text: requiredString(option.text, 'option.text'),
        };
      });
  const acceptedAnswers = optionalArray(value.acceptedAnswers, 'acceptedAnswers')?.map((answer) =>
    requiredString(answer, 'acceptedAnswers[]')
  );
  const wordBank = optionalArray(value.wordBank, 'wordBank')?.map((word) =>
    requiredString(word, 'wordBank[]')
  );
  const vocabHighlights = optionalArray(value.vocabHighlights, 'vocabHighlights')?.map((item) => {
    if (!isRecord(item)) {
      throw new ExamValidationError('vocabHighlights[] entries must be objects');
    }
    return {
      word: requiredString(item.word, 'vocabHighlights[].word'),
      meaning: requiredString(item.meaning, 'vocabHighlights[].meaning'),
    };
  });
  const number = optionalNonNegativeInteger(value.number, 'question.number') ?? index + 1;
  if (number < 1) {
    throw new ExamValidationError('question.number must be at least 1');
  }
  const question: ExamQuestion = {
    id: optionalString(value.id, 'question.id') ?? `p${partNumber}-q${index + 1}`,
    number,
    questionText: requiredString(value.questionText, 'question.questionText'),
    questionType,
    options,
    correctAnswerId: optionalString(value.correctAnswerId, 'question.correctAnswerId'),
    correctAnswerText: optionalString(value.correctAnswerText, 'question.correctAnswerText'),
    acceptedAnswers,
    wordBank,
    blankPlaceholder: optionalString(value.blankPlaceholder, 'question.blankPlaceholder'),
    explanation: optionalString(value.explanation, 'question.explanation') ?? '',
    highlightInText: optionalString(value.highlightInText, 'question.highlightInText'),
    vocabHighlights,
  };

  if (published) {
    if (questionType === 'multiple-choice') {
      if (!options || options.length < 2) {
        throw new ExamValidationError('Published multiple-choice questions require at least two options');
      }
      if (!question.correctAnswerId || !options.some((option) => option.id === question.correctAnswerId)) {
        throw new ExamValidationError('correctAnswerId must match one of the question option ids');
      }
    } else if (!question.correctAnswerText && !question.acceptedAnswers?.length) {
      throw new ExamValidationError('Published fill-in questions require a correct answer');
    }
  }

  return question;
}

function parseTasks(value: unknown, field: string): OpenResponseTask[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) {
    throw new ExamValidationError(`${field} must be an array`);
  }
  return value.map((task, index) => {
    if (!isRecord(task)) {
      throw new ExamValidationError(`${field}[${index}] must be an object`);
    }
    return {
      id: optionalString(task.id, `${field}[${index}].id`) ?? `${field}-${index + 1}`,
      prompt: requiredString(task.prompt, `${field}[${index}].prompt`),
      instructions: optionalString(task.instructions, `${field}[${index}].instructions`),
      preparationTimeSeconds: optionalNonNegativeInteger(
        task.preparationTimeSeconds,
        `${field}[${index}].preparationTimeSeconds`
      ),
      responseTimeSeconds: optionalNonNegativeInteger(
        task.responseTimeSeconds,
        `${field}[${index}].responseTimeSeconds`
      ),
      minimumWords: optionalNonNegativeInteger(task.minimumWords, `${field}[${index}].minimumWords`),
      maximumWords: optionalNonNegativeInteger(task.maximumWords, `${field}[${index}].maximumWords`),
    };
  });
}

function parseRubric(value: unknown): EvaluationCriterion[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) {
    throw new ExamValidationError('rubric must be an array');
  }
  return value.map((criterion, index) => {
    if (!isRecord(criterion)) {
      throw new ExamValidationError(`rubric[${index}] must be an object`);
    }
    const maxPoints = criterion.maxPoints;
    if (typeof maxPoints !== 'number' || !Number.isFinite(maxPoints) || maxPoints < 0) {
      throw new ExamValidationError(`rubric[${index}].maxPoints must be a non-negative number`);
    }
    return {
      id: optionalString(criterion.id, `rubric[${index}].id`) ?? `criterion-${index + 1}`,
      title: requiredString(criterion.title, `rubric[${index}].title`),
      description: optionalString(criterion.description, `rubric[${index}].description`) ?? '',
      maxPoints,
    };
  });
}

function parsePart(value: unknown, skill: ExamSkill, index: number, published: boolean): ExamPart {
  if (!isRecord(value)) {
    throw new ExamValidationError(`parts[${index}] must be an object`);
  }

  const partNumber = optionalNonNegativeInteger(value.partNumber, `parts[${index}].partNumber`) ?? index + 1;
  if (partNumber < 1) {
    throw new ExamValidationError(`parts[${index}].partNumber must be at least 1`);
  }
  const questions = optionalArray(value.questions, `parts[${index}].questions`)?.map((question, questionIndex) =>
        parseQuestion(question, partNumber, questionIndex, published)
      ) ?? [];
  const part: ExamPart = {
    partNumber,
    partTitle: optionalString(value.partTitle, `parts[${index}].partTitle`) ?? `Teil ${partNumber}`,
    instructions: optionalString(value.instructions, `parts[${index}].instructions`) ?? '',
    readingPassage: optionalString(value.readingPassage, `parts[${index}].readingPassage`),
    audioScript: optionalString(value.audioScript, `parts[${index}].audioScript`),
    audioUrl: optionalString(value.audioUrl, `parts[${index}].audioUrl`),
    audioStoragePath: optionalString(value.audioStoragePath, `parts[${index}].audioStoragePath`),
    questions,
    writingTasks: parseTasks(value.writingTasks, `parts[${index}].writingTasks`),
    speakingTasks: parseTasks(value.speakingTasks, `parts[${index}].speakingTasks`),
    responseGuidance: optionalString(value.responseGuidance, `parts[${index}].responseGuidance`),
    rubric: parseRubric(value.rubric),
  };

  if (!published) return part;

  if (skill === 'lesen') {
    requiredString(part.readingPassage, `parts[${index}].readingPassage`);
    if (!questions.length) {
      throw new ExamValidationError(`Published Lesen parts require at least one question`);
    }
  } else if (skill === 'hoeren') {
    if (!part.audioUrl && !part.audioStoragePath) {
      throw new ExamValidationError(`Published Hören parts require audioUrl or audioStoragePath`);
    }
    if (!questions.length) {
      throw new ExamValidationError(`Published Hören parts require at least one question`);
    }
  } else if (skill === 'schreiben' && !part.writingTasks?.length) {
    throw new ExamValidationError(`Published Schreiben parts require at least one writing task`);
  } else if (skill === 'sprechen' && !part.speakingTasks?.length) {
    throw new ExamValidationError(`Published Sprechen parts require at least one speaking task`);
  }

  return part;
}

export function validateExamDocument(input: unknown): ExamDocument {
  if (!isRecord(input)) {
    throw new ExamValidationError('Request body must be an object');
  }

  for (const field of Object.keys(input)) {
    if (!editableFields.has(field)) {
      throw new ExamValidationError(`${field} cannot be set by the client`);
    }
  }

  const contentType = enumValue(input.contentType, contentTypes, 'contentType') as ExamContentType;
  const skill = enumValue(input.skill, skills, 'skill') as ExamSkill;
  const level = enumValue(input.level, levels, 'level') as ExamDocument['level'];
  const published = input.isPublished === true;
  if (input.isPublished !== undefined && typeof input.isPublished !== 'boolean') {
    throw new ExamValidationError('isPublished must be a boolean');
  }
  if (input.isProOnly !== undefined && typeof input.isProOnly !== 'boolean') {
    throw new ExamValidationError('isProOnly must be a boolean');
  }

  if (input.parts !== undefined && !Array.isArray(input.parts)) {
    throw new ExamValidationError('parts must be an array');
  }
  const parts = (Array.isArray(input.parts) ? input.parts : []).map((part, index) =>
    parsePart(part, skill, index, published)
  );
  if (published && !parts.length) {
    throw new ExamValidationError('Published exams require at least one part');
  }

  const durationMinutes = optionalNonNegativeInteger(input.durationMinutes, 'durationMinutes');
  const passingPercentage = input.passingPercentage;
  if (
    passingPercentage !== undefined &&
    (typeof passingPercentage !== 'number' ||
      !Number.isFinite(passingPercentage) ||
      passingPercentage < 0 ||
      passingPercentage > 100)
  ) {
    throw new ExamValidationError('passingPercentage must be between 0 and 100');
  }

  const theme = optionalEnumValue(input.theme, themes, 'theme') as ExamProvider | undefined;
  const sourceType = optionalEnumValue(input.sourceType, sourceTypes, 'sourceType') as
    | ExamSourceType
    | undefined;
  const badge = optionalEnumValue(input.badge, ['A1', 'A2', 'B1', 'B2'] as const, 'badge');
  const taskCount = parts.reduce(
    (total, part) =>
      total +
      part.questions.length +
      (part.writingTasks?.length ?? 0) +
      (part.speakingTasks?.length ?? 0),
    0
  );

  const document = omitUndefined({
    contentType,
    skill,
    theme,
    sourceType: sourceType ?? 'custom',
    sourceName: optionalString(input.sourceName, 'sourceName'),
    issue: optionalString(input.issue, 'issue'),
    page: optionalString(input.page, 'page'),
    title: requiredString(input.title, 'title'),
    description: optionalString(input.description, 'description') ?? '',
    level,
    badge: badge ?? level.toUpperCase() as ExamDocument['badge'],
    durationMinutes,
    questionsCount: taskCount,
    passingPercentage: passingPercentage as number | undefined,
    targetScoreText: optionalString(input.targetScoreText, 'targetScoreText'),
    isProOnly: input.isProOnly === true,
    isPublished: published,
    parts,
  }) as ExamDocument;
  const serializedLength = new TextEncoder().encode(JSON.stringify(document)).length;
  if (serializedLength > 900 * 1024) {
    throw new ExamValidationError('Test content exceeds the 900 KB document limit');
  }
  return document;
}
