import { test } from 'node:test';
import assert from 'node:assert/strict';
import { postPath, categoryPath, tagPath } from '../src/lib/content.ts';

test('path helpers', () => {
  assert.equal(postPath('hello'), '/hello/');
  assert.equal(categoryPath('growing-guides'), '/growing-guides/');
  assert.equal(categoryPath('growing-guides', 2), '/growing-guides/page/2/');
  assert.equal(categoryPath('growing-guides', 1), '/growing-guides/');
  assert.equal(tagPath('tomatoes'), '/tag/tomatoes/');
  assert.equal(tagPath('tomatoes', 3), '/tag/tomatoes/page/3/');
});
