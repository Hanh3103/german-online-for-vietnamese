import assert from 'node:assert/strict';
import test from 'node:test';
import { withoutUserId } from '../../services/publicAttempt.js';

test('omits the persisted user id from public attempt data', () => {
  assert.deepEqual(
    withoutUserId({ id: 'attempt-1', userId: 'user-1', score: { raw: 4 } }),
    { id: 'attempt-1', score: { raw: 4 } }
  );
});
