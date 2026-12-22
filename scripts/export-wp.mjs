import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const RETRY_STATUS = new Set([429, 500, 502, 503, 504]);

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function withRetry(fn, { retries = 5, baseDelayMs = 500, sleep = defaultSleep } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = err && typeof err === 'object' ? err.status : undefined;
      const retryable = status === undefined || RETRY_STATUS.has(status);
      if (!retryable || attempt === retries) throw err;
      await sleep(baseDelayMs * 2 ** attempt);
    }
  }
  throw lastError;
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function slugifyFilename(url) {
  const raw = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'image');
  const clean = raw.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/-+/g, '-');
  return clean || 'image';
}

export async function fetchJsonCached(
  name,
  url,
  { cacheDir = 'tmp/wp-cache', perPage = 10, fetchImpl = fetch, retry = withRetry } = {},
) {
  const file = path.join(cacheDir, `${name}.json`);
  const cached = await readJson(file, null);
  if (Array.isArray(cached)) return cached;

  await fs.mkdir(cacheDir, { recursive: true });
  const checkpoint = cached && Array.isArray(cached.pages) ? cached.pages : [];
  const all = checkpoint.flat();
  let page = checkpoint.length + 1;
  let totalPages = cached && Number.isFinite(Number(cached.totalPages)) ? Number(cached.totalPages) : 1;

  while (page <= totalPages) {
    const sep = url.includes('?') ? '&' : '?';
    const res = await retry(async () => {
      const r = await fetchImpl(`${url}${sep}per_page=${perPage}&page=${page}`);
      if (!r.ok) {
        const err = new Error(`HTTP ${r.status} for ${name} page ${page}`);
        err.status = r.status;
        throw err;
      }
      return r;
    });
    const items = await res.json();
    const header = res.headers?.get?.('x-wp-totalpages');
    totalPages = header ? Number(header) : page;
    checkpoint.push(items);
    all.push(...items);
    await fs.writeFile(file, JSON.stringify({ pages: checkpoint, totalPages }));
    page += 1;
  }

  await fs.writeFile(file, JSON.stringify(all));
  return all;
}

export async function fetchMediaFiles(
  items,
  {
    outDir = 'src/assets/posts',
    cacheFile = 'tmp/wp-cache/media-files.json',
    fetchImpl = fetch,
    retry = withRetry,
    concurrency = 6,
  } = {},
) {
  await fs.mkdir(outDir, { recursive: true });
  await fs.mkdir(path.dirname(cacheFile), { recursive: true });
  const existing = await readJson(cacheFile, []);
  const byUrl = new Map(existing.map((m) => [m.url, m]));
  const usedNames = new Map(
    existing.filter((m) => m.local).map((m) => [path.basename(m.local), String(m.id)]),
  );

  const queue = items.filter((it) => it && it.url && !byUrl.has(it.url));
  let cursor = 0;

  async function worker() {
    while (cursor < queue.length) {
      const item = queue[cursor++];
      const base = slugifyFilename(item.url);
      let file = base;
      const owner = usedNames.get(file);
      if (owner && owner !== String(item.id)) {
        const ext = path.extname(base);
        const stem = base.slice(0, base.length - ext.length);
        file = `${stem}-${item.id}${ext}`;
      }
      usedNames.set(file, String(item.id));
      try {
        const buf = await retry(async () => {
          const r = await fetchImpl(item.url);
          if (!r.ok) {
            const err = new Error(`HTTP ${r.status} for ${item.url}`);
            err.status = r.status;
            throw err;
          }
          return Buffer.from(await r.arrayBuffer());
        });
        await fs.writeFile(path.join(outDir, file), buf);
        const rec = { id: item.id, url: item.url, local: `../../assets/posts/${file}` };
        byUrl.set(item.url, rec);
      } catch {
        console.warn(`WARN media ${item.url}`);
        const rec = { id: item.id, url: item.url, local: null };
        byUrl.set(item.url, rec);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, () => worker()));
  const results = [...byUrl.values()];
  await fs.writeFile(cacheFile, JSON.stringify(results, null, 2));
  return results;
}

function decodeXml(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

export function parseWxr(xml) {
  const items = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const item = m[1];
    const pick = (tag) => {
      const r = item.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`));
      return r ? decodeXml(r[1]) : '';
    };
    const postType = pick('wp:post_type');
    if (postType !== 'post' && postType !== 'page') continue;
    const link = pick('link');
    const slug = link.replace(/\/$/, '').split('/').pop() || '';
    items.push({
      id: Number(pick('wp:post_id')) || undefined,
      slug,
      link,
      title: { rendered: pick('title') },
      content: { rendered: pick('content:encoded') },
      excerpt: { rendered: pick('excerpt:encoded') },
      date: `${pick('wp:post_date')}`.replace(' ', 'T'),
      modified: `${pick('wp:post_modified')}`.replace(' ', 'T'),
      status: pick('status'),
      categories: [...item.matchAll(/<category domain="category" nicename="([^"]+)"[^>]*>(?:<!\[CDATA\[)?([^<]*?)(?:\]\]>)?<\/category>/g)].map((c) => ({ slug: c[1], name: c[2] })),
      tags: [...item.matchAll(/<category domain="post_tag" nicename="([^"]+)"[^>]*>(?:<!\[CDATA\[)?([^<]*?)(?:\]\]>)?<\/category>/g)].map((c) => ({ slug: c[1], name: c[2] })),
      postType,
    });
  }
  return items;
}

function collectImageUrls(items) {
  const urls = new Set();
  for (const item of items) {
    const html = item?.content?.rendered || '';
    for (const m of html.matchAll(/<img[^>]+?(?:data-src|src)="([^"]+)"/gi)) {
      if (m[1].startsWith('http')) urls.add(m[1]);
    }
  }
  return [...urls];
}

async function main() {
  const cacheDir = 'tmp/wp-cache';
  await fs.mkdir(cacheDir, { recursive: true });
  const base = 'https://jaxiq.com/wp-json/wp/v2';

  let posts;
  let pages;
  let categories;
  let tags;
  let media = [];

  if (existsSync('tmp/wp-export.xml')) {
    const xml = await fs.readFile('tmp/wp-export.xml', 'utf8');
    const items = parseWxr(xml);
    posts = items.filter((i) => i.postType === 'post');
    pages = items.filter((i) => i.postType === 'page');
    categories = [];
    tags = [];
    await fs.writeFile(path.join(cacheDir, 'posts.json'), JSON.stringify(posts));
    await fs.writeFile(path.join(cacheDir, 'pages.json'), JSON.stringify(pages));
    await fs.writeFile(path.join(cacheDir, 'categories.json'), JSON.stringify(categories));
    await fs.writeFile(path.join(cacheDir, 'tags.json'), JSON.stringify(tags));
    await fs.writeFile(path.join(cacheDir, 'media.json'), JSON.stringify(media));
  } else {
    [posts, pages, categories, tags, media] = await Promise.all([
      fetchJsonCached('posts', `${base}/posts`, { cacheDir, perPage: 10 }),
      fetchJsonCached('pages', `${base}/pages`, { cacheDir, perPage: 10 }),
      fetchJsonCached('categories', `${base}/categories`, { cacheDir, perPage: 100 }),
      fetchJsonCached('tags', `${base}/tags`, { cacheDir, perPage: 100 }),
      fetchJsonCached('media', `${base}/media`, { cacheDir, perPage: 100 }),
    ]);
  }

  const mediaById = new Map(media.map((m) => [m.id, m]));
  const mediaUrls = new Map();
  for (const post of posts) {
    if (post.featured_media && mediaById.has(post.featured_media)) {
      const m = mediaById.get(post.featured_media);
      mediaUrls.set(m.source_url, { id: m.id, url: m.source_url });
    }
  }
  const mediaByUrl = new Map(media.map((m) => [m.source_url, m]));
  for (const url of collectImageUrls([...posts, ...pages])) {
    const m = mediaByUrl.get(url);
    mediaUrls.set(url, { id: m ? m.id : `url-${mediaUrls.size}`, url });
  }

  const files = await fetchMediaFiles([...mediaUrls.values()], {
    outDir: 'src/assets/posts',
    cacheFile: path.join(cacheDir, 'media-files.json'),
  });
  console.log(`export-wp: ${posts.length} posts, ${pages.length} pages, ${categories.length} categories, ${tags.length} tags, ${files.length} media entries`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
