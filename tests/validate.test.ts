import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateContact, validateGuestbook } from '../src/lib/validate.ts';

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

test('valid guestbook passes', () => {
  const result = validateGuestbook({ name: 'Ada', message: 'Hi', token: 'tok' });
  assert.equal(result.ok, true);
});

test('guestbook rejects message over 1000 chars and empty token', () => {
  const result = validateGuestbook({ name: 'Ada', message: 'x'.repeat(1001), token: '' });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.errors.length, 2);
  }
});
