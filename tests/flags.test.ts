import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isFlagOn } from '../src/lib/flags.ts';

test('a flag is on only for "1" or "true"', () => {
  assert.equal(isFlagOn('1'), true);
  assert.equal(isFlagOn('true'), true);
});

test('a flag is off when unset or anything else (production default)', () => {
  assert.equal(isFlagOn(undefined), false);
  assert.equal(isFlagOn(''), false);
  assert.equal(isFlagOn('0'), false);
  assert.equal(isFlagOn('yes'), false);
});
