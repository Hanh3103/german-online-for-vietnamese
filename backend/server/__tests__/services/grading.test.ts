import assert from 'node:assert/strict';
import test from 'node:test';
import { gradeAttempt, gradeItem, normalizeAnswer } from '../../services/grading.js';
import type { ExamDoc, ExamPart } from '@tiengduc/api-contracts';

const item = {
  id: 'q1',
  number: 1,
  prompt: 'Richtig?',
  points: 2,
  type: 'multiple-choice' as const,
  options: [{ id: 'a', label: 'A', text: 'Antwort' }, { id: 'b', label: 'B', text: 'Andere Antwort' }],
};

test('normalizes German text answers without changing meaning', () => {
  assert.equal(normalizeAnswer('  Für   dich '), 'für dich');
  assert.equal(normalizeAnswer('FÜR dich'), 'für dich');
});

test('grades a choice answer and reports the expected option id', () => {
  assert.deepEqual(
    gradeItem(item, 'a', { answer: { kind: 'choice', optionId: 'a' } }),
    { correct: true, points: 2, correctAnswer: 'a' }
  );
});

test('grades accepted text answers case-insensitively', () => {
  assert.equal(
    gradeItem(
      { ...item, type: 'fill-in', placeholder: 'Antwort' },
      '  Ein   Wort ',
      { answer: { kind: 'text', accepted: ['ein Wort'] } }
    ).correct,
    true
  );
});

test('productive items remain pending manual review', () => {
  assert.deepEqual(
    gradeItem(
      { ...item, type: 'writing', taskKind: 'email', minWords: 10, maxWords: 100, contentPoints: [] },
      'Mein Text',
      { answer: { kind: 'rubric', rubricId: 'writing-rubric' } }
    ),
    { correct: null, points: 0 }
  );
});

test('grades attempts from server-held keys and computes pass status', () => {
  const examDoc: ExamDoc = {
    id: 'test-1',
    kind: 'exam',
    skill: 'lesen',
    provider: 'goethe',
    examNumber: 1,
    level: 'b1',
    title: 'Test',
    description: { vi: 'Test' },
    topics: [],
    availableModes: ['timed', 'practice'],
    defaultMode: 'timed',
    isProOnly: false,
    isPublished: true,
    version: 1,
    format: 'mini-test',
    timing: { kind: 'countdown', durationMinutes: 10, allowPause: false, navigation: 'free' },
    grading: { method: 'auto', passingPercentage: 50, maxScore: 2 },
    stats: { partCount: 1, itemCount: 1, itemTypeCounts: { 'multiple-choice': 1 }, vocabCount: 0 },
  };
  const parts: ExamPart[] = [{
    id: 'part-1',
    number: 1,
    title: 'Teil 1',
    instructions: '',
    stimuli: [],
    items: [item],
  }];
  const result = gradeAttempt({
    exam: examDoc,
    parts,
    keys: { contentId: 'test-1', version: 1, keys: { q1: { answer: { kind: 'choice', optionId: 'a' } } } },
    mode: 'timed',
    answers: { q1: 'a' },
    timeSpentSeconds: 30,
    now: new Date('2026-12-02T10:00:00.000Z'),
  });
  assert.equal(result.attempt.score.percentage, 100);
  assert.equal(result.attempt.passed, true);
  assert.equal(result.review.q1.correct, true);
});
