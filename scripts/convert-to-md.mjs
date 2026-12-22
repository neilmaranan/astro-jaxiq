import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

const POSTS_DIR = 'src/content/posts';
const PAGES_DIR = 'src/content/pages';
const CACHE_DIR = 'tmp/wp-cache';
const PAGE_SIZE = 15;

const decodeEntities = (text) =>
  text
    .replace(/&nbsp;/g, ' ')
    .replace(/&#8217;/g, "'")
    .replace(/&#8216;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .replace(/&#038;/g, '&')
    .replace(/&#8211;/g, '-')
    .replace(/&#8212;/g, '-')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

function stripTags(html) {
  return decodeEntities(String(html).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

export function extractFaqs(html) {
  const faqs = [];
  const kept = String(html).replace(
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
    (whole, body) => {
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        return whole;
      }
      const nodes = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data];
      let found = false;
      for (const node of nodes) {
        if (node && node['@type'] === 'FAQPage' && Array.isArray(node.mainEntity)) {
          found = true;
          for (const q of node.mainEntity) {
            const question = q?.name;
            const answer = q?.acceptedAnswer?.text;
            if (typeof question === 'string' && typeof answer === 'string') {
              faqs.push({ question: decodeEntities(question).trim(), answer: decodeEntities(answer).trim() });
            }
          }
        }
      }
      return found ? '' : whole;
    },
  );
  return { faqs, html: kept };
}

export function stripWpNoise(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\[[^\][\n]{1,120}\]/g, '')
    .replace(/<p[^>]*>\s*(?:&nbsp;)?\s*<\/p>/gi, '');
}

export function htmlToMarkdown(html, { rewriteImage = (s) => s } = {}) {
  const td = new TurndownService({
    headingStyle: 'atx',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
  });
  td.use(gfm);
  td.addRule('jaxiqImages', {
    filter: 'img',
    replacement: (_content, node) => {
      const src = node.getAttribute('data-src') || node.getAttribute('src') || '';
      if (!src) return '';
      const alt = (node.getAttribute('alt') || '').replace(/[\[\]]/g, '');
      return `![${alt}](${rewriteImage(src)})`;
    },
  });
  return td.turndown(html).replace(/\n{3,}/g, '\n\n').trim();
}

function yamlString(value) {
  const s = String(value);
  if (/^[\w][\w .,'"()&:/-]*$/.test(s) && !/:\s/.test(s) && !/^(true|false|null|yes|no|\d+)$/i.test(s)) {
    return s;
  }
  return JSON.stringify(s);
}

function frontmatter(fields) {
  const lines = ['---'];
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      if (value.length === 0) {
        lines.push(`${key}: []`);
      } else if (value.every((v) => typeof v === 'object')) {
        lines.push(`${key}:`);
        for (const item of value) {
          const entries = Object.entries(item);
          entries.forEach(([k, v], i) => {
            lines.push(`${i === 0 ? '  - ' : '    '}${k}: ${yamlString(v)}`);
          });
        }
      } else {
        lines.push(`${key}:`);
        for (const item of value) lines.push(`  - ${yamlString(item)}`);
      }
    } else if (typeof value === 'boolean' || typeof value === 'number') {
      lines.push(`${key}: ${value}`);
    } else {
      lines.push(`${key}: ${yamlString(value)}`);
    }
  }
  lines.push('---', '');
  return lines.join('\n');
}

function toIsoDate(value) {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function dotSlug(text) {
  return (text.match(/[a-z0-9]+/g) ?? []).join(' ');
}

function sameDay(isoA, isoB) {
  return isoA?.slice(0, 10) === isoB?.slice(0, 10);
}

export function toPost(post, ctx) {
  const warnings = [];
  const slug = post.slug || (post.link || '').replace(/\/$/, '').split('/').pop();
  const title = stripTags(post.title?.rendered ?? post.title ?? slug);
  const description =
    post.yoast_head_json?.description || stripTags(post.excerpt?.rendered ?? '').slice(0, 160);
  const categoryId = Array.isArray(post.categories) ? post.categories[0] : undefined;
  const category = (categoryId && ctx.categoriesById.get(categoryId)?.slug) || 'uncategorized';
  const tags = (Array.isArray(post.tags) ? post.tags : [])
    .map((id) => ctx.tagsById.get(id)?.slug)
    .filter(Boolean);

  let featuredImage;
  let featuredImageAlt = stripTags(post.yoast_head_json?.og_image?.[0]?.alt ?? '') || undefined;
  if (post.featured_media) {
    const media = ctx.mediaById.get(post.featured_media);
    if (media?.source_url) {
      const local = ctx.filesByUrl.get(media.source_url);
      if (local) {
        featuredImage = local;
        if (!featuredImageAlt) featuredImageAlt = stripTags(media.alt_text || '') || undefined;
      } else {
        featuredImage = media.source_url;
        warnings.push(`featured media not downloaded: ${media.source_url}`);
      }
    }
  }

  const rawHtml = post.content?.rendered ?? '';
  const { faqs, html: withoutFaqSchema } = extractFaqs(rawHtml);
  let cleaned = stripWpNoise(withoutFaqSchema);
  cleaned = cleaned.replace(/<img([^>]+)>/gi, (m) => m.replace(/\sdata-src=/i, ' src='));
  const body = htmlToMarkdown(cleaned, {
    rewriteImage: (src) => {
      const local = ctx.filesByUrl.get(src);
      if (local) return local;
      if (src && !src.startsWith('data:')) warnings.push(`inline image not downloaded: ${src}`);
      return src;
    },
  });

  const publishIso = toIsoDate(post.date);
  const modifiedIso = toIsoDate(post.modified);
  const fm = {
    title,
    description,
    publishDate: publishIso,
    updatedDate: modifiedIso && !sameDay(publishIso, modifiedIso) ? modifiedIso : undefined,
    draft: post.status !== 'publish',
    category,
    tags,
    author: 'Jaxiq New Zealand',
    featuredImage,
    featuredImageAlt: featuredImage ? featuredImageAlt || title : undefined,
    faqs: faqs.length > 0 ? faqs : undefined,
    noindex: post.meta?.rank_math_robots?.includes?.('noindex') || undefined,
  };

  return { slug, markdown: frontmatter(fm) + body + '\n', warnings, faqs: faqs.length };
}

export function toPage(page, ctx) {
  const slug = page.slug || (page.link || '').replace(/\/$/, '').split('/').pop();
  const title = stripTags(page.title?.rendered ?? page.title ?? slug);
  const description = page.yoast_head_json?.description || stripTags(page.excerpt?.rendered ?? '').slice(0, 160);
  const widget = slug === 'contact-us' ? 'contact' : slug === 'guestbook' ? 'guestbook' : slug === 'embed-link' ? 'embed' : 'none';
  const rawHtml = page.content?.rendered ?? '';
  const cleaned = stripWpNoise(rawHtml).replace(/<img([^>]+)>/gi, (m) => m.replace(/\sdata-src=/i, ' src='));
  const body = htmlToMarkdown(cleaned, {
    rewriteImage: (src) => ctx.filesByUrl.get(src) ?? src,
  });
  const fm = {
    title,
    description,
    updatedDate: toIsoDate(page.modified),
    draft: page.status !== 'publish',
    noindex: page.meta?.rank_math_robots?.includes?.('noindex') || undefined,
    widget,
  };
  return { slug, markdown: frontmatter(fm) + body + '\n' };
}

export function toTagsJson(tags) {
  return tags
    .filter((t) => (t.count ?? 0) > 0)
    .map((t) => ({ slug: t.slug, name: decodeEntities(t.name).trim() }));
}

export function collectLegacyUrls({ posts, pages, categories, tags, pageSize = PAGE_SIZE }) {
  const urls = new Set();
  const published = posts.filter((p) => p.status === 'publish');
  for (const p of published) urls.add(`/${p.slug}/`);
  for (const p of pages.filter((x) => x.status === 'publish')) urls.add(`/${p.slug}/`);

  const postPages = Math.ceil(published.length / pageSize);
  for (let n = 2; n <= postPages; n++) urls.add(`/page/${n}/`);

  const catCounts = new Map();
  const tagCounts = new Map();
  for (const p of published) {
    for (const id of p.categories ?? []) catCounts.set(id, (catCounts.get(id) ?? 0) + 1);
    for (const id of p.tags ?? []) tagCounts.set(id, (tagCounts.get(id) ?? 0) + 1);
  }
  for (const c of categories) {
    const count = catCounts.get(c.id) ?? 0;
    if (count < 1) continue;
    urls.add(`/${c.slug}/`);
    const pagesCount = Math.ceil(count / pageSize);
    for (let n = 2; n <= pagesCount; n++) urls.add(`/${c.slug}/page/${n}/`);
  }
  for (const t of tags) {
    const count = tagCounts.get(t.id) ?? 0;
    if (count < 1) continue;
    urls.add(`/tag/${t.slug}/`);
    const pagesCount = Math.ceil(count / pageSize);
    for (let n = 2; n <= pagesCount; n++) urls.add(`/tag/${t.slug}/page/${n}/`);
  }
  urls.add('/');
  return [...urls];
}

export function stripMoreShortcodes(text) {
  return dotSlug(text);
}

function buildCtx({ categories, tags, media, files }) {
  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const tagsById = new Map(tags.map((t) => [t.id, t]));
  const mediaById = new Map(media.map((m) => [m.id, m]));
  const filesByUrl = new Map();
  for (const f of files) {
    if (f.local) filesByUrl.set(f.url, f.local);
  }
  return { categoriesById, tagsById, mediaById, filesByUrl };
}

async function main() {
  const read = async (name) =>
    JSON.parse(await fs.readFile(path.join(CACHE_DIR, name.endsWith('.json') ? name : `${name}.json`), 'utf8'));
  const posts = await read('posts');
  const pages = await read('pages');
  const categories = await read('categories');
  const tags = await read('tags');
  const media = existsSync(path.join(CACHE_DIR, 'media.json')) ? await read('media') : [];
  const files = existsSync(path.join(CACHE_DIR, 'media-files.json')) ? await read('media-files.json') : [];
  const ctx = buildCtx({ categories, tags, media, files });

  await fs.mkdir(POSTS_DIR, { recursive: true });
  await fs.mkdir(PAGES_DIR, { recursive: true });
  await fs.mkdir('src/data', { recursive: true });

  const report = {
    posts: 0,
    pages: 0,
    imagesDownloaded: files.filter((f) => f.local).length,
    faqsExtracted: 0,
    missingDescriptions: [],
    missingImages: [],
    warnings: [],
  };

  for (const post of posts) {
    const out = toPost(post, ctx);
    if (!out.slug) continue;
    await fs.writeFile(path.join(POSTS_DIR, `${out.slug}.md`), out.markdown);
    report.posts++;
    report.faqsExtracted += out.faqs;
    if (!out.markdown.includes('description: ') || out.markdown.includes('description: ""')) {
      report.missingDescriptions.push(out.slug);
    }
    for (const w of out.warnings) {
      report.warnings.push(`${out.slug}: ${w}`);
      if (w.includes('image')) report.missingImages.push(`${out.slug}: ${w}`);
    }
  }

  for (const page of pages) {
    if (!page.slug) continue;
    const out = toPage(page, ctx);
    await fs.writeFile(path.join(PAGES_DIR, `${out.slug}.md`), out.markdown);
    report.pages++;
  }

  const categoriesJson = categories
    .filter((c) => (c.count ?? 0) > 0)
    .map((c) => ({ slug: c.slug, name: decodeEntities(c.name), description: stripTags(c.description || '') }));
  await fs.writeFile('src/data/categories.json', JSON.stringify(categoriesJson, null, 2) + '\n');
  await fs.writeFile('src/data/tags.json', JSON.stringify(toTagsJson(tags), null, 2) + '\n');

  const noindex = [];
  for (const post of posts) {
    if (post.meta?.rank_math_robots?.includes?.('noindex')) noindex.push(`/${post.slug}/`);
  }
  for (const page of pages) {
    if (page.meta?.rank_math_robots?.includes?.('noindex')) noindex.push(`/${page.slug}/`);
  }
  await fs.writeFile('src/data/noindex.json', JSON.stringify(noindex, null, 2) + '\n');

  const legacy = collectLegacyUrls({ posts, pages, categories, tags });
  await fs.mkdir('tmp', { recursive: true });
  await fs.writeFile('tmp/legacy-urls.json', JSON.stringify(legacy, null, 2) + '\n');
  await fs.writeFile('tmp/migration-report.json', JSON.stringify(report, null, 2) + '\n');
  console.log(
    `convert: ${report.posts} posts, ${report.pages} pages, ${report.faqsExtracted} FAQs, ${report.missingImages.length} missing images`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
