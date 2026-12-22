import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateContact } from '../src/lib/validate.ts';

test('valid contact passes', () => {
  const result = validateContact({
    name: 'Ada',
    email: 'ada@example.com',
    message: 'Hello',
    token: 'tok',
  });
  assert.equal(result.ok, true);
});

test('contact rejects bad email and empty message', () => {
  const result = validateContact({ name: 'Ada', email: 'nope', message: '', token: 'tok' });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.errors.length, 2);
  }
});
