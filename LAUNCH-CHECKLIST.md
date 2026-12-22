# Jaxiq Launch Checklist

## Cloudflare Pages

- Framework preset: Astro
- Build command: `npm run build`
- Build output directory: `dist`
- Node version: 22 (or matching local environment)

## Environment Variables

Set these in Cloudflare Pages production and preview environments:

- `PUBLIC_TURNSTILE_SITE_KEY`
- `TURNSTILE_SECRET_KEY`
- `RESEND_API_KEY`
- `CONTACT_TO_EMAIL`
- `CONTACT_FROM_EMAIL`

## Turnstile

- Create a Turnstile widget for `jaxiq.com` in the Cloudflare dashboard.
- Set `PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.
- Verify the contact form submits successfully on preview.
- No D1 database is required; the guestbook was removed and `/guestbook/` redirects to `/contact-us/`.

## DNS Cutover

- Point `jaxiq.com` (and `www` if used) at Cloudflare Pages.
- Before cutover, keep the WordPress host reachable for rollback.
- After cutover, confirm HTTPS and trailing-slash redirects behave as expected.

## SEO / Post-Launch Checks

- Submit `https://jaxiq.com/sitemap-index.xml` in Google Search Console.
- Spot-check Rich Results Test on a post with FAQs and on the homepage.
- Test legacy redirects: `/feed/`, `/page/1/`, `/author/*`, `/wp-sitemap.xml`.
- Confirm `/rss.xml` is reachable and `/feed/` redirects to it.
- Verify a sample of image URLs and Pagefind search on the deployed site.
- Confirm `robots.txt` allows crawling and points to the sitemap.
