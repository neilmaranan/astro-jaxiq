import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFaqs,
  stripWpNoise,
  toPost,
  toTagsJson,
  collectLegacyUrls,
} from '../scripts/convert-to-md.mjs';

test('extractFaqs pulls FAQPage JSON-LD and removes only that script', () => {
  const html = `
    <p>Body</p>
    <script type="application/ld+json">{"@type":"FAQPage","mainEntity":[{"@type":"Question","name":"Q1?","acceptedAnswer":{"@type":"Answer","text":"A &amp; B"}},{"@type":"Question","name":"Q2?","acceptedAnswer":{"@type":"Answer","text":"A2"}}]}</script>
    <script type="application/ld+json">{"@type":"Article","headline":"x"}</script>
  `;
  const { faqs, html: cleaned } = extractFaqs(html);
  assert.equal(faqs.length, 2);
  assert.equal(faqs[0].answer, 'A & B');
  assert.equal(cleaned.includes('FAQPage'), false);
  assert.equal(cleaned.includes('Article'), true);
});

test('stripWpNoise removes shortcodes and scripts', () => {
  const out = stripWpNoise('<p>Hi</p>[contact-form-7 id="1"]<script>alert(1)</script><style>.x{}</style>');
  assert.equal(out.includes('[contact-form-7'), false);
  assert.equal(out.includes('<script'), false);
  assert.equal(out.includes('<style'), false);
});

function ctx(overrides: any = {}) {
  return {
    categoriesById: new Map([[10, { slug: 'growing-guides' }]]),
    tagsById: new Map([
      [1, { slug: 'tomatoes' }],
      [2, { slug: 'summer' }],
    ]),
    mediaById: new Map([[5, { id: 5, source_url: 'https://cdn.test/hero.jpg', alt_text: 'Hero alt' }]]),
    filesByUrl: new Map([['https://cdn.test/hero.jpg', '../../assets/posts/hero.jpg']]),
    ...overrides,
  };
}

function restPost(overrides: any = {}) {
  return {
    slug: 'grow-tomatoes',
    link: 'https://jaxiq.com/grow-tomatoes/',
    status: 'publish',
    date: '2026-01-01T00:00:00',
    modified: '2026-01-02T00:00:00',
    title: { rendered: 'Grow Tomatoes' },
    excerpt: { rendered: '<p>Short summary</p>' },
    content: { rendered: '<p>Hello <img src="https://cdn.test/hero.jpg" alt="x"></p>' },
    categories: [10],
    tags: [1, 2],
    featured_media: 5,
    ...overrides,
  };
}

test('toPost maps frontmatter, flat image path and body images', () => {
  const out = toPost(restPost(), ctx());
  assert.equal(out.slug, 'grow-tomatoes');
  assert.match(out.markdown, /^---/);
  assert.match(out.markdown, /category: growing-guides/);
  assert.match(out.markdown, /featuredImage: "?\.\.\/\.\.\/assets\/posts\/hero\.jpg"?/);
  assert.match(out.markdown, /!\[x\]\(\.\.\/\.\.\/assets\/posts\/hero\.jpg\)/);
  assert.match(out.markdown, /tags:\n  - tomatoes\n  - summer/);
  assert.equal(out.warnings.length, 0);
});

test('toPost marks drafts, falls back category and warns missing image', () => {
  const out = toPost(
    restPost({ status: 'draft', categories: [], featured_media: 99 }),
    ctx(),
  );
  assert.match(out.markdown, /draft: true/);
  assert.match(out.markdown, /category: uncategorized/);
});

test('toPost warns and keeps original URL when image is not in files map', () => {
  const c = ctx({ filesByUrl: new Map() });
  const out = toPost(restPost(), c);
  assert.match(out.markdown, /featuredImage: https:\/\/cdn\.test\/hero\.jpg/);
  assert.equal(out.warnings.some((w: string) => w.includes('hero.jpg')), true);
});

test('map missing image warns and keeps url', () => {
  const c = ctx({
    mediaById: new Map(),
    filesByUrl: new Map(),
  });
  const out = toPost(restPost({ featured_media: 5, content: { rendered: '<p><img src="https://x.test/missing.jpg"></p>' } }), c);
  assert.match(out.markdown, /https:\/\/x\.test\/missing\.jpg/);
  assert.ok(out.warnings.length > 0);
});

test('collectLegacyUrls excludes zero-post categories and page 1', () => {
  const urls = collectLegacyUrls({
    posts: [
      { slug: 'a', status: 'publish', categories: [1], tags: [10] },
      { slug: 'b', status: 'publish', categories: [1], tags: [10] },
      { slug: 'draft', status: 'draft', categories: [1], tags: [10] },
    ],
    pages: [{ slug: 'about-us', status: 'publish' }],
    categories: [
      { id: 1, slug: 'growing-guides', count: 2 },
      { id: 2, slug: 'empty', count: 0 },
    ],
    tags: [
      { id: 10, slug: 'tomatoes', count: 2 },
      { id: 11, slug: 'unused', count: 0 },
    ],
    pageSize: 1,
  });
  assert.ok(urls.includes('/a/'));
  assert.ok(urls.includes('/about-us/'));
  assert.ok(urls.includes('/growing-guides/'));
  assert.ok(urls.includes('/growing-guides/page/2/'));
  assert.ok(urls.includes('/tag/tomatoes/page/2/'));
  assert.ok(urls.includes('/page/2/'));
  assert.equal(urls.includes('/empty/'), false);
  assert.equal(urls.includes('/tag/unused/'), false);
  assert.equal(urls.includes('/growing-guides/page/1/'), false);
  assert.equal(urls.some((u: string) => u.endsWith('/page/1/')), false);
});

test('toTagsJson preserves names/order and drops empty tags', () => {
  const tags = [
    { slug: 'b', name: 'Bee &amp; blooms', count: 2 },
    { slug: 'a', name: 'Alpha', count: 0 },
    { slug: 'c', name: 'Cover crops', count: 1 },
  ];
  assert.deepEqual(toTagsJson(tags), [
    { slug: 'b', name: 'Bee & blooms' },
    { slug: 'c', name: 'Cover crops' },
  ]);
});
