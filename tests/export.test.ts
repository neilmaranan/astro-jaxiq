import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { withRetry, fetchJsonCached, fetchMediaFiles } from '../scripts/export-wp.mjs';

test('withRetry retries 500 then succeeds', async () => {
  let n = 0;
  const r = await withRetry(
    async () => (++n < 3 ? Promise.reject(Object.assign(new Error('x'), { status: 500 })) : 'ok'),
    { sleep: async () => {} },
  );
  assert.equal(r, 'ok');
  assert.equal(n, 3);
});

test('withRetry does not retry 404', async () => {
  let n = 0;
  await assert.rejects(() =>
    withRetry(
      async () => {
        n++;
        throw Object.assign(new Error('nf'), { status: 404 });
      },
      { sleep: async () => {} },
    ),
  );
  assert.equal(n, 1);
});

test('fetchJsonCached checkpoints and resumes without duplicates', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jaxiq-export-'));
  let calls = 0;
  const makeFetch = () => async (url: string) => {
    calls++;
    const page = Number(new URL(url).searchParams.get('page'));
    return {
      ok: true,
      headers: { get: (k: string) => (k.toLowerCase() === 'x-wp-totalpages' ? '3' : null) },
      json: async () => [{ id: page }],
    };
  };
  const first = await fetchJsonCached('items', 'https://example.test/wp-json/items', {
    cacheDir: dir,
    perPage: 1,
    fetchImpl: makeFetch() as any,
  });
  assert.deepEqual(first, [{ id: 1 }, { id: 2 }, { id: 3 }]);
  const second = await fetchJsonCached('items', 'https://example.test/wp-json/items', {
    cacheDir: dir,
    perPage: 1,
    fetchImpl: makeFetch() as any,
  });
  assert.deepEqual(second, first);
  assert.equal(calls, 3);

  // resume from partial checkpoint
  const dir2 = await fs.mkdtemp(path.join(os.tmpdir(), 'jaxiq-export-'));
  await fs.writeFile(
    path.join(dir2, 'items.json'),
    JSON.stringify({ pages: [[{ id: 1 }], [{ id: 2 }]], totalPages: 3 }),
  );
  let resumeCalls = 0;
  const resumed = await fetchJsonCached('items', 'https://example.test/wp-json/items', {
    cacheDir: dir2,
    perPage: 1,
    fetchImpl: (async (url: string) => {
      resumeCalls++;
      assert.equal(new URL(url).searchParams.get('page'), '3');
      return {
        ok: true,
        headers: { get: () => '3' },
        json: async () => [{ id: 3 }],
      };
    }) as any,
  });
  assert.deepEqual(resumed, [{ id: 1 }, { id: 2 }, { id: 3 }]);
  assert.equal(resumeCalls, 1);
  await fs.rm(dir, { recursive: true, force: true });
  await fs.rm(dir2, { recursive: true, force: true });
});

test('fetchMediaFiles stores flat files and disambiguates same basename', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jaxiq-media-'));
  const outDir = path.join(dir, 'assets');
  const cacheFile = path.join(dir, 'media.json');
  const fetchImpl = async (url: string) => ({
    ok: true,
    arrayBuffer: async () => new TextEncoder().encode(url).buffer,
  });
  const items = [
    { id: 1, url: 'https://cdn.test/a/photo.jpg' },
    { id: 2, url: 'https://cdn.test/b/photo.jpg' },
  ];
  const res = await fetchMediaFiles(items, { outDir, cacheFile, fetchImpl: fetchImpl as any });
  assert.equal(res.length, 2);
  assert.notEqual(res[0].local, res[1].local);
  assert.ok(res.every((r: any) => r.local.startsWith('../../assets/posts/')));
  const files = await fs.readdir(outDir);
  assert.equal(files.length, 2);
  assert.equal(files.includes('photo.jpg'), true);
  assert.equal(files.includes('photo-2.jpg'), true);
  await fs.rm(dir, { recursive: true, force: true });
});
