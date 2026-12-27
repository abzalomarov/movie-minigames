import assert from 'node:assert/strict';
import { test } from 'node:test';

// Deliberately failing test: proves that a red CI blocks the merge. Remove with the PR.
test('deliberate failure to prove CI blocks the merge', () => {
  assert.equal(1 + 1, 3);
});
