# Jaxiq WordPress to Astro Migration Report

Generated from the WordPress REST export and conversion run on 2026-12-23.

## Summary

- Posts converted: 126
- Pages converted: 8
- Media files downloaded: 601
- FAQs extracted from JSON-LD: 131
- Missing descriptions: 0
- Posts/pages with missing image downloads: 57 warnings

## Content

- Canonical permalinks preserved: `/<slug>/` for posts and pages, `/<category>/` for categories, `/tag/<slug>/` for tags, `/page/N/` for pagination.
- Markdown files written to `src/content/posts/` and `src/content/pages/`.
- Images stored flat in `src/assets/posts/`, with per-post frontmatter pointing at them.
- Frontmatter includes title, description, dates, category, tags, author, featured image, and extracted FAQs.
- Build-time tag sync data written to `src/data/tags.json`.
- Category metadata written to `src/data/categories.json`.
- Legacy URL inventory written to `tmp/legacy-urls.json`; all URLs resolve to a built page or a rule in `public/_redirects`.
- Deployment target is Cloudflare Workers with `wrangler.jsonc` (`main` worker entry plus `dist` static assets), deployed with `npx wrangler deploy`.

## Known Gaps / Warnings

- 57 image downloads failed (HTTP errors from source). Those images retain their original remote URLs in Markdown/frontmatter and are listed in `tmp/migration-report.json`.
- WordPress comments were not migrated.
- Cookie consent banner and WP popular-posts widget were intentionally not ported; the footer "What's Popular" column shows the latest posts.
- Contact form submissions use Cloudflare Turnstile and Resend; configure those secrets before launch. The guestbook was removed, so no D1 database is required.

## Verification

- `npm test`: unit tests for content schema helpers, tags, rehype auto-linking, related posts, schema graph, export script, converter, routes, validation.
- `npm run build`: Astro static build + Pagefind indexing.
- `node scripts/verify-jsonld.mjs`: checks JSON-LD validity, single graph per page, visible FAQ text, related posts, draft exclusion, and sitemap exclusions.
- `node scripts/verify-redirects.mjs`: checks legacy URLs and internal links.
