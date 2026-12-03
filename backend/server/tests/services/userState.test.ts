import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveContentStatus, progressView, toStateView, userContentStateId } from '../../services/userState.js';

test('builds deterministic state ids for each user and content kind', () => {
  assert.equal(userContentStateId('u1', 'lesson', 'lesson-1'), 'u1_lesson_lesson-1');
});

test('derives test state from draft and attempt history', () => {
  assert.equal(deriveContentStatus('test', { attemptCount: 0 }, true), 'in-progress');
  assert.equal(deriveContentStatus('test', { attemptCount: 1 }, false), 'completed');
  assert.equal(deriveContentStatus('test', undefined), 'not-started');
});

test('derives lesson status from completed blocks and serializes progress', () => {
  assert.equal(deriveContentStatus('lesson', { progress: { done: 1, total: 3, percentage: 33 } }), 'in-progress');
  assert.deepEqual(progressView(2, 3), { done: 2, total: 3, percentage: 67 });
  assert.equal(toStateView({ saved: true }).saved, true);
});
