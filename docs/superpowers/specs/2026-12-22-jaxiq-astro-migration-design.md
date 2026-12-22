# Jaxiq WordPress to Astro Migration — Design

Date: 2026-12-22
Updated: 2026-12-23
Status: Approved
Source brief: `C:\Users\leone\Downloads\JAXIQ.COM WordPress to Astro Migration Scoping Plan.md`

## Intent

Migrate https://jaxiq.com (126 published posts, 8 pages, categories, tags, media) from WordPress to a static Astro 5 site. Keep the existing Hardinero WordPress theme look as a faithful visual clone. Preserve URLs, SEO tags, and structured data. Add build-time tag management, tag auto-linking, and related posts with zero runtime JavaScript.

## Goals

- Static HTML output for every post, page, category archive, tag archive, and paginated listing.
- No database for content. Posts and pages are Markdown files in Astro Content Collections.
- 1:1 URL parity with the live WordPress site.
- Unified JSON-LD `@graph` per page: `Organization`, `WebSite`, `Article`, `FAQPage`, `BreadcrumbList`.
- Svelte islands only for interactive widgets: site search (Pagefind), regional filter, contact form, guestbook.
- Build-time tag registry (`src/data/tags.json`) kept in sync with post frontmatter.
- Build-time auto-linking of tag names in rendered post bodies.
- Build-time related posts computed from tag, category, and title similarity.
- Content editable through PagesCMS (`.pages.yml`) on a git-backed repo.
- Deployable to Cloudflare Pages/Workers.

## Non-goals

- No redesign. Hardinero look is reproduced, not reinterpreted.
- No Tailwind. Hardinero's stylesheet is the styling layer.
- No comments system. WordPress comments are dropped.
- No WP "What's Popular" analytics widget. Footer shows the latest posts computed at build time.
- No translation plugin parity (GPTranslate). Legacy language-prefixed URLs redirect to English canonicals if present.
- No client-side JavaScript for tags, auto-linking, or related posts.
- Build-time tooling never edits source Markdown.

## Constraints

- Astro 5, `output: 'static'`, `site: 'https://jaxiq.com'`, `trailingSlash: 'always'`.
- `html lang="en-NZ"`, NZ date formatting, Southern Hemisphere seasonal wording preserved from imported content.
- Every `FAQPage` question/answer emitted in JSON-LD must appear verbatim in visible HTML.
- Drafts (`draft: true`) and `noindex: true` entries excluded from listings, sitemap, RSS, search index, tag sync, auto-linking, and related posts.
- Secrets never hardcoded; `.env.example` lists required variables.
- `FAQPage` schema comes only from extracted frontmatter, never duplicated raw `<script type="application/ld+json">` in Markdown.
- All post content lives in `src/content/posts/` (replaces the earlier `src/content/guides/` path).
- All downloaded post images live flat in `src/assets/posts/` with no per-post subfolders.

## Approaches Considered

1. **Port Hardinero CSS verbatim into Astro components with the same class names (chosen).**
   Fastest route to pixel parity. Stylesheet is 12.7 KB / 278 lines, no external assets, no build step. Low risk.
2. **Recreate Hardinero look in Tailwind.**
   More work, visual drift risk, extra config. Rejected.
3. **Refresh the theme while keeping structure.**
   User chose faithful clone. Rejected.

## Decisions

### Content and media

- **CSS:** copy `hardinero/style.css` to `src/styles/hardinero.css` unchanged. New functional components (summary callout, QuickFacts, FAQ, regional filter, related posts) get a separate `src/styles/jaxiq.css` using Hardinero variables.
- **Fonts:** Varela Round + Inter via Google Fonts link matching the live theme.
- **Markup:** Astro components reproduce live class names: `site-header`, `header-inner`, `site-branding`, `custom-logo`, `header-right`, `main-navigation`, `theme-toggle`, `header-search`, `search-field`, `hero-section hero-grid-layout`, `hero-content-column`, `hero-image-column`, `post-grid`, `post-card`, `post-thumbnail`, `entry-title`, `entry-excerpt`, `navigation pagination`, `nav-links`, `site-footer`, `footer-widgets-area`, `footer-grid`, `footer-column`, `widget-title`, `footer-inner`.
- **Post page structure:** title/header -> article content -> trailer -> `<RelatedPosts />` -> `.meta-box`.
- **Images:** converter downloads referenced media flat into `src/assets/posts/`. Filename collision gets `-<attachment-id>` appended before extension. Frontmatter/markdown image paths are `../../assets/posts/<file>`. Missing or external CDN media is kept as original URL and logged as a warning.
- **Category URLs:** keep live top-level pattern (`/growing-guides/`, `/garden-planning/`, `/gardening-methods/`, `/soil-fertiliser-and-compost/`, etc.), not `/category/<slug>/`.
- **Tag pages:** `/tag/<slug>/` with `/tag/<slug>/page/N/` pagination. Terms with zero published posts get no route. `src/data/tags.json` holds `[{ slug, name }]`; `src/data/categories.json` holds `[{ slug, name, description }]`.
- **Home pagination:** `/page/N/` like WordPress; no `/blog/` feed. Posts and pages stay at root-level `/<slug>/`.
- **Routing:** single catch-all `src/pages/[...slug].astro` generates posts, pages, category archives, category pagination, tag archives, and tag pagination.
- **Theme toggle:** Hardinero light/dark toggle with a small inline script (persisted in `localStorage`, sets `data-theme`). Visual default is light.
- **Search field:** header search uses `SiteSearch.svelte` backed by Pagefind (`client:idle`), keeping `search-field` appearance.
- **Footer columns:** What's Popular (latest 8 posts at build time), Seasonal Guides, Featured Growing Guides, Add Us. Link targets copied from live footer into `src/data/footer-links.json`.
- **Footer credit:** site-info reads `© <year> Jaxiq New Zealand. All rights reserved. Optimized by <a href="https://leoneil.com">Leoneil</a>`.
- **Third-party snippets:** `src/components/HeaderCode.astro` included just before `</head>` in `BaseLayout.astro`; `src/components/FooterCode.astro` just before `</body>`. Both empty by default.
- **Contact form:** replaces Contact Form 7 on `/contact-us/`; `ContactForm.svelte` posts to `/api/contact`, Turnstile verified, email via Resend API.
- **Guestbook:** `Guestbook.svelte` plus `/api/guestbook` with Cloudflare D1 `guestbook` table; new entries default `approved = 0`.
- **Comments:** dropped.
- **WordPress export:** prefers local WXR (`tmp/wp-export.xml`), falls back to batched REST (`per_page=10`, exponential backoff, checkpoint `tmp/wp-cache/`). Images downloaded from referenced URLs (including `cdn.diffusedcreations.com`) into `src/assets/posts/`.
- **FAQ extraction:** parse `FAQPage` JSON-LD from legacy HTML into `faqs[]`, remove those script blocks from body HTML, strip WordPress shortcodes.
- **Dependencies:** `astro`, `@astrojs/svelte`, `svelte`, `@astrojs/sitemap`, `@astrojs/rss`, `@astrojs/cloudflare`, `pagefind`, `turndown`. Dev/test: `js-yaml`, `@types/js-yaml`, `tsx`, `typescript`, `@types/turndown`. No Tailwind, no cheerio, no AST-walk dependency, no test framework beyond `node:test`.

### Build-time tag system

**Tag registry (`src/data/tags.json`):**
- Shape: `[{ slug: string, name: string }]`. Existing entries keep slug, name, and order. No tag is removed or renamed.
- Pure module `src/lib/tags.ts` exports `mergeTags(existing, tags)` returning `{ tags, added }` and `humanizeTag(slug)` returning slug lowercased with hyphens to spaces.
- Incoming tags are trimmed, lowercased, whitespace collapsed, spaces to hyphens. Blank tags and duplicate slugs (within a post or against existing entries) are ignored.
- Missing slugs append with `name = humanizeTag(slug)`.
- `scripts/sync-tags.ts` (run with `tsx`) scans `src/content/posts/**/*.md`, parses leading YAML frontmatter with `js-yaml`, reads `tags`, ignores posts without tags, merges, writes `src/data/tags.json` only when `added` is true.
- `package.json`: `"sync:tags": "tsx scripts/sync-tags.ts"`, `"predev": "npm run sync:tags"`, `"prebuild": "npm run sync:tags"`.
- Tag list loads after sync and before Markdown rendering: rehype plugin reads `src/data/tags.json` synchronously when Astro config loads; `predev`/`prebuild` guarantee freshness.

**Auto-linking (`src/lib/rehype-auto-link-tags.ts`):**
- Rehype plugin wired in `astro.config.mjs` under `markdown.rehypePlugins`.
- Applies only when processed file path is under `src/content/posts/`.
- Tag names come from `src/data/tags.json`; target is `/tag/<slug>/`.
- One regex built from tag names sorted longest first, case-insensitive, whole-word boundaries via `\p{L}\p{N}_` lookarounds, Unicode flag.
- Preserves matched text; emits `<a href="/tag/<slug>/" rel="tag">`.
- Caps per post tree: 2 links per tag, 25 total.
- Skips subtrees: `a`, `h1`–`h6`, `pre`, `code`, `script`, `style`, and elements whose class contains `verdict` or `meta-box`.
- Hand-rolled AST walk over `children`; splits text nodes into text/link nodes in place. No client-side JavaScript. Source Markdown never modified.

### Build-time related posts

**Pure module** `src/lib/related-posts.ts`:
- `getRelatedPosts(current, all, { limit = 8, now = new Date() })` returns up to `limit` posts.
- Input posts expose `id` and `data: { title, publishDate, draft?, category?, tags?, featuredImage?, featuredImageAlt? }`.
- Filter pool: drop current ID, drafts, future posts (`publishDate > now`), duplicate IDs (keep first).
- Frequencies computed over filtered pool.
- Score per candidate:
  - Shared tags: each adds `poolSize / tagFrequency`.
  - Same category (non-empty): fixed bonus `2`.
  - Shared title words: lowercase alphanumeric words, length >= 3, unique per title; each shared word adds `0.5 * (poolSize / wordFrequency)`.
- Keep positive scores only. Sort score desc, then `publishDate` desc, then `id` asc.
- Take up to `limit`.
- Fallback fill: newest same-category posts, then newest remaining public posts; no duplicates.
- Fewer than `limit` when fewer candidates exist. `limit <= 0` returns `[]`.

**Component** `src/components/RelatedPosts.astro`:
- Renders nothing when list empty.
- `<section class="related-posts" aria-labelledby="related-posts-heading">` with `<h2 id="related-posts-heading">Check more of these reviews:</h2>` and `<ul class="post-grid">` of `<li class="post-card">`.
- Card links to `/${post.id}/`, shows title, featured image when present via Astro `<Image>` with `loading="lazy"`, `decoding="async"`, responsive widths, `alt` from `featuredImageAlt` fallback post title. No image -> text-only card.
- Reuses Hardinero `.post-grid`/`.post-card`; extra CSS limited to small `.related-posts` spacing rule in `jaxiq.css`.
- No self-link; drafts and future posts excluded by ranking module.
- Placed after article content/trailer and before `.meta-box`.

### Verification and tests

- `npm test` runs `tsx --test tests/*.test.ts`.
- Unit tests:
  - `tests/content-schema.test.ts`: path helpers.
  - `tests/tags.test.ts`: missing tags, existing names/order preserved, duplicates, blanks, humanized names.
  - `tests/rehype-auto-link-tags.test.ts`: case-insensitive, longest match, whole-word boundaries, per-tag cap, total cap, skipped elements (`a`, headings, `pre`, `code`, inline code, `script`, `style`, `.verdict`, `.meta-box`).
  - `tests/related-posts.test.ts`: exclusions, rare tag beats common, category bonus and title overlap improve rank, limit enforcement, newest-first tie break, slug-ascending tie break, same-category fallback then newest remaining, fewer-than-limit, limit zero.
- `npm run verify` runs tag sync, `astro check`, unit tests, production build (with Pagefind), JSON-LD/FAQ parity check, redirect/internal-link verification.

## Live Site Inventory (recon 2026-12-22)

- WP REST reachable: 126 posts, 8 pages, 651 media, 100+ tags.
- Categories with published posts: growing-guides (69), garden-planning (23), gardening-methods (13), soil-fertiliser-and-compost (10), seasonal-guides (8), pest-and-plant-problems (7), uncategorized (1). tools-and-equipment has 0.
- Pages: guestbook, embed-link, contact-us, about-us, disclaimer, affiliate-disclosure, terms-and-conditions, privacy-policy.
- Home: hero "Welcome to Jaxiq New Zealand" / "Bringing New Zealanders together through gardening." + post grid + pagination (9 pages).
- Theme Hardinero has dark mode, header search, header banner, cookie banner, comment styles. Comments and cookie consent banner not ported.

## Risks and Open Items

- GPTranslate language-prefixed legacy URLs need Search Console inventory before adding redirects.
- Backlinks to `/wp-content/uploads/*` media are not redirected.
- Rehype `file.path` form must resolve under `src/content/posts/`; fix filtering before enabling globally.
- Flat `src/assets/posts/` relies on unique WP attachment filenames; collision suffix handles the rest.

## Remaining for Builder

- Exact pagination markup follows live WP `nav-links` output.
- Fonts from Google Fonts; self-hosting deferred.
- Footer link lists copied from live site.
