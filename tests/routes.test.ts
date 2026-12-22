import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGE_SIZE, paginate, buildListingPaths } from '../src/lib/routes.ts';

test('PAGE_SIZE is 15', () => {
  assert.equal(PAGE_SIZE, 15);
});

test('paginate slices by 15 with remainder last page', () => {
  const items = Array.from({ length: 31 }, (_, i) => i);
  const pages = paginate(items);
  assert.equal(pages.length, 3);
  assert.equal(pages[0].length, 15);
  assert.equal(pages[1].length, 15);
  assert.equal(pages[2].length, 1);
});

test('buildListingPaths rejects empty items', () => {
  assert.deepEqual(buildListingPaths('/growing-guides/', []), []);
});

test('buildListingPaths page 1 is base and never page/1', () => {
  const items = Array.from({ length: 16 }, (_, i) => i);
  const paths = buildListingPaths('/growing-guides/', items);
  assert.equal(paths.length, 2);
  assert.equal(paths[0].path, '/growing-guides/');
  assert.equal(paths[0].page, 1);
  assert.equal(paths[0].totalPages, 2);
  assert.equal(paths[1].path, '/growing-guides/page/2/');
  assert.equal(paths.some((p) => p.path.includes('/page/1/')), false);
});

test('tag base produces /tag/x/page/2/', () => {
  const items = Array.from({ length: 16 }, (_, i) => i);
  const paths = buildListingPaths('/tag/tomatoes/', items);
  assert.equal(paths[1].path, '/tag/tomatoes/page/2/');
});
