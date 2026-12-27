import assert from 'node:assert/strict';
import { test } from 'node:test';

import { friendlyError } from '../src/lib/errors.ts';

test('a raw network failure becomes a readable message', () => {
  assert.match(friendlyError('Failed to fetch'), /Can't reach the server/);
  assert.match(friendlyError('Network request failed'), /Can't reach the server/);
});

test('other messages pass through unchanged', () => {
  assert.equal(friendlyError('Wrong email or password'), 'Wrong email or password');
});
