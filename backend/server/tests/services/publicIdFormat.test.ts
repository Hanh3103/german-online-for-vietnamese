import assert from 'node:assert/strict';
import test from 'node:test';
import { formatPublicId, parsePublicId } from '../../services/publicIdFormat.js';

test('formats and parses entity-specific public IDs', () => {
  assert.equal(formatPublicId('user', 1), 'U1');
  assert.equal(formatPublicId('test', 211), 'T211');
  assert.equal(formatPublicId('lesson', 3), 'L3');
  assert.equal(parsePublicId('user', 'U1'), 1);
  assert.equal(parsePublicId('test', 'T211'), 211);
  assert.equal(parsePublicId('lesson', 'L3'), 3);
});

test('rejects invalid public ID formats and numbers', () => {
  assert.equal(parsePublicId('test', 'H211'), undefined);
  assert.equal(parsePublicId('lesson', 'L0'), undefined);
  assert.throws(() => formatPublicId('user', 0), /positive safe integer/);
});
