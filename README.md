# Jaxiq New Zealand — Astro Site

Static Astro 5 site for [jaxiq.com](https://jaxiq.com), a New Zealand gardening resource. The site is a faithful port of the Hardinero WordPress theme with 1:1 URL parity for existing posts, pages, categories, tags and pagination.

## Stack

- Astro 5 with Cloudflare adapter
- Svelte 5 islands (site search, regional planting filter, contact form, guestbook)
- Pagefind static search
- Content collections for Markdown posts and pages
- Rehype plugin for automatic tag links
- Schema.org JSON-LD (Organization, WebSite, Article, FAQPage, BreadcrumbList)
- Cloudflare D1 for guestbook entries
- Cloudflare Turnstile and Resend for forms

## Quick Start

```bash
npm install
npm run dev
```

The dev server runs at `http://localhost:4321`. Tags are synced from post frontmatter before `dev` and `build`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Sync tags, then start the Astro dev server |
| `npm run build` | Sync tags, build static site to `dist/`, then build Pagefind index |
| `npm run preview` | Preview the built site |
| `npm run check` | Run `astro check` |
| `npm test` | Run Node test suite with `tsx --test` |
| `npm run sync:tags` | Append missing tags from post frontmatter to `src/data/tags.json` |
| `npm run verify` | Full verification: sync, type check, tests, build, JSON-LD check, redirect/link check |

## Project Structure

```text
src/
  assets/posts/          Flat image storage for post media
  components/            Header, Footer, cards, schema, GEO components
  components/islands/    Svelte islands for interactive features
  content/posts/         Markdown posts (source slugs = permalink)
  content/pages/         Markdown pages
  data/                  tags.json, categories.json, noindex.json, footer links
  layouts/               Base, Post and Page layouts
  lib/                   Pure helpers: tags, routes, related posts, schema, validation
  pages/                 Routes, RSS, 404 and API endpoints
  styles/                Hardinero theme CSS + project overrides
scripts/
  export-wp.mjs          WordPress REST/WXR exporter with cache + retries
  convert-to-md.mjs      WordPress HTML to Markdown and FAQ extractor
  sync-tags.ts           Build-time tag sync
  verify-jsonld.mjs      Built HTML JSON-LD and FAQ verification
  verify-redirects.mjs   Legacy URL and internal link verification
public/
  _redirects             Cloudflare Pages redirect rules
  robots.txt
  logo.png, og-default.jpg
tests/                   Unit tests for libs, scripts and routes
migrations/              D1 SQL migrations
```

## Content Model

Posts live in `src/content/posts/<slug>.md`. The filename becomes the URL: `/slug/`.

Post frontmatter supports:

- `title`, `description`, optional `summary`
- `publishDate`, optional `updatedDate`
- `draft` (default `false`)
- `category` (category slug, served at `/<category-slug>/`)
- `tags` (array of tag slugs, served at `/tag/<slug>/`)
- `author`, `featuredImage`, `featuredImageAlt`
- `quickFacts`: `sun`, `soil`, `water`, `harvestWindow`, `difficulty`
- `regionalWindows`: `region`, `sowIndoors`, `sowOutdoors`, `transplant`, `harvest`
- `faqs`: `question`/`answer` pairs, rendered visibly and in JSON-LD
- `canonicalUrl`, `noindex`

Pages live in `src/content/pages/<slug>.md` and may set `widget` to `contact`, `guestbook`, `embed` or `none`.

## Pages CMS

The `.pages.yml` configuration enables editing posts, pages and media through [Pages CMS](https://pagescms.org). It exposes the posts and pages collections, including FAQs, quick facts, regional planting windows, categories and image uploads to `src/assets/posts/`.

## URL Structure

- Posts and pages: `/<slug>/`
- Categories: `/<category-slug>/`
- Tags: `/tag/<slug>/`
- Pagination: `/page/N/`, `/<category-slug>/page/N/`, `/tag/<slug>/page/N/`
- Feed: `/rss.xml`
- Sitemap: `/sitemap-index.xml`

`public/_redirects` handles legacy WordPress feed, author, sitemap and dead internal links.

## Build-Time Features

### Tag Sync and Auto-Linking

`scripts/sync-tags.ts` scans post frontmatter for tags and appends missing entries to `src/data/tags.json` as `{ "slug": "...", "name": "..." }`. Existing names and order are preserved.

`src/lib/rehype-auto-link-tags.ts` links post body mentions of known tag names to `/tag/<slug>/` with `rel="tag"`. It uses case-insensitive whole-word matching, prefers longest matches, caps 2 links per tag and 25 per post, and skips headings, existing links, code, scripts, styles, `.verdict` and `.meta-box`.

### Related Posts

`src/lib/related-posts.ts` computes related posts at build time with default limit 6. Ranking uses rare shared tags, same category, and shared title words, then falls back to newest posts.

### SEO and Structured Data

Post pages render Organization, WebSite, Article, FAQPage (when FAQs exist) and BreadcrumbList JSON-LD. FAQ schema text is verified against visible page content by `scripts/verify-jsonld.mjs`.

## Environment Variables

Copy `.env.example` to `.env` for local development. Production values belong in Cloudflare Pages.

```bash
PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
RESEND_API_KEY=
CONTACT_TO_EMAIL=
CONTACT_FROM_EMAIL=
```

## Deployment

Target is Cloudflare Pages:

- Build command: `npm run build`
- Output directory: `dist`
- Node version: 22+

Before launch:

1. Create the D1 database and apply migrations — see `LAUNCH-CHECKLIST.md` and `wrangler.jsonc`.
2. Replace `database_id` placeholder in `wrangler.jsonc`.
3. Configure Turnstile and Resend environment variables in Cloudflare Pages.
4. Run `npm run verify` locally.
5. Follow `LAUNCH-CHECKLIST.md` for DNS cutover and post-launch checks.

## Documentation

- [MIGRATION-REPORT.md](./MIGRATION-REPORT.md) — WordPress migration summary and known gaps
- [LAUNCH-CHECKLIST.md](./LAUNCH-CHECKLIST.md) — deployment and cutover steps
- `docs/superpowers/` — design spec and implementation plan
