import assert from 'node:assert/strict';
import test from 'node:test';
import { ExamValidationError, validateExamDocument } from '../../validation/exam.js';

const baseExam = {
  contentType: 'practice',
  skill: 'lesen',
  level: 'b1',
  title: 'Reading practice',
  isPublished: true,
};

const multipleChoiceQuestion = {
  questionText: 'Was ist richtig?',
  options: [
    { id: 'a', label: 'A', text: 'Antwort A' },
    { id: 'b', label: 'B', text: 'Antwort B' },
  ],
  correctAnswerId: 'a',
};

test('validates a published Lesen part with a passage and questions', () => {
  const record = validateExamDocument({
    ...baseExam,
    parts: [
      {
        readingPassage: 'Ein kurzer deutscher Text.',
        questions: [multipleChoiceQuestion],
      },
    ],
  });

  assert.equal(record.skill, 'lesen');
  assert.equal(record.questionsCount, 1);
  assert.equal(record.parts[0].readingPassage, 'Ein kurzer deutscher Text.');
});

test('requires audio for a published Hören part', () => {
  assert.throws(
    () =>
      validateExamDocument({
        ...baseExam,
        skill: 'hoeren',
        parts: [{ questions: [multipleChoiceQuestion] }],
      }),
    (error: unknown) =>
      error instanceof ExamValidationError &&
      error.message.includes('audioUrl or audioStoragePath')
  );
});

test('accepts a published Hören part with audio and questions', () => {
  const record = validateExamDocument({
    ...baseExam,
    skill: 'hoeren',
    theme: 'goethe',
    sourceType: 'magazine',
    sourceName: 'Deutsch aktuell',
    issue: '2026-04',
    page: '18-19',
    parts: [
      {
        audioStoragePath: 'tests/audio/hoeren-b1.mp3',
        audioScript: 'Optional transcript.',
        questions: [multipleChoiceQuestion],
      },
    ],
  });

  assert.equal(record.theme, 'goethe');
  assert.equal(record.sourceType, 'magazine');
  assert.equal(record.parts[0].audioStoragePath, 'tests/audio/hoeren-b1.mp3');
});

test('allows an unpublished Hören draft before an audio asset is attached', () => {
  const record = validateExamDocument({
    ...baseExam,
    skill: 'hoeren',
    isPublished: false,
    parts: [{ partTitle: 'Teil 1' }],
  });

  assert.equal(record.isPublished, false);
  assert.equal(record.parts[0].questions.length, 0);
});

test('validates published Schreiben tasks without requiring multiple-choice questions', () => {
  const record = validateExamDocument({
    ...baseExam,
    skill: 'schreiben',
    parts: [
      {
        writingTasks: [{ prompt: 'Schreiben Sie eine kurze E-Mail.' }],
        rubric: [{ title: 'Aufgabenbezug', maxPoints: 5 }],
      },
    ],
  });

  assert.equal(record.questionsCount, 1);
  assert.equal(record.parts[0].writingTasks?.[0].prompt, 'Schreiben Sie eine kurze E-Mail.');
});

test('rejects client-supplied audit fields', () => {
  assert.throws(
    () => validateExamDocument({ ...baseExam, createdBy: 'untrusted-user' }),
    (error: unknown) =>
      error instanceof ExamValidationError &&
      error.message.includes('createdBy cannot be set by the client')
  );
});
