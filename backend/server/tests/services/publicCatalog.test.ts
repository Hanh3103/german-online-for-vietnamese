import assert from 'node:assert/strict';
import test from 'node:test';
import type { TestDoc } from '@tiengduc/api-contracts';
import { toTestFrontendView } from '../../services/publicCatalog.js';

test('projects test records to the fields used by the frontend', () => {
  const record: TestDoc = {
    id: 'goethe-b1-lesen-1',
    publicId: 'T11',
    kind: 'test',
    level: 'b1',
    title: 'Lesen',
    description: { vi: 'Luyện đọc' },
    topics: ['arbeit'],
    availableModes: ['timed', 'practice'],
    defaultMode: 'timed',
    isProOnly: false,
    isPublished: true,
    version: 3,
    skill: 'lesen',
    provider: 'goethe',
    testNumber: 1,
    setId: 'set-1',
    format: 'full-simulation',
    timing: { kind: 'countdown', durationMinutes: 60, allowPause: false, navigation: 'free' },
    grading: { method: 'auto', passingPercentage: 60, maxScore: 10, targetScore: 6 },
    stats: { partCount: 2, itemCount: 10, itemTypeCounts: { 'multiple-choice': 10 }, vocabCount: 0 },
  };

  assert.deepEqual(toTestFrontendView(record), {
    id: 'goethe-b1-lesen-1',
    publicId: 'T11',
    kind: 'test',
    level: 'b1',
    title: 'Lesen',
    description: { vi: 'Luyện đọc' },
    skill: 'lesen',
    provider: 'goethe',
    durationMinutes: 60,
    navigation: 'free',
    itemCount: 10,
    maxScore: 10,
    targetScore: 6,
  });
  assert.equal('publicId' in toTestFrontendView({ ...record, publicId: undefined }), false);
});
