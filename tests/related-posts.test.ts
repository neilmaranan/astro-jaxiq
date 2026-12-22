import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getRelatedPosts, RELATED_HEADING, type RelatedPostInput } from '../src/lib/related-posts.ts';

const now = new Date('2026-12-01T00:00:00Z');

function post(
  id: string,
  over: Partial<RelatedPostInput['data']> = {},
): RelatedPostInput {
  return {
    id,
    data: {
      title: id,
      publishDate: new Date('2026-01-01T00:00:00Z'),
      draft: false,
      category: 'garden',
      tags: [],
      ...over,
    },
  };
}

test('RELATED_HEADING is exact', () => {
  assert.equal(RELATED_HEADING, 'Check more of these reviews:');
});

test('excludes current, drafts, future posts and duplicate ids', () => {
  const current = post('current');
  const all = [
    current,
    post('draft', { draft: true }),
    post('future', { publishDate: new Date('2027-01-01T00:00:00Z') }),
    post('ok'),
    post('ok'),
  ];
  const ids = getRelatedPosts(current, all, { limit: 8, now }).map((p) => p.id);
  assert.deepEqual(ids, ['ok']);
});

test('rarer shared tags outweigh common tags', () => {
  const current = post('current', { tags: ['common', 'rare'] });
  const all = [
    current,
    post('commonMatch', { tags: ['common'] }),
    post('rareMatch', { tags: ['rare'] }),
    post('filler1', { tags: ['common'], category: 'other' }),
    post('filler2', { tags: ['common'], category: 'other' }),
    post('filler3', { tags: ['common'], category: 'other' }),
  ];
  const ids = getRelatedPosts(current, all, { limit: 8, now }).map((p) => p.id);
  assert.equal(ids[0], 'rareMatch');
});

test('category bonus and title overlap raise rank', () => {
  const current = post('current', { title: 'growing tomatoes', category: 'veg' });
  const all = [
    current,
    post('sameCategory', { title: 'unrelated', category: 'veg' }),
    post('titleMatch', { title: 'growing tomatoes tips', category: 'other' }),
    post('plain', { title: 'nothing here', category: 'other' }),
  ];
  const ids = getRelatedPosts(current, all, { limit: 8, now }).map((p) => p.id);
  assert.ok(ids.indexOf('titleMatch') < ids.indexOf('sameCategory'));
  assert.ok(ids.indexOf('sameCategory') < ids.indexOf('plain'));
});

test('default limit is 6', () => {
  const current = post('current', { tags: ['a'] });
  const all = [current, ...Array.from({ length: 10 }, (_, i) => post(`p${i}`, { tags: ['a'] }))];
  assert.equal(getRelatedPosts(current, all, { now }).length, 6);
});

test('limit enforcement and zero limit', () => {
  const current = post('current', { tags: ['a'] });
  const all = [current, ...Array.from({ length: 10 }, (_, i) => post(`p${i}`, { tags: ['a'] }))];
  assert.equal(getRelatedPosts(current, all, { limit: 3, now }).length, 3);
  assert.deepEqual(getRelatedPosts(current, all, { limit: 0, now }), []);
  assert.deepEqual(getRelatedPosts(current, all, { limit: -1, now }), []);
});

test('ties break by newest publish date, then id ascending', () => {
  const current = post('current', { tags: ['a'], category: 'other' });
  const all = [
    current,
    post('b', { tags: ['a'], category: 'other', publishDate: new Date('2026-02-01T00:00:00Z') }),
    post('a', { tags: ['a'], category: 'other', publishDate: new Date('2026-02-01T00:00:00Z') }),
    post('newest', { tags: ['a'], category: 'other', publishDate: new Date('2026-05-01T00:00:00Z') }),
  ];
  const ids = getRelatedPosts(current, all, { limit: 3, now }).map((p) => p.id);
  assert.deepEqual(ids, ['newest', 'a', 'b']);
});

test('fallback fills same category newest, then newest remaining', () => {
  const current = post('current', { category: 'veg' });
  const all = [
    current,
    post('catOld', { category: 'veg', publishDate: new Date('2026-01-02T00:00:00Z') }),
    post('catNew', { category: 'veg', publishDate: new Date('2026-01-03T00:00:00Z') }),
    post('otherOld', { category: 'other', publishDate: new Date('2026-01-04T00:00:00Z') }),
    post('otherNew', { category: 'other', publishDate: new Date('2026-01-05T00:00:00Z') }),
  ];
  const ids = getRelatedPosts(current, all, { limit: 4, now }).map((p) => p.id);
  assert.deepEqual(ids, ['catNew', 'catOld', 'otherNew', 'otherOld']);
});

test('returns fewer than limit when fewer candidates exist', () => {
  const current = post('current');
  const all = [current, post('one'), post('two')];
  assert.equal(getRelatedPosts(current, all, { limit: 8, now }).length, 2);
});
