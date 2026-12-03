import assert from 'node:assert/strict';
import test from 'node:test';
import { ContentValidationError, validateLessonBundle, validateTestBundle } from '../../validation/content.js';

const testBundle = () => ({
  catalog: {
    id: 'goethe-b1-lesen-test-1',
    kind: 'test',
    level: 'b1',
    title: 'Lesen test',
    description: { vi: 'Practice' },
    topics: ['leben'],
    availableModes: ['timed', 'practice'],
    defaultMode: 'timed',
    isProOnly: false,
    isPublished: true,
    version: 1,
    skill: 'lesen',
    provider: 'goethe',
    testNumber: 1,
    format: 'full-simulation',
    timing: { kind: 'countdown', durationMinutes: 60, allowPause: false, navigation: 'free' },
    grading: { method: 'auto', passingPercentage: 60, targetScore: 1 },
  },
  content: {
    testId: 'goethe-b1-lesen-test-1',
    version: 1,
    parts: [{
      id: 'part-1',
      number: 1,
      title: 'Teil 1',
      instructions: 'Lesen Sie.',
      stimuli: [{ id: 'text-1', type: 'text', body: 'Text', format: 'plain' }],
      items: [{
        id: 'q1',
        type: 'multiple-choice',
        number: 1,
        prompt: 'Question?',
        points: 1,
        stimulusId: 'text-1',
        options: [{ id: 'a', label: 'A', text: 'A' }, { id: 'b', label: 'B', text: 'B' }],
      }],
    }],
  },
  keys: {
    contentId: 'goethe-b1-lesen-test-1',
    version: 1,
    keys: { q1: { answer: { kind: 'choice', optionId: 'a' } } },
  },
});

test('derives item counts and maximum score from authored items', () => {
  const bundle = validateTestBundle(testBundle());
  assert.equal(bundle.catalog.stats.itemCount, 1);
  assert.equal(bundle.catalog.grading.maxScore, 1);
  assert.equal(bundle.catalog.stats.itemTypeCounts['multiple-choice'], 1);
});

test('rejects published items without answer keys', () => {
  const input = testBundle();
  Reflect.deleteProperty(input.keys.keys, 'q1');
  assert.throws(() => validateTestBundle(input), ContentValidationError);
});

test('rejects a target above the computed max score', () => {
  const input = testBundle();
  input.catalog.grading.targetScore = 2;
  assert.throws(() => validateTestBundle(input), /targetScore/);
});

test('rejects lesson themes on tests', () => {
  const bundle = testBundle();
  const input = {
    ...bundle,
    catalog: { ...bundle.catalog, theme: 'IT' },
  };
  assert.throws(() => validateTestBundle(input), /only supported for lessons/);
});

test('does not accept client-assigned public IDs', () => {
  const bundle = testBundle();
  const input = {
    ...bundle,
    catalog: { ...bundle.catalog, publicId: 'T99' },
  };
  assert.equal(validateTestBundle(input).catalog.publicId, undefined);
});

test('requires lessons to be practice-only and validates lesson references', () => {
  const lesson = {
    catalog: {
      id: 'lesen-b1-strategie',
      kind: 'lesson',
      level: 'b1',
      title: 'Lesestrategien',
      description: { vi: 'Chiến lược đọc' },
      topics: ['strategie'],
      availableModes: ['practice'],
      defaultMode: 'practice',
      isProOnly: false,
      isPublished: true,
      version: 1,
      theme: 'IT',
      track: 'strategy',
      order: 1,
      estimatedMinutes: 5,
    },
    content: {
      lessonId: 'lesen-b1-strategie',
      version: 1,
      blocks: [{ id: 'intro', type: 'text', body: { vi: 'Bài học' }, format: 'markdown' }],
    },
    keys: { contentId: 'lesen-b1-strategie', version: 1, keys: {} },
  };
  const validatedLesson = validateLessonBundle(lesson);
  assert.equal(validatedLesson.catalog.stats.blockCount, 1);
  assert.equal(validatedLesson.catalog.theme, 'IT');
  lesson.catalog.availableModes = ['timed'];
  assert.throws(() => validateLessonBundle(lesson), /practice mode/);
});
