import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeTags, humanizeTag, normalizeTag } from '../src/lib/tags.ts';
import { readTagsFromFrontmatter } from '../scripts/sync-tags.ts';

test('humanizeTag lowercases and replaces hyphens', () => {
  assert.equal(humanizeTag('Cover-Crops'), 'cover crops');
  assert.equal(humanizeTag('green-beans'), 'green beans');
});

test('normalizeTag trims, lowercases, collapses whitespace', () => {
  assert.equal(normalizeTag('  Green   Beans '), 'green-beans');
  assert.equal(normalizeTag('   '), '');
});

test('missing tags are appended with humanized names', () => {
  const { tags, added } = mergeTags([], ['tomatoes', 'green-beans', 'Green Beans']);
  assert.equal(added, true);
  assert.deepEqual(tags, [
    { slug: 'tomatoes', name: 'tomatoes' },
    { slug: 'green-beans', name: 'green beans' },
  ]);
});

test('existing names and order are preserved', () => {
  const existing = [
    { slug: 'tomatoes', name: 'Tomatoes' },
    { slug: 'herbs', name: 'Herbs & Spices' },
  ];
  const { tags, added } = mergeTags(existing, ['TOMATOES', 'basil']);
  assert.equal(added, true);
  assert.deepEqual(tags.slice(0, 2), existing);
  assert.deepEqual(tags[2], { slug: 'basil', name: 'basil' });
});

test('duplicates and blanks are ignored', () => {
  const { tags, added } = mergeTags([{ slug: 'tomatoes', name: 'Tomatoes' }], [
    'tomatoes',
    'tomatoes',
    '   ',
    '',
    'Tomatoes',
  ]);
  assert.equal(added, false);
  assert.equal(tags.length, 1);
});

test('readTagsFromFrontmatter ignores posts without tags', () => {
  assert.deepEqual(readTagsFromFrontmatter('---\ntitle: x\n---\nbody'), []);
  assert.deepEqual(readTagsFromFrontmatter('---\ntitle: x\ntags: [a, "b"]\n---\n'), ['a', 'b']);
  assert.deepEqual(readTagsFromFrontmatter('no frontmatter'), []);
});
