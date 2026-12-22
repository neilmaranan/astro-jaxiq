# Jaxiq WordPress to Astro Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
> **Execution method chosen:** native (implement inline in session).

**Goal:** Port jaxiq.com (126 WordPress posts, 8 pages, taxonomies, media) to a static Astro 5 site with a faithful Hardinero theme clone, full URL/SEO parity, build-time tag sync/auto-linking, and build-time related posts.

**Architecture:** Static Astro build with Markdown content collections under `src/content/posts/`, flat media in `src/assets/posts/`, one catch-all route for WordPress permalinks, Astro components reproducing Hardinero class names and stylesheet, Svelte islands for interactive widgets, and a Cloudflare Workers endpoint for contact. Tags and related posts run only at build time.

**Tech Stack:** Astro 5, TypeScript strict, Svelte 5 islands, Hardinero CSS (plain CSS), Pagefind, @astrojs/sitemap, @astrojs/rss, @astrojs/cloudflare, Turnstile, Turndown, js-yaml, tsx, node:test.

**Spec:** `docs/superpowers/specs/2026-12-22-jaxiq-astro-migration-design.md`

## Global Constraints

- `output: 'static'`, `site: 'https://jaxiq.com'`, `trailingSlash: 'always'`.
- `<html lang="en-NZ">`; NZ date formatting; keep Southern Hemisphere wording from imported content.
- No database for content; posts and pages live in `src/content/posts/` and `src/content/pages/` Markdown files.
- Downloaded post media lives flat in `src/assets/posts/`; no per-post subfolders. Collisions get `-<attachment-id>` before extension.
- Static HTML by default; Svelte islands only, hydrated `client:visible` or `client:idle`. No client JS for tags, auto-linking, or related posts.
- URL parity: posts `/slug/`, pages `/slug/`, categories top-level `/category-slug/`, tags `/tag/tag-slug/`; pagination `/page/N/`, `/category-slug/page/N/`, `/tag/tag-slug/page/N/`.
- Category URLs use the live top-level pattern, not `/category/<slug>/`.
- Home listing is paginated like WordPress at `/page/N/`; no `/blog/` route.
- Every `FAQPage` question and answer appears verbatim in visible HTML on the same page.
- Only one `<script type="application/ld+json">` per page containing a single `@graph`.
- `draft: true` and `noindex: true` content excluded from production output where applicable, sitemap, RSS, Pagefind, tag sync, auto-linking, and related posts.
- No Tailwind. No new CSS framework. Hardinero CSS copied verbatim to `src/styles/hardinero.css`.
- Third-party code injection points: `src/components/HeaderCode.astro` before `</head>`, `src/components/FooterCode.astro` before `</body>`.
- Footer credit: `© <year> Jaxiq New Zealand. All rights reserved. Optimized by <a href="https://leoneil.com">Leoneil</a>`.
- Post page order: title/header -> article content -> trailer -> `<RelatedPosts />` -> `.meta-box`.
- The contact route only uses `export const prerender = false`.
- Secrets from environment only; documented in `.env.example`.
- Pagefind runs post-build: `build` = `astro build && pagefind --site dist`; tag sync runs automatically via `prebuild`.
- `npm test` = `tsx --test tests/*.test.ts`.
- `npm run verify` = `npm run sync:tags && astro check && npm test && npm run build && node scripts/verify-jsonld.mjs && node scripts/verify-redirects.mjs`.
- Tag sync runs in `predev` and `prebuild`: `npm run sync:tags` (uses `tsx scripts/sync-tags.ts`).
- `src/data/tags.json` is `[{ slug, name }]`; existing names/order preserved; never remove/rename tags; write only when new tags added.
- Do not modify post content with build-time tooling.

## Review Focus

1. WordPress post with zero categories or only `uncategorized`: route, breadcrumbs, cards render; no empty `<a href>`.
2. FAQ JSON-LD whose text differs from visible text by HTML entities or whitespace: parity check normalizes entities/whitespace; visible source stays `frontmatter.faqs`.
3. Image URL on external CDN or missing from media map: converter keeps original URL and records warning instead of broken local path.
4. Empty category/tag or empty pagination page: route excluded; no `/page/1/` duplicate of page 1; tag sync ignores blank/whitespace tags.
5. Interrupted export: resume from checkpoint without duplicate/truncated JSON; a 500 during media download logs warning and continues.
6. Auto-link edge cases: tag name inside longer word, overlapping tag names (`bean` vs `green bean`), text inside `.verdict`/`.meta-box`/headings/code, and caps (2 per tag, 25 total) hold on real migrated posts.
7. Related posts ranking on real content: self excluded, drafts/future excluded, deterministic tie order, fallback fills to 8 only when candidates exist.

---

### Task 1: Project scaffold and configuration

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `src/env.d.ts`, `src/pages/index.astro`, `src/styles/hardinero.css`, `public/robots.txt`, `.gitignore`

**Interfaces:**
- npm scripts: `dev` (`astro dev`), `predev` (`npm run sync:tags`), `build` (`astro build && pagefind --site dist`), `prebuild` (`npm run sync:tags`), `preview` (`astro preview`), `check` (`astro check`), `test` (`tsx --test tests/*.test.ts`), `sync:tags` (`tsx scripts/sync-tags.ts`), `verify` (full chain from Global Constraints).
- `astro.config.mjs`: `site: 'https://jaxiq.com'`, `trailingSlash: 'always'`, `output: 'static'`, integrations `svelte()`, `sitemap()`, adapter `cloudflare()`.
- Dependencies: `astro@^5`, `@astrojs/svelte`, `@astrojs/sitemap`, `@astrojs/rss`, `@astrojs/cloudflare`, `svelte`, `turndown`, `js-yaml`. DevDependencies: `pagefind`, `tsx`, `typescript`, `@types/turndown`, `@types/js-yaml`.

- [ ] **Step 1: Write `package.json` and install dependencies**

Run: `npm install`

- [ ] **Step 2: Write Astro/TypeScript config and placeholder page**

`tsconfig.json` extends `astro/tsconfigs/strict`. `src/env.d.ts` contains `/// <reference types="astro/client" />`. `public/robots.txt` allows `/` and references `https://jaxiq.com/sitemap-index.xml`. `.gitignore` includes `node_modules/`, `dist/`, `.astro/`, `.env`, `tmp/`.

- [ ] **Step 3: Copy Hardinero stylesheet verbatim**

Copy `tmp/hardinero.css` to `src/styles/hardinero.css`. Do not edit rules.

- [ ] **Step 4: Verify scaffold**

Run: `npx astro check && npx astro build`
Expected: zero errors, `dist/index.html` exists.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json astro.config.mjs tsconfig.json src public .gitignore
git commit -m "chore: scaffold Astro project with Hardinero stylesheet"
```

---

### Task 2: Content collections schema and fixtures

**Files:**
- Create: `src/content.config.ts`, `src/lib/content.ts`, `src/content/posts/sample-post.md`, `src/content/pages/sample-page.md`, `src/assets/posts/sample.svg`
- Test: `tests/content-schema.test.ts`

**Interfaces:**
- `posts` collection schema per spec 4.1: `title`, `description`, `summary?`, `publishDate` (`z.coerce.date()`), `updatedDate?`, `draft` default `false`, `category`, `tags` default `[]`, `author` default `'Jaxiq New Zealand'`, `featuredImage` (`image().optional()`), `featuredImageAlt?`, `quickFacts?` `{ sun?, soil?, water?, harvestWindow?, difficulty? }`, `regionalWindows?` `Array<{ region, sowIndoors?, sowOutdoors?, transplant?, harvest? }>`, `faqs` default `[]` `Array<{ question, answer }>`, `canonicalUrl?` (`z.string().url().optional()`), `noindex` default `false`.
- `pages` schema per spec 4.2: `title`, `description`, `updatedDate?`, `draft` default `false`, `noindex` default `false`, `widget` enum `['none','contact','embed']` default `'none'`.
- `src/lib/content.ts`: `postPath(id: string): string` (`/${id}/`), `categoryPath(slug: string, page?: number): string` (`/${slug}/` or `/${slug}/page/${page}/`), `tagPath(slug: string, page?: number): string` (`/tag/${slug}/` or `/tag/${slug}/page/${page}/`).
- Loaders: `glob({ pattern: '**/*.md', base: './src/content/posts' })` and pages base `'./src/content/pages'`. `entry.id` is filename without extension.

- [ ] **Step 1: Write schema and fixture files**

Fixture post frontmatter includes every optional field once with `featuredImage: '../../assets/posts/sample.svg'`; fixture page uses `widget: none`.

- [ ] **Step 2: Verify schema validation**

Run: `npx astro sync && npx astro build`
Expected: build succeeds.

- [ ] **Step 3: Write path helper tests**

`tests/content-schema.test.ts` asserts:
- `postPath('hello') === '/hello/'`
- `categoryPath('growing-guides', 2) === '/growing-guides/page/2/'`
- `tagPath('tomatoes') === '/tag/tomatoes/'`
- `tagPath('tomatoes', 3) === '/tag/tomatoes/page/3/'`

Run: `npx tsx --test tests/content-schema.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/content.config.ts src/lib/content.ts src/content src/assets/posts tests/content-schema.test.ts
git commit -m "feat: add content collection schemas and path helpers"
```

---

### Task 3: Hardinero shell — BaseLayout, Header, Footer, homepage

**Files:**
- Create: `src/layouts/BaseLayout.astro`, `src/components/Header.astro`, `src/components/Footer.astro`, `src/components/HeaderCode.astro`, `src/components/FooterCode.astro`, `src/components/PostCard.astro`, `src/components/Pagination.astro`, `src/data/footer-links.json`, `src/styles/jaxiq.css`, `public/logo.png`, `public/og-default.jpg`
- Modify: `src/pages/index.astro`
- Test: `tests/visual-shell.test.ts`

**Interfaces:**
- `BaseLayout.astro` props: `{ title: string; description: string; canonicalUrl: string; ogImage?: string; noindex?: boolean; graph: object[] }`. Renders `lang="en-NZ"`, canonical, OG (`og:locale="en_NZ"`), Twitter `summary_large_image`, Google Fonts (Varela Round 400/700, Inter 400/500/600), imports `../styles/hardinero.css` and `../styles/jaxiq.css`, inline theme script (`localStorage.getItem('theme')` -> `document.documentElement.dataset.theme`), `<Header />`, `<main class="site-main container"><slot /></main>`, `<Footer />`, `<HeaderCode />` immediately before `</head>`, `<FooterCode />` immediately before `</body>`, and one JSON-LD block from `graph`.
- `HeaderCode.astro` / `FooterCode.astro`: valid Astro components with a single HTML comment explaining where to paste analytics/snippet code; render nothing else.
- `PostCard.astro` props: `{ entry: CollectionEntry<'posts'>; excerpt: string }`. Markup mirrors live: `article.post-card`, `a.post-thumbnail > img`, `h2.entry-title > a`, `.entry-excerpt p`.
- `Pagination.astro` props: `{ currentPage: number; totalPages: number; hrefFor: (page: number) => string }`. Renders `nav.navigation.pagination > h2.screen-reader-text + .nav-links` with `span.page-numbers.current`, numbered links, ellipsis, `a.next.page-numbers` (`→`). Page 1 href is `/` or archive root, never `/page/1/`.
- `Header.astro`: `header.site-header > .container.header-inner > .site-branding` (logo `/logo.png`, `a.custom-logo-link`) + `.header-right` with `nav.main-navigation` (Growing Guides `/growing-guides/`, Garden Planning `/garden-planning/`, Gardening Methods `/gardening-methods/`, Soil and Composting `/soil-fertiliser-and-compost/`), `button.theme-toggle` with sun/moon icons, search slot.
- `Footer.astro` props `{ latest: CollectionEntry<'posts'>[] }`: `footer.site-footer` with `.footer-widgets-area > .container.footer-grid` four `.footer-column` columns: What's Popular (latest 8), Seasonal Guides, Featured Growing Guides, Add Us (links from `src/data/footer-links.json` copied from live footer) + `.footer-inner` site-info: `© <year> Jaxiq New Zealand. All rights reserved. Optimized by <a href="https://leoneil.com">Leoneil</a>`.
- `jaxiq.css`: additions for new functional components only; colors/spacing use Hardinero variables.

- [ ] **Step 1: Write components and homepage**

Homepage renders `section.hero-section.hero-grid-layout` with exact live text: "Welcome to Jaxiq New Zealand" and "Bringing New Zealanders together through gardening.", hero image (`src/assets/posts/hero.jpg`, downloaded from live hero URL) in `.hero-image-column > img.hero-custom-image`; then `.post-grid` of PostCards and Pagination. Query posts sorted by `publishDate` desc, filter `!draft`, slice 15 per page.

- [ ] **Step 2: Write built-output test**

`tests/visual-shell.test.ts` reads `dist/index.html` and asserts: contains `lang="en-NZ"`, `class="site-header"`, `class="hero-grid-layout"`, `class="post-grid"`, `class="site-footer"`, four `footer-column` occurrences, `class="navigation pagination"`, `https://leoneil.com`, no `name="robots" content="noindex"`.

Run: `npx astro build && npx tsx --test tests/visual-shell.test.ts`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add src/layouts src/components src/data src/styles src/pages/index.astro src/assets public tests/visual-shell.test.ts
git commit -m "feat: port Hardinero shell to Astro"
```

---

### Task 4: WordPress export script

**Files:**
- Create: `scripts/export-wp.mjs`, `tests/export.test.ts`
- Produces: `tmp/wp-cache/{posts,pages,categories,tags,media}.json`, `tmp/wp-cache/media-files.json`, `src/assets/posts/**`

**Interfaces:**
- Exports `withRetry(fn, { retries = 5, baseDelayMs = 500, sleep = (ms) => new Promise(r => setTimeout(r, ms)) })`; retries on error `status` in `[429,500,502,503,504]` or network error; delay `baseDelayMs * 2 ** attempt`; rethrows last error.
- Exports `fetchJsonCached(name, url, { cacheDir = 'tmp/wp-cache', perPage = 10, fetchImpl = fetch, retry = withRetry })`: cached JSON returned if present; else fetch pages until `X-WP-TotalPages`, checkpoint after each page, combine.
- Exports `fetchMediaFiles(items, { outDir = 'src/assets/posts', cacheFile = 'tmp/wp-cache/media-files.json', fetchImpl = fetch, retry = withRetry })`: downloads `source_url` flat into `outDir`; filename = slugified basename; if file exists or collision with different attachment id, insert `-<id>` before extension; records `{ id, url, local }`; on final failure logs `WARN media <url>` and keeps original URL.
- CLI `node scripts/export-wp.mjs`: if `tmp/wp-export.xml` exists parse WXR `<item>` entries (regex per item for title, link, content:encoded, post_date, status, categories); else fetch REST `/posts`, `/pages`, `/categories`, `/tags`, `/media` (terms `per_page=100`). Writes cache JSON. No HTML conversion here.

- [ ] **Step 1: Write failing tests**

`tests/export.test.ts`:
```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withRetry, fetchJsonCached } from '../scripts/export-wp.mjs';

test('withRetry retries 500 then succeeds', async () => {
  let n = 0;
  const r = await withRetry(async () => (++n < 3 ? Promise.reject(Object.assign(new Error('x'), { status: 500 })) : 'ok'), { sleep: async () => {} });
  assert.equal(r, 'ok'); assert.equal(n, 3);
});

test('withRetry does not retry 404', async () => {
  let n = 0;
  await assert.rejects(() => withRetry(async () => { n++; throw Object.assign(new Error('nf'), { status: 404 }); }, { sleep: async () => {} }));
  assert.equal(n, 1);
});
```
Add checkpoint test: `fetchJsonCached` called twice with stub `fetchImpl` fetches only once; partial checkpoint with 2 pages resumes at page 3 without duplicates. Add flat media test: two different attachment IDs with same basename produce two distinct files in `outDir` (no subfolders).

- [ ] **Step 2: Run tests to verify failure**

Run: `npx tsx --test tests/export.test.ts`
Expected: FAIL module not found.

- [ ] **Step 3: Implement export script**

Use `node:fs/promises`, `node:path`. Checkpoints stored as `{ pages: [[...], [...]] }`. On download catch after retries, record warning.

- [ ] **Step 4: Run tests to verify pass**

Run: `npx tsx --test tests/export.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/export-wp.mjs tests/export.test.ts
git commit -m "feat: add resilient WordPress export script"
```

---

### Task 5: HTML-to-Markdown converter and FAQ extractor

**Files:**
- Create: `scripts/convert-to-md.mjs`, `tests/convert.test.ts`
- Produces: `src/content/posts/*.md`, `src/content/pages/*.md`, `src/data/categories.json`, `src/data/tags.json`, `tmp/legacy-urls.json`, `tmp/migration-report.json`

**Interfaces:**
- `extractFaqs(html: string): { faqs: { question: string; answer: string }[]; html: string }`: finds `<script type="application/ld+json">` blocks whose JSON has `@type === 'FAQPage'` (or `@graph` containing one), maps `mainEntity` to `{question, answer}`, decodes HTML entities, removes those script blocks.
- `stripWpNoise(html: string): string`: removes all `<script>`/`<style>` blocks, WordPress shortcodes `[...]`, empty paragraphs.
- `htmlToMarkdown(html: string, opts: { rewriteImage: (src: string) => string }): string`: Turndown (`atx` headings, fenced code blocks, `-` bullets), custom image rule applying `rewriteImage`.
- `toPost(post, { categories, tags, media, images }): { slug: string; markdown: string; warnings: string[] }`: frontmatter `title`, `description` (`yoast_head_json?.description` or stripped excerpt), `publishDate` (`post.date`), `updatedDate` (`post.modified` when different), `draft: post.status !== 'publish'`, `category` (first category slug; fallback `uncategorized`), `tags` (slugs), `featuredImage` relative local path `'../../assets/posts/<file>'` when local map has it else original URL + warning, `featuredImageAlt`, `faqs`; body from `extractFaqs` -> `stripWpNoise` -> `htmlToMarkdown`.
- Inline body images rewritten to relative `'../../assets/posts/<file>'` from media map; unresolved kept as original URL + warning.
- `toPage(page, { media }): { slug, markdown }`: frontmatter per pages schema; `widget: 'contact'` for `contact-us`, `'embed'` for `embed-link`, else `'none'`.
- `collectLegacyUrls({ posts, pages, categories, tags }): string[]`: root paths for every published post/page, category/tag with >=1 published post, pagination pages (`/page/N/`, `/<cat>/page/N/`, `/tag/<tag>/page/N/`) with page size 15, plus `/feed/`, `/feed`, `/comments/feed/`, `/wp-sitemap.xml`.
- `toTagsJson(tags): { slug: string; name: string }[]`: initial `src/data/tags.json` from WP tag terms (slug + WP name, preserving API order); sync script later appends missing slugs only.
- CLI `node scripts/convert-to-md.mjs`: reads `tmp/wp-cache/*.json`, writes Markdown files, writes `src/data/categories.json` (`[{ slug, name, description }]` for count > 0), `src/data/tags.json`, `tmp/legacy-urls.json`, `tmp/migration-report.json` (`{ posts, pages, imagesDownloaded, faqsExtracted, missingDescriptions: string[], missingImages: string[], warnings: string[] }`).

- [ ] **Step 1: Write failing tests**

`tests/convert.test.ts` asserts:
- `extractFaqs` returns 2 FAQs, removes only the FAQ script from fixture with FAQPage script + Article script; `&amp;` decodes to `&`.
- `stripWpNoise` removes `[contact-form-7 id="1"]` and `<script>` tags.
- `toPost` sets `draft: true` for status `draft`; uses `uncategorized` with empty categories; warns and keeps original URL when image missing from media map; local images resolve to `../../assets/posts/<file>` with no subfolder.
- `collectLegacyUrls` excludes zero-post categories and never emits `/page/1/`.
- `toTagsJson` preserves names and order.

- [ ] **Step 2: Run tests to verify failure**

Run: `npx tsx --test tests/convert.test.ts`
Expected: FAIL module missing.

- [ ] **Step 3: Implement converter**

Hand-write minimal YAML frontmatter serializer (quote strings with `: `, leading specials, or double quotes; booleans; arrays; nested objects). No YAML dependency here.

- [ ] **Step 4: Run tests to verify pass**

Run: `npx tsx --test tests/convert.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/convert-to-md.mjs tests/convert.test.ts
git commit -m "feat: convert WordPress HTML to Markdown with FAQ extraction"
```

---

### Task 6: Run migration on live site

**Files:**
- Modify: `src/content/posts/*.md`, `src/content/pages/*.md`, `src/assets/posts/**`, `src/data/categories.json`, `src/data/tags.json`, `tmp/legacy-urls.json`, `tmp/migration-report.json`
- Delete: fixtures from Task 2 (`sample-post.md`, `sample-page.md`, `sample.svg`)
- Test: full build

**Interfaces:** Consumes Task 4 and 5 CLIs.

- [ ] **Step 1: Run exporter**

Run: `node scripts/export-wp.mjs`
Expected: `tmp/wp-cache/posts.json` populated (126 published + any drafts), 8 pages, media flat in `src/assets/posts/`. If REST returns 500, script retries; rerun resumes.

- [ ] **Step 2: Run converter**

Run: `node scripts/convert-to-md.mjs`
Expected: 126+ post `.md` files in `src/content/posts/`, 8 page `.md` files, `tags.json`, `categories.json`, report written.

- [ ] **Step 3: Validate content**

Run: `npx astro check && npx astro build`
Expected: zero Zod errors; all referenced local images exist. Fix converter bugs and rerun from cache, not by hand-editing posts.

- [ ] **Step 4: Commit**

```bash
git add src/content src/assets/posts src/data/categories.json src/data/tags.json
git commit -m "feat: migrate WordPress posts, pages and media"
```

---

### Task 7: Build-time tag sync and auto-linking

**Files:**
- Create: `src/lib/tags.ts`, `scripts/sync-tags.ts`, `src/lib/rehype-auto-link-tags.ts`
- Modify: `astro.config.mjs` (register rehype plugin), `package.json` (already has scripts from Task 1; confirm)
- Tests: `tests/tags.test.ts`, `tests/rehype-auto-link-tags.test.ts`

**Interfaces:**
- `src/lib/tags.ts`:
  - `export interface TagEntry { slug: string; name: string }`
  - `export function humanizeTag(slug: string): string` — lowercase, hyphens to spaces.
  - `export function normalizeTag(raw: string): string` — trim, lowercase, collapse whitespace, spaces to hyphens; returns `''` for blank.
  - `export function mergeTags(existing: TagEntry[], incoming: string[]): { tags: TagEntry[]; added: boolean }` — preserve existing entries/names/order; skip blanks and duplicate slugs (incoming or existing); append missing with `{ slug, name: humanizeTag(slug) }`; `added` true only when at least one appended.
- `scripts/sync-tags.ts` CLI: read `src/content/posts/**/*.md` (recursive), for each parse leading `---` YAML block with `js-yaml` `load`, collect `frontmatter.tags` when array of strings, ignore posts without tags; load existing `src/data/tags.json` (empty array if missing); call `mergeTags`; write pretty JSON only when `added` is true. Also export `readTagsFromFrontmatter(markdown: string): string[]` for tests.
- `src/lib/rehype-auto-link-tags.ts`:
  - `export function autoLinkTree(tree: HastNode, tags: TagEntry[], opts?: { maxPerTag?: number; maxTotal?: number }): void` — default `maxPerTag = 2`, `maxTotal = 25`.
  - `export default function rehypeAutoLinkTags(options?: { tags?: TagEntry[]; postsDir?: string })` — returns transformer `(tree, file)`; loads tags from `src/data/tags.json` synchronously when `options.tags` absent (node:fs, JSON); acts only if normalized `file.path` includes `src/content/posts/` (resolve relative paths against `process.cwd()`); walk skips subtrees `a`, `h1`-`h6`, `pre`, `code`, `script`, `style`, class containing `verdict` or `meta-box`; builds regex from names sorted longest first, case-insensitive, Unicode `\p{L}\p{N}_` lookarounds; text nodes split into text + `<a href="/tag/<slug>/" rel="tag">matched text</a>` elements; per-tag/total caps tracked across tree. Never mutates tag list or posts.
- `astro.config.mjs`: add `import rehypeAutoLinkTags from './src/lib/rehype-auto-link-tags.ts'` and `markdown: { rehypePlugins: [rehypeAutoLinkTags] }`.

- [ ] **Step 1: Write tag sync tests**

`tests/tags.test.ts` asserts:
- missing tags appended with humanized names (`'green-beans'` -> `'green beans'`)
- existing entries keep names and order even when incoming slug matches with different case/spaces
- duplicates within incoming and against existing ignored
- blank/whitespace-only tags ignored
- `added` false when nothing new; `humanizeTag('Cover-Crops') === 'cover crops'`; `readTagsFromFrontmatter` returns `[]` when no tags.

Run: `npx tsx --test tests/tags.test.ts`
Expected: FAIL module missing.

- [ ] **Step 2: Write auto-link tests**

`tests/rehype-auto-link-tags.test.ts` constructs HAST trees with `autoLinkTree` and asserts:
- case-insensitive match preserves original matched text
- longest match wins (`green bean` over `bean`)
- whole-word only (`beans` not linked by tag `bean`)
- per-tag cap 2, total cap 25
- skipped subtrees: existing `a`, `h1`, `h2`, `pre`, `code`, inline `code`, `script`, `style`, element class `verdict`, element class `meta-box`; no link when match only inside skipped elements.

Run: `npx tsx --test tests/rehype-auto-link-tags.test.ts`
Expected: FAIL module missing.

- [ ] **Step 3: Implement sync, plugin, and config wiring**

`scripts/sync-tags.ts` uses `tsx` runtime; run CLI `npm run sync:tags` once to confirm `src/data/tags.json` is written/updated.

- [ ] **Step 4: Verify tests and build-time sync**

Run: `npm run sync:tags && npx tsx --test tests/tags.test.ts tests/rehype-auto-link-tags.test.ts`
Expected: PASS; second `npm run sync:tags` does not rewrite the file (mtime unchanged).

- [ ] **Step 5: Commit**

```bash
git add src/lib/tags.ts src/lib/rehype-auto-link-tags.ts scripts/sync-tags.ts astro.config.mjs tests/tags.test.ts tests/rehype-auto-link-tags.test.ts
git commit -m "feat: add build-time tag sync and rehype tag auto-linking"
```

---

### Task 8: Build-time related posts module and component

**Files:**
- Create: `src/lib/related-posts.ts`, `src/components/RelatedPosts.astro`
- Tests: `tests/related-posts.test.ts`
- Modify: `src/styles/jaxiq.css` (`.related-posts` spacing only)

**Interfaces:**
- `src/lib/related-posts.ts`:
  - `export const RELATED_HEADING = 'Check more of these reviews:';`
  - `export interface RelatedPostInput { id: string; data: { title: string; publishDate: Date | string; draft?: boolean; category?: string; tags?: string[]; featuredImage?: unknown; featuredImageAlt?: string; description?: string } }`
  - `export function getRelatedPosts<T extends RelatedPostInput>(current: T, all: T[], opts?: { limit?: number; now?: Date }): T[]` — default `limit = 8`.
  - Filter pool: remove current id, `draft === true`, future `publishDate > now`, duplicate ids (keep first).
  - Frequencies over filtered pool; shared tag adds `poolSize / tagFrequency`; same non-empty category adds `2`; title words = lowercase alphanumeric (`/[a-z0-9]+/g`), length >= 3, unique per title; shared word adds `0.5 * (poolSize / wordFrequency)`.
  - Keep positive scores; sort score desc, `publishDate` desc, `id` asc (localeCompare simple `<`/`>` deterministic).
  - Take `limit`; fallback fill newest same-category posts then newest remaining public posts, no duplicates; `limit <= 0` returns `[]`.
- `src/components/RelatedPosts.astro`:
  - Props `{ posts: CollectionEntry<'posts'>[] }`.
  - Returns nothing when `posts.length === 0`.
  - Imports `RELATED_HEADING` from `src/lib/related-posts.ts` and renders `<section class="related-posts" aria-labelledby="related-posts-heading"><h2 id="related-posts-heading">{RELATED_HEADING}</h2><ul class="post-grid">` each `<li class="post-card">` with `<a href={`/${post.id}/`}>`; featured image when present via Astro `<Image>` (`loading="lazy"`, `decoding="async"`, `widths={[320, 640, 960]}`, `sizes="(max-width: 768px) 100vw, 320px"`, `alt={featuredImageAlt || title}`); title in `h3.entry-title`; text-only card when no image.
  - Uses existing `.post-grid`/`.post-card` CSS; no client JS.

- [ ] **Step 1: Write related posts tests**

`tests/related-posts.test.ts` asserts:
- current post, drafts, future posts, duplicate ids excluded (current never in results)
- rare shared tag outranks common shared tag
- same category bonus and shared title words raise rank
- limit enforcement and limit 0 -> `[]`; fewer candidates -> fewer results
- equal scores break by newest publish date, then id ascending
- fallback picks newest same-category first, then newest remaining public posts, never duplicates, never drafts/future/current
- `RELATED_HEADING === 'Check more of these reviews:'`

Run: `npx tsx --test tests/related-posts.test.ts`
Expected: FAIL module missing.

- [ ] **Step 2: Implement module and component**

- [ ] **Step 3: Run tests**

Run: `npx tsx --test tests/related-posts.test.ts`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lib/related-posts.ts src/components/RelatedPosts.astro tests/related-posts.test.ts src/styles/jaxiq.css
git commit -m "feat: add build-time related posts ranking and component"
```

---

### Task 9: Post/Page layouts, SEO graph and GEO components

**Files:**
- Create: `src/lib/schema.ts`, `src/components/SchemaGraph.astro`, `src/components/QuickFacts.astro`, `src/components/RegionalTable.astro`, `src/components/FaqSection.astro`, `src/components/AuthorBox.astro`, `src/layouts/PostLayout.astro`, `src/layouts/PageLayout.astro`
- Tests: `tests/schema.test.ts`
- Modify: `src/styles/jaxiq.css`

**Interfaces:**
- `src/lib/schema.ts` exports `buildSchemaGraph(input: { site: string; canonicalUrl: string; post?: { title: string; description: string; publishDate: Date; updatedDate?: Date; image?: string; category: string; tags: string[]; author: string; faqs: { question: string; answer: string }[] }; breadcrumbs?: { name: string; url: string }[] }): object[]`. Always `Organization` (`@id https://jaxiq.com/#organization`, name `Jaxiq New Zealand`, url, logo `https://jaxiq.com/logo.png`, `inLanguage: 'en-NZ'`) and `WebSite` (`@id https://jaxiq.com/#website`). With `post`: `Article` per spec 5.1.2 (`@id ${canonicalUrl}#article`, ISO dates, organization refs, `mainEntityOfPage`, `articleSection`, `keywords`, `inLanguage`). With `post.faqs.length > 0`: `FAQPage` (`@id ${canonicalUrl}#faq`, `mainEntity` Question/Answer). With `breadcrumbs`: `BreadcrumbList` (`@id ${canonicalUrl}#breadcrumb`). Also exports `faqMatchesVisible(faqs, visibleHtml): boolean` (strip script tags, decode `&amp; &lt; &gt; &#39; &quot; &nbsp;`, collapse whitespace, require every question/answer substring).
- `SchemaGraph.astro` props `{ graph: object[] }` renders exactly one `<script type="application/ld+json" set:html={JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })} />`.
- `PostLayout.astro` props `{ entry: CollectionEntry<'posts'>; related: CollectionEntry<'posts'>[] }`. Order: `article.single-post-container.content-width-full` > `header.entry-header` (`h1.single-title`, `.post-meta` top meta if desired) -> optional `.summary-callout` when `summary` -> `QuickFacts` -> `figure.single-thumbnail` -> `div.post-content` rendered Markdown -> trailer slot/content -> `<RelatedPosts posts={related} />` -> `.meta-box` (categories/tags/date links). `FaqSection` and `RegionalTable` stay in content flow where present; `FaqSection` renders `<section aria-labelledby="faq-heading">`, `<h2 id="faq-heading">Frequently Asked Questions</h2>`, visible `<dl>` with exact `frontmatter.faqs` text. `AuthorBox` after related/meta as low-priority block.
- `PageLayout.astro` props `{ entry: CollectionEntry<'pages'> }`; `widget` renders ContactForm (`'contact'`), embed slot (`'embed'`), or nothing.
- `QuickFacts.astro` props `{ facts: { sun?, soil?, water?, harvestWindow?, difficulty? } }` semantic `<dl>` grid labels Sun, Soil, Water, Harvest, Difficulty.
- `RegionalTable.astro` props `{ windows: RegionalWindow[] }` renders `<table>` columns Region, Sow Indoors, Sow Outdoors, Transplant, Harvest; optional `data-regional-static` attribute on wrapper.
- Breadcrumbs: Home -> Category (skip link if category empty) -> Post; tags/categories use `categoryPath`/`tagPath`/`postPath`.
- Related posts: `getRelatedPosts(entry, allPosts)` called in the route; layout receives `related`.

- [ ] **Step 1: Write schema tests**

`tests/schema.test.ts` asserts: Organization + WebSite always present; Article `@id`, ISO `datePublished`, author `@id`; FAQPage only when faqs non-empty with matching `acceptedAnswer.text`; breadcrumb positions start at 1; `faqMatchesVisible` true for `<p>Tom &amp; Jerry</p>` with answer `Tom & Jerry`, false when missing.

Run: `npx tsx --test tests/schema.test.ts`
Expected: FAIL module missing.

- [ ] **Step 2: Implement schema builder, layout and components**

- [ ] **Step 3: Run schema tests and type check**

Run: `npx tsx --test tests/schema.test.ts && npx astro check`
Expected: PASS. Rendered post-page assertions stay in Task 10's `scripts/verify-jsonld.mjs`.

- [ ] **Step 4: Commit**

```bash
git add src/lib/schema.ts src/components src/layouts tests/schema.test.ts
git commit -m "feat: add post layouts, JSON-LD graph and GEO components"
```

---

### Task 10: Routes, pagination, archive pages, RSS, sitemap, 404

**Files:**
- Create: `src/pages/[...slug].astro`, `src/pages/page/[page].astro`, `src/pages/rss.xml.ts`, `src/pages/404.astro`, `src/lib/routes.ts`, `scripts/verify-jsonld.mjs`
- Modify: `src/pages/index.astro`, `astro.config.mjs` (sitemap filter)
- Tests: `tests/routes.test.ts`, `tests/verify-built.test.ts`

**Interfaces:**
- `src/lib/routes.ts`: `PAGE_SIZE = 15`; `paginate<T>(items: T[], size = PAGE_SIZE): T[][]`; `buildListingPaths<T>(base: string, items: T[])` returns `{ path, items, page, totalPages }[]` excluding empty items and page-1 duplicate (`base` is page 1; page N is `${base}page/${n}/`). Base for tags is `/tag/${slug}/`.
- `src/pages/[...slug].astro` `getStaticPaths()` returns:
  - posts: path `entry.id`, props `{ kind: 'post', entry }` (exclude draft; pass `related = getRelatedPosts(entry, allPublicPosts)` in props or compute in page).
  - pages: path `entry.id`, props `{ kind: 'page', entry }`.
  - categories with >=1 published post: page 1 `<slug>` and `<slug>/page/<n>`, props `{ kind: 'archive', title, description, items, page, totalPages, hrefFor }`.
  - tags with >=1 published post: path `tag/<slug>` and `tag/<slug>/page/<n>`, same props.
  - Uses `tags.json` descriptions/names where present; counts from frontmatter tags.
- `src/pages/page/[page].astro`: home pagination pages 2..total; page 1 in `index.astro`; no `/page/1/`.
- `src/pages/rss.xml.ts`: `GET` returns `new Response(rss({ title: 'Jaxiq New Zealand', site: 'https://jaxiq.com', items: posts.filter(!draft).map(...) }))` with link, pubDate, description.
- `astro.config.mjs` sitemap `filter` excludes `/api/` and `noindex` paths from `src/data/noindex.json` (written by converter; default `[]`).
- `scripts/verify-jsonld.mjs`: walks `dist/**/*.html`, fails invalid JSON-LD, more than one JSON-LD block, missing `@graph` on post pages, FAQPage text not matching visible HTML via `faqMatchesVisible`, related section absent on post pages, or a draft slug present in `dist/`; sitemap excludes `/api/` and noindex paths.

- [ ] **Step 1: Write route pagination test**

`tests/routes.test.ts` asserts `paginate` slices by 15, last page remainder, `buildListingPaths` rejects empty items and never yields `page/1`; tag base `/tag/x/` produces `/tag/x/page/2/`.

Run: `npx tsx --test tests/routes.test.ts`
Expected: FAIL module missing.

- [ ] **Step 2: Implement routes and verify build**

Run: `npm run build`
Expected: `dist/<post-slug>/index.html` for every post, all 8 pages, `dist/<category>/index.html`, `dist/tag/<tag>/index.html`, `dist/page/2/index.html`, `dist/rss.xml`, `dist/sitemap-index.xml`, `dist/404.html`; post pages contain `related-posts` section heading and auto-linked `/tag/...` anchors where tags match; `.verdict`/`.meta-box` bodies contain no auto-links.

- [ ] **Step 3: Verify schema and sitemap**

Run: `node scripts/verify-jsonld.mjs`
Expected: zero errors.

- [ ] **Step 4: Commit**

```bash
git add src/pages src/lib/routes.ts scripts/verify-jsonld.mjs astro.config.mjs tests/routes.test.ts tests/verify-built.test.ts
git commit -m "feat: add permalink-parity routes, archives, RSS and sitemap"
```

---

### Task 11: Pagefind site search and regional calendar island

**Files:**
- Create: `src/components/islands/SiteSearch.svelte`, `src/components/islands/RegionalCalendarFilter.svelte`
- Modify: `src/components/Header.astro`, `src/layouts/PostLayout.astro`, `src/styles/jaxiq.css`

**Interfaces:**
- `SiteSearch.svelte`: props `{ placeholder?: string }`; renders wrapper with input `class="search-field"` and results dropdown; debounced 150ms lazy `import('/pagefind/pagefind.js')`, `search(query)`, top 8 results (title, excerpt, url). Mounted in Header `client:idle`.
- `RegionalCalendarFilter.svelte`: props `{ windows: { region: string; sowIndoors?: string; sowOutdoors?: string; transplant?: string; harvest?: string }[] }`; region + month selects; renders same columns as `RegionalTable.astro`; onMount hides `[data-regional-static]` so only filtered table is visible; static table remains in DOM. Mounted `client:visible`.

- [ ] **Step 1: Implement islands and wire in**

Header search slot becomes `<SiteSearch client:idle />`. PostLayout renders static RegionalTable with `data-regional-static` plus filter when windows exist.

- [ ] **Step 2: Verify build and Pagefind index**

Run: `npm run build`
Expected: `dist/pagefind/pagefind.js` exists; post page HTML contains static `<table>` rows; no eager hydration for regional filter.

- [ ] **Step 3: Commit**

```bash
git add src/components src/layouts src/styles
git commit -m "feat: add Pagefind search and regional planting filter islands"
```

---

### Task 12: Contact form and endpoint (Turnstile + Resend)

**Files:**
- Create: `src/lib/validate.ts`, `src/lib/turnstile.ts`, `src/pages/api/contact.ts`, `src/components/islands/ContactForm.svelte`, `.env.example`, `wrangler.jsonc`
- Modify: `src/layouts/PageLayout.astro`
- Tests: `tests/validate.test.ts`

**Interfaces:**
- `src/lib/validate.ts`: `validateContact(body: unknown): { ok: true; value: { name: string; email: string; message: string; token: string } } | { ok: false; errors: string[] }` (name 1-100, email regex, message 1-5000, token non-empty).
- `src/lib/turnstile.ts`: `verifyTurnstile(token: string, secret: string): Promise<boolean>` POST form-encoded to `https://challenges.cloudflare.com/turnstile/v0/siteverify`.
- `src/pages/api/contact.ts`: `prerender = false`; POST parses JSON, validates, verifies Turnstile via `context.locals.runtime.env.TURNSTILE_SECRET_KEY`, sends via Resend `POST https://api.resend.com/emails` (`RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `CONTACT_TO_EMAIL`); returns `{ ok: true }` 200; 400 validation/turnstile; 500 send failure without details.
- `wrangler.jsonc`: `name = "astro-jaxiq"`, `compatibility_date = "2026-12-01"`, `compatibility_flags = ["nodejs_compat"]`, `main = "./dist/_worker.js/index.js"`, `assets = { directory: "./dist", binding: "ASSETS" }`; no `pages_build_output_dir`, no D1 binding. Deployment target is Cloudflare Workers (`wrangler deploy`), not Pages.
- `.env.example`: `PUBLIC_TURNSTILE_SITE_KEY=`, `TURNSTILE_SECRET_KEY=`, `RESEND_API_KEY=`, `CONTACT_TO_EMAIL=`, `CONTACT_FROM_EMAIL=`.
- `ContactForm.svelte` props `{ siteKey: string }`; Turnstile script on mount, POST `/api/contact`, success/error states.
- Guestbook removed from scope; `/guestbook/` redirects to `/contact-us/`. No D1 database is required.

- [ ] **Step 1: Write validation tests**

`tests/validate.test.ts`: valid contact passes; bad email/empty message errors.

Run: `npx tsx --test tests/validate.test.ts`
Expected: FAIL module missing.

- [ ] **Step 2: Implement validation, contact endpoint, component, wrangler config**

- [ ] **Step 3: Run tests and build**

Run: `npm test && npx astro check && npx astro build`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add src/lib src/pages/api src/components/islands src/layouts/PageLayout.astro wrangler.jsonc .env.example tests/validate.test.ts
git commit -m "feat: add contact form endpoint with Turnstile"
```

---

### Task 13: Redirects, verification and handoff docs

**Files:**
- Create: `public/_redirects`, `scripts/verify-redirects.mjs`, `LAUNCH-CHECKLIST.md`, `MIGRATION-REPORT.md`
- Test: `npm run verify` against full build

**Interfaces:**
- `public/_redirects` rules: `/feed/ /rss.xml 301`, `/feed /rss.xml 301`, `/comments/feed/ /rss.xml 301`, `/wp-sitemap.xml /sitemap-index.xml 301`, `/author/* /about-us/ 301`, `/page/1/ / 301`, plus language-prefixed legacy URLs if present in Search Console inventory (confirm, do not guess).
- `scripts/verify-redirects.mjs`: reads `tmp/legacy-urls.json` and `public/_redirects`; checks `dist/<path>/index.html` or file exists, or a `_redirects` rule matches (exact or `*` prefix); prints missing list; exits 1 if any missing. Also scans `dist/**/*.html` internal `href="/..."` anchors for missing targets; strips query/hash.
- `MIGRATION-REPORT.md`: fill from `tmp/migration-report.json` (posts, pages, images downloaded, FAQs extracted, missing descriptions, warnings/missing images).
- `LAUNCH-CHECKLIST.md`: Cloudflare Workers deployment (`npm run build`, `npx wrangler deploy`), output `dist`, env vars/secrets via `wrangler secret put` or dashboard, Turnstile keys, Workers token needs `Workers Scripts: Edit`, custom domain/DNS cutover, GSC sitemap submission, Rich Results spot-check, `/feed/` redirect test.

- [ ] **Step 1: Write redirects and verify script**

- [ ] **Step 2: Run full verification suite**

Run:
```bash
npx astro check
npm test
npm run verify
```
Expected: all pass with zero errors; every URL in `tmp/legacy-urls.json` resolves to built file or redirect rule; build-time tag sync and related posts checks pass.

- [ ] **Step 3: Write handoff docs and commit**

```bash
git add public/_redirects scripts/verify-redirects.mjs LAUNCH-CHECKLIST.md MIGRATION-REPORT.md
git commit -m "chore: add redirects, verification script and launch docs"
```

---

### Task 14: Switch deployment from Cloudflare Pages to Workers

**Why:** Existing deployment workflow uses `wrangler deploy` with a Workers token. `pages_build_output_dir` makes Wrangler target the Pages API and fail with `Authentication error [code: 10000]` unless the token has `Cloudflare Pages: Edit`.

**Files:**
- Modify: `wrangler.jsonc`, `README.md`, `LAUNCH-CHECKLIST.md`, `MIGRATION-REPORT.md`
- Test: `npm run build`, `npx wrangler deploy --dry-run`, `npm run verify`

**Interfaces:**
- `wrangler.jsonc`: `name = "astro-jaxiq"`, `compatibility_date = "2026-12-01"`, `compatibility_flags = ["nodejs_compat"]`, `main = "./dist/_worker.js/index.js"`, `assets = { directory: "./dist", binding: "ASSETS" }`; remove `pages_build_output_dir`; no D1 binding.
- `README.md` / `LAUNCH-CHECKLIST.md`: document Workers build command `npm run build`, deploy command `npx wrangler deploy`, `wrangler secret put` for `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, build-time `PUBLIC_TURNSTILE_SITE_KEY` var, token permission `Workers Scripts: Edit`, custom domain via Workers route, and `/feed/` redirect verification.
- `public/_redirects` remains in `dist/` assets; verify redirects work on Workers static assets after deploy.

- [x] **Step 1: Update `wrangler.jsonc` to Workers config**

- [x] **Step 2: Update README, launch checklist, migration report**

- [x] **Step 3: Verify build and deploy config**

Run:
```bash
npm run verify
npx wrangler deploy --dry-run
```
Expected: verify passes; dry-run recognizes worker entry and static assets, and calls no Pages API.

- [x] **Step 4: Commit**

```bash
git add wrangler.jsonc README.md LAUNCH-CHECKLIST.md MIGRATION-REPORT.md docs/superpowers/plans/2026-12-22-jaxiq-astro-migration.md
git commit -m "chore: deploy to Cloudflare Workers instead of Pages"
```

---

## Self-Review Notes

- Spec coverage: 13 tasks map to the updated spec. Export (Task 4) handles WXR/REST retry/checkpoint and flat `src/assets/posts/` downloads; converter (Task 5) extracts FAQs, strips shortcodes/JSON-LD, writes categories/tags data; tags sync/auto-link (Task 7); related posts (Task 8); layouts/schema/GEO with post page order and footer credit/header/footer code blocks (Tasks 3, 9); routes/feeds/sitemap (Task 10); islands (Task 11); contact endpoint/Turnstile (Task 12); redirects/verify/docs (Task 13).
- Deviations from brief recorded in spec: top-level category URLs, no `/blog/`, no Tailwind, comments dropped, cookie consent banner not ported, WP popular-posts replaced with latest posts, images flat under `src/assets/posts/`.
- Types/names consistent: collection is `posts`; `CollectionEntry<'posts'>` everywhere; `buildSchemaGraph` shared; routes use `kind: 'post' | 'page' | 'archive'`; paths helpers `postPath`/`categoryPath`/`tagPath`; rehype and related-posts modules pure and unit-tested.
- Tests: `tsx --test tests/*.test.ts`; per-task single commands use `npx tsx --test`.
- External checks open: GPTranslate legacy URLs need Search Console inventory; `/wp-content/uploads/*` backlinks not redirected; rehype `file.path` must resolve under `src/content/posts/` (verify in Task 7 with real build).
