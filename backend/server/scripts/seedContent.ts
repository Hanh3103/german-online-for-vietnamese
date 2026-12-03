import { db } from '../firebase.js';
import type {
  ExamContentDoc,
  ExamDoc,
  LessonDoc,
  VocabEntry,
} from '@tiengduc/api-contracts';
import type { AnswerKeysDoc, LessonContentDoc } from '../models/content.js';
import {
  INITIAL_HEARING_LESSONS,
  INITIAL_EXAMS,
  INITIAL_VOCAB,
  type ExamQuestion,
  type ExamSeedRecord,
  type HearingLesson,
} from './seedData.js';
import { GERMAN_DICTIONARY } from './seedDictionary.js';
import { invalidateVocabIndex } from '../services/vocabIndex.js';
import { allocatePublicId, ensurePublicIdCounterAtLeast } from '../services/publicIds.js';
import { parsePublicId } from '../services/publicIdFormat.js';
import { validateLessonBundle, validateExamBundle } from '../validation/content.js';

type Bundle<T, C> = { catalog: T; content: C; keys: AnswerKeysDoc };
type LegacyVocabulary = {
  word: string;
  article?: string;
  plural?: string;
  grammarNote?: string;
  level?: string;
  meaningVi: string;
  exampleDe?: string;
  exampleVi?: string;
  topic?: string;
};

function stripArticle(value: string) {
  return value.replace(/^(der|die|das)\s+/i, '').replace(/\s*\([^)]*\)\s*$/, '').trim();
}

function slug(value: string) {
  return stripArticle(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'word';
}

function variantForms(value: string) {
  const lower = value.toLocaleLowerCase('de-DE');
  const variants = new Set([lower]);
  variants.add(lower.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss'));
  variants.add(lower.replace(/ae/g, 'ä').replace(/oe/g, 'ö').replace(/ue/g, 'ü').replace(/ss/g, 'ß'));
  return [...variants];
}

function levelFor(value: string | undefined): VocabEntry['level'] {
  const level = value?.toLowerCase();
  return level === 'a1' || level === 'a2' || level === 'b1' || level === 'b2' || level === 'c1'
    ? level
    : 'b1';
}

function buildVocabulary(): VocabEntry[] {
  const byLemma = new Map<string, VocabEntry>();
  const add = (input: LegacyVocabulary) => {
    const lemma = stripArticle(input.word);
    if (!lemma) return;
    const id = `vocab-${slug(lemma)}`;
    const key = lemma.toLocaleLowerCase('de-DE');
    const forms = [...new Set(variantForms(lemma))];
    const entry: VocabEntry = {
      id,
      lemma,
      forms,
      ...(input.article ? { article: input.article } : {}),
      ...(input.plural && input.plural !== '-' ? { plural: input.plural } : {}),
      pos: input.article ? 'noun' : input.grammarNote?.match(/\(([^,)]*)/)?.[1] ?? 'other',
      meaning: { vi: input.meaningVi },
      level: levelFor(input.level),
      topics: input.topic ? [slug(input.topic)] : [],
      examples: input.exampleDe
        ? [{ de: input.exampleDe, vi: input.exampleVi ?? '' }]
        : [],
    };
    const existing = byLemma.get(key);
    if (existing) {
      existing.forms = [...new Set([...existing.forms, ...forms])];
      if (input.exampleDe && !existing.examples.some((example) => example.de === input.exampleDe)) {
        existing.examples.push({ de: input.exampleDe, vi: input.exampleVi ?? '' });
      }
      if (input.topic && !existing.topics.includes(slug(input.topic))) existing.topics.push(slug(input.topic));
      return;
    }
    byLemma.set(key, entry);
  };

  for (const [form, value] of Object.entries(GERMAN_DICTIONARY)) {
    add({
      word: value.word,
      article: value.article,
      grammarNote: value.grammarNote,
      level: value.level,
      meaningVi: value.meaningVi,
      exampleDe: value.exampleDe,
      exampleVi: value.exampleVi,
    });
    const entry = byLemma.get(stripArticle(value.word).toLocaleLowerCase('de-DE'));
    if (entry) entry.forms = [...new Set([...entry.forms, ...variantForms(form)])];
  }

  for (const item of INITIAL_VOCAB) {
    add({
      word: item.word,
      article: item.article,
      plural: item.plural,
      level: item.level,
      meaningVi: item.meaningVi,
      exampleDe: item.exampleDe,
      exampleVi: item.exampleVi,
      topic: item.topic,
    });
  }
  for (const lesson of INITIAL_HEARING_LESSONS) {
    for (const sentence of lesson.sentences ?? []) {
      for (const vocab of sentence.vocab ?? []) {
        add({
          word: vocab.word,
          meaningVi: vocab.meaning,
          level: lesson.level,
          topic: lesson.category,
        });
      }
    }
  }
  return [...byLemma.values()];
}

const vocabulary = buildVocabulary();
const vocabIdByWord = new Map<string, string>();
for (const entry of vocabulary) {
  for (const form of [entry.lemma, ...entry.forms]) {
    vocabIdByWord.set(stripArticle(form).toLocaleLowerCase('de-DE'), entry.id);
  }
}

function text(value: string) {
  return { vi: value };
}

function scoreTarget(targetText: string, maxScore: number): number | undefined {
  const match = targetText.match(/(\d+)\s*\/\s*(\d+)/);
  if (!match) return undefined;
  const sourceScore = Number(match[1]);
  const sourceMax = Number(match[2]);
  if (!sourceMax || maxScore < 1) return undefined;
  return Math.min(maxScore, Math.ceil((sourceScore / sourceMax) * maxScore));
}

function itemForQuestion(question: ExamQuestion, partNumber: number, passageId?: string) {
  const isFillIn = question.questionType === 'fill-in';
  return {
    id: question.id || `p${partNumber}-q${question.number}`,
    number: question.number,
    prompt: question.questionText,
    points: 1,
    ...(passageId ? { stimulusId: passageId } : {}),
    ...(isFillIn
      ? {
          type: 'fill-in' as const,
          ...(question.blankPlaceholder ? { placeholder: question.blankPlaceholder } : {}),
        }
      : {
          type: 'multiple-choice' as const,
          options: question.options ?? [],
        }),
  };
}

function examBundleFromLegacy(legacy: ExamSeedRecord, index: number): Bundle<ExamDoc, ExamContentDoc> {
  const provider = legacy.provider ?? legacy.theme ?? 'goethe';
  const skill = legacy.skill ?? 'lesen';
  const parts: ExamContentDoc['parts'] = [];
  const keys: AnswerKeysDoc = { contentId: legacy.id, version: 1, keys: {}, transcripts: {} };

  for (const part of legacy.parts) {
    const stimulusId = part.readingPassage ? `p${part.partNumber}-text` : undefined;
    const stimuli = stimulusId
      ? [{
          id: stimulusId,
          type: 'text' as const,
          body: part.readingPassage!,
          format: 'plain' as const,
        }]
      : [];
    if (part.audioScript) {
      keys.transcripts![`p${part.partNumber}-audio`] = { body: part.audioScript };
    }
    const items = part.questions.map((question) => itemForQuestion(question, part.partNumber, stimulusId));
    for (const question of part.questions) {
      const itemId = question.id || `p${part.partNumber}-q${question.number}`;
      const key = question.questionType === 'fill-in'
        ? {
            answer: {
              kind: 'text' as const,
              accepted: [...new Set([
                question.correctAnswerText,
                ...(question.acceptedAnswers ?? []),
              ].filter((answer): answer is string => Boolean(answer)).flatMap(variantForms))],
            },
          }
        : {
            answer: { kind: 'choice' as const, optionId: question.correctAnswerId ?? '' },
          };
      keys.keys[itemId] = {
        ...key,
        ...(question.explanation ? { explanation: text(question.explanation) } : {}),
        ...(question.highlightInText && stimulusId
          ? { evidence: { stimulusId, quote: question.highlightInText } }
          : {}),
      };
    }
    parts.push({
      id: `part-${part.partNumber}`,
      number: part.partNumber,
      title: part.partTitle,
      instructions: part.instructions,
      stimuli,
      items,
    });
  }

  const itemCount = parts.reduce((total, part) => total + part.items.length, 0);
  const maxScore = itemCount;
  const targetScore = scoreTarget(legacy.targetScoreText, maxScore);
  const isListening = skill === 'hoeren';
  const exam: ExamDoc = {
    id: legacy.id,
    kind: 'exam',
    skill,
    provider,
    examNumber: Number(legacy.id.match(/(\d+)$/)?.[1] ?? index + 1),
    level: legacy.level,
    title: legacy.title,
    description: text(legacy.description),
    topics: [skill, legacy.level],
    ...(legacy.targetScoreText && targetScore === undefined
      ? { cardNote: text(legacy.targetScoreText) }
      : {}),
    availableModes: ['timed', 'practice'],
    defaultMode: 'timed',
    isProOnly: false,
    isPublished: !isListening,
    version: 1,
    format: 'full-simulation',
    timing: {
      kind: isListening ? 'audio-paced' : 'countdown',
      durationMinutes: Math.max(1, legacy.durationMinutes || 30),
      allowPause: false,
      navigation: isListening ? 'sequential' : 'free',
    },
    grading: {
      method: 'auto',
      passingPercentage: 60,
      maxScore,
      ...(targetScore !== undefined ? { targetScore } : {}),
    },
    stats: { partCount: parts.length, itemCount, itemTypeCounts: {}, vocabCount: 0 },
  };
  const content: ExamContentDoc = { examId: legacy.id, version: 1, parts };
  const validated = validateExamBundle({ catalog: exam, content, keys });
  return { catalog: validated.catalog, content: validated.content, keys: validated.keys };
}

function lessonBundleFromLegacy(legacy: HearingLesson, index: number): Bundle<LessonDoc, LessonContentDoc> {
  const words = legacy.sentences?.flatMap((sentence) => sentence.vocab ?? []) ?? [];
  const lessonId = `hoeren-${legacy.level.toLowerCase()}-${slug(legacy.title)}`;
  const blocks: LessonContentDoc['blocks'] = [];
  const keys: AnswerKeysDoc = { contentId: lessonId, version: 1, keys: {}, transcripts: {} };
  for (const [sentenceIndex, sentence] of (legacy.sentences ?? []).entries()) {
    const vocabIds = (sentence.vocab ?? [])
      .map((item) => vocabIdByWord.get(stripArticle(item.word).toLocaleLowerCase('de-DE')))
      .filter((id): id is string => Boolean(id));
    blocks.push({
      id: `sentence-${sentence.id || sentenceIndex + 1}`,
      type: 'text',
      body: { de: sentence.germanText, vi: sentence.vietnameseMeaning },
      format: 'markdown',
    });
    if (vocabIds.length) blocks.push({ id: `vocab-${sentenceIndex + 1}`, type: 'vocab', entryIds: vocabIds });
    if (sentence.phonetic) {
      blocks.push({ id: `tip-${sentenceIndex + 1}`, type: 'tip', body: { vi: sentence.phonetic } });
    }
    keys.transcripts![sentence.id] = {
      body: sentence.germanText,
      ...(vocabIds.length ? { vocabIds } : {}),
    };
  }
  if (!blocks.length) {
    blocks.push({
      id: 'lesson-intro',
      type: 'text',
      body: { vi: legacy.description },
      format: 'markdown',
    });
  }
  const catalog: LessonDoc = {
    id: lessonId,
    kind: 'lesson',
    level: legacy.level.toLowerCase() as LessonDoc['level'],
    title: legacy.title,
    description: text(legacy.description),
    topics: [slug(legacy.category ?? 'hoeren')],
    availableModes: ['practice'],
    defaultMode: 'practice',
    isProOnly: false,
    isPublished: true,
    version: 1,
    skill: 'hoeren',
    track: 'strategy',
    order: index + 1,
    estimatedMinutes: Math.max(1, Number(legacy.duration.match(/\d+/)?.[0] ?? 5)),
    stats: { blockCount: blocks.length, exerciseCount: 0, vocabCount: words.length },
  };
  const content: LessonContentDoc = { lessonId, version: 1, blocks };
  const validated = validateLessonBundle({ catalog, content, keys });
  return { catalog: validated.catalog, content: validated.content, keys: validated.keys };
}

function checkProviderDescriptions(exam: ExamDoc) {
  const names: Record<string, string[]> = {
    goethe: ['telc', 'ÖSD', 'TestDaF'],
    telc: ['Goethe', 'ÖSD', 'TestDaF'],
    oesd: ['Goethe', 'telc', 'TestDaF'],
    examdaf: ['Goethe', 'telc', 'ÖSD'],
  };
  const description = exam.description.vi.toLocaleLowerCase();
  const mismatch = names[exam.provider].find((name) => description.includes(name.toLocaleLowerCase()));
  if (mismatch) {
    throw new Error(`Exam ${exam.id} description mentions ${mismatch}, but provider is ${exam.provider}`);
  }
}

async function seed() {
  const apply = process.argv.includes('--apply');
  const examIdOption = process.argv.find((arg) => arg === '--exam-id' || arg.startsWith('--exam-id='));
  const onlyExamId = examIdOption?.startsWith('--exam-id=')
    ? examIdOption.slice('--exam-id='.length)
    : process.argv.includes('--exam-id')
      ? process.argv[process.argv.indexOf('--exam-id') + 1]
      : undefined;
  if (examIdOption && !onlyExamId) throw new Error('--exam-id requires an exam ID value');
  const selectedExams = onlyExamId
    ? INITIAL_EXAMS.filter((exam) => exam.id === onlyExamId)
    : INITIAL_EXAMS;
  if (onlyExamId && !selectedExams.length) {
    throw new Error(`No seed exam found with ID ${onlyExamId}`);
  }
  if (onlyExamId && selectedExams.some((exam) => exam.skill && exam.skill !== 'lesen')) {
    throw new Error(`Seed exam ${onlyExamId} is not a reading exam`);
  }
  const examBundles = selectedExams.map(examBundleFromLegacy);
  const readyExams = examBundles.filter((bundle) => bundle.catalog.isPublished);
  const skippedExams = examBundles.filter((bundle) => !bundle.catalog.isPublished);
  const lessonBundles = onlyExamId ? [] : INITIAL_HEARING_LESSONS.map(lessonBundleFromLegacy);
  const vocabularyToSeed = onlyExamId ? [] : vocabulary;
  for (const bundle of readyExams) checkProviderDescriptions(bundle.catalog);

  console.log(`Validated ${readyExams.length} exams, ${lessonBundles.length} lessons, and ${vocabularyToSeed.length} vocabulary entries.`);
  if (skippedExams.length) {
    console.warn(`Skipped ${skippedExams.length} Hören exams because their mock data has no audio storage asset.`);
  }
  if (!apply) {
    console.log('Dry run only. Re-run with --apply to write missing records to Firestore.');
    return;
  }

  const examSnapshot = await db.collection('exams').get();
  const existingExams = new Set(examSnapshot.docs.map((doc) => doc.id));
  const existingLessons = new Set<string>();
  const existingVocab = new Set<string>();
  const existingContent = new Set<string>();
  const seenExamPublicIds = new Set<string>();
  let maxExistingExamNumber = 0;
  for (const doc of examSnapshot.docs) {
    const publicId: unknown = doc.get('publicId');
    if (publicId === undefined) continue;
    if (typeof publicId !== 'string') {
      throw new Error(`exams/${doc.id} has a non-string publicId`);
    }
    const number = parsePublicId('exam', publicId);
    if (number === undefined) {
      throw new Error(`exams/${doc.id} has an invalid publicId: ${publicId}`);
    }
    if (seenExamPublicIds.has(publicId)) throw new Error(`Duplicate exam publicId ${publicId} found`);
    seenExamPublicIds.add(publicId);
    maxExistingExamNumber = Math.max(maxExistingExamNumber, number);
  }

  if (onlyExamId) {
    const [content, keys] = await Promise.all([
      db.collection('exam_content').doc(onlyExamId).get(),
      db.collection('exam_keys').doc(onlyExamId).get(),
    ]);
    if (content.exists) existingContent.add(`exam:${onlyExamId}`);
    if (keys.exists) existingContent.add(`exam-key:${onlyExamId}`);
  } else {
    const [lessons, examContent, examKeys, lessonContent, lessonKeys, vocab] = await Promise.all([
      db.collection('lessons').get(),
      db.collection('exam_content').get(),
      db.collection('exam_keys').get(),
      db.collection('lesson_content').get(),
      db.collection('lesson_keys').get(),
      db.collection('vocab_entries').get(),
    ]);
    for (const doc of lessons.docs) existingLessons.add(doc.id);
    for (const doc of vocab.docs) existingVocab.add(doc.id);
    for (const doc of examContent.docs) existingContent.add(`exam:${doc.id}`);
    for (const doc of examKeys.docs) existingContent.add(`exam-key:${doc.id}`);
    for (const doc of lessonContent.docs) existingContent.add(`lesson:${doc.id}`);
    for (const doc of lessonKeys.docs) existingContent.add(`lesson-key:${doc.id}`);
  }

  if (readyExams.some((bundle) => !existingExams.has(bundle.catalog.id))) {
    await ensurePublicIdCounterAtLeast('exam', maxExistingExamNumber + 1);
  }
  const batch = db.batch();
  let writeCount = 0;
  for (const entry of vocabularyToSeed) {
    if (existingVocab.has(entry.id)) continue;
    batch.create(db.collection('vocab_entries').doc(entry.id), entry);
    writeCount++;
  }
  for (const bundle of readyExams) {
    if (existingExams.has(bundle.catalog.id)) {
      if (
        !existingContent.has(`exam:${bundle.catalog.id}`) ||
        !existingContent.has(`exam-key:${bundle.catalog.id}`)
      ) {
        throw new Error(`Existing exam ${bundle.catalog.id} is partial or uses a legacy schema; migrate it before seeding.`);
      }
      continue;
    }
    const publicId = await allocatePublicId('exam');
    batch.create(db.collection('exams').doc(bundle.catalog.id), {
      ...bundle.catalog,
      publicId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    batch.create(db.collection('exam_content').doc(bundle.catalog.id), bundle.content);
    batch.create(db.collection('exam_keys').doc(bundle.catalog.id), bundle.keys);
    writeCount += 3;
  }
  for (const bundle of lessonBundles) {
    if (existingLessons.has(bundle.catalog.id)) {
      if (
        !existingContent.has(`lesson:${bundle.catalog.id}`) ||
        !existingContent.has(`lesson-key:${bundle.catalog.id}`)
      ) {
        throw new Error(`Existing lesson ${bundle.catalog.id} is partial or uses a legacy schema.`);
      }
      continue;
    }
    const publicId = await allocatePublicId('lesson');
    batch.create(db.collection('lessons').doc(bundle.catalog.id), {
      ...bundle.catalog,
      publicId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    batch.create(db.collection('lesson_content').doc(bundle.catalog.id), bundle.content);
    batch.create(db.collection('lesson_keys').doc(bundle.catalog.id), bundle.keys);
    writeCount += 3;
  }
  if (writeCount > 450) {
    throw new Error(`Seed needs ${writeCount} writes, exceeding the safe single-batch limit.`);
  }
  if (writeCount) await batch.commit();
  console.log(`Seed complete: created ${writeCount} documents. Existing records were left unchanged.`);
  invalidateVocabIndex();
}

seed().catch((error) => {
  console.error('Content seed failed:', error);
  process.exitCode = 1;
});

