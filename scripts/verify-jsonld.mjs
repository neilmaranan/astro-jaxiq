import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const errors = [];

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile() && entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"');
}

function normalize(text) {
  return decodeEntities(text).replace(/\s+/g, ' ').trim();
}

function visibleText(html) {
  return normalize(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' '),
  );
}

const htmlFiles = walk(DIST);
for (const file of htmlFiles) {
  const rel = path.relative(DIST, file).replace(/\\/g, '/');
  const html = fs.readFileSync(file, 'utf8');
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  if (scripts.length > 1) {
    errors.push(`${rel}: more than one JSON-LD block (${scripts.length})`);
    continue;
  }

  let graph = null;
  if (scripts.length === 1) {
    try {
      const data = JSON.parse(scripts[0][1]);
      if (data && Array.isArray(data['@graph'])) graph = data['@graph'];
    } catch (err) {
      errors.push(`${rel}: invalid JSON-LD (${err.message})`);
    }
  }

  const isPost = html.includes('single-post-container');
  if (isPost) {
    if (!graph) {
      errors.push(`${rel}: post page missing JSON-LD @graph`);
    } else if (!graph.some((node) => node['@type'] === 'Article')) {
      errors.push(`${rel}: post page JSON-LD missing Article`);
    }
    if (!html.includes('related-posts')) {
      errors.push(`${rel}: post page missing related-posts section`);
    }
  }

  const visible = visibleText(html);
  for (const node of graph ?? []) {
    if (node['@type'] === 'FAQPage' && Array.isArray(node.mainEntity)) {
      for (const q of node.mainEntity) {
        const question = q?.name;
        const answer = q?.acceptedAnswer?.text;
        if (typeof question !== 'string' || typeof answer !== 'string') {
          errors.push(`${rel}: FAQPage entry missing question/answer`);
          continue;
        }
        if (!visible.includes(normalize(question))) {
          errors.push(`${rel}: FAQ question not visible: ${question}`);
        }
        if (!visible.includes(normalize(answer))) {
          errors.push(`${rel}: FAQ answer not visible: ${answer}`);
        }
      }
    }
  }
}

// Draft slugs must not be built.
const postsDir = path.resolve('src/content/posts');
if (fs.existsSync(postsDir)) {
  for (const name of fs.readdirSync(postsDir)) {
    if (!name.endsWith('.md')) continue;
    const raw = fs.readFileSync(path.join(postsDir, name), 'utf8');
    const front = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (front && /^draft:\s*true\b/m.test(front[1])) {
      const slug = name.replace(/\.md$/, '');
      if (fs.existsSync(path.join(DIST, slug, 'index.html'))) {
        errors.push(`draft post built: ${slug}`);
      }
    }
  }
}

// Sitemap must exclude /api/ and noindex paths.
let noindexPaths = [];
try {
  noindexPaths = JSON.parse(fs.readFileSync('src/data/noindex.json', 'utf8'));
} catch {
  noindexPaths = [];
}
const sitemapFiles = fs.existsSync(DIST)
  ? fs.readdirSync(DIST).filter((f) => /^sitemap.*\.xml$/.test(f))
  : [];
for (const file of sitemapFiles) {
  const xml = fs.readFileSync(path.join(DIST, file), 'utf8');
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const url = m[1];
    if (url.includes('/api/')) errors.push(`${file}: sitemap includes ${url}`);
    for (const p of noindexPaths) {
      if (url === `https://jaxiq.com${p}` || url === `https://jaxiq.com${p}/`) {
        errors.push(`${file}: sitemap includes noindex ${url}`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`verify-jsonld: ${errors.length} error(s)`);
  for (const error of errors.slice(0, 50)) console.error(`  - ${error}`);
  process.exit(1);
}
console.log(`verify-jsonld: OK (${htmlFiles.length} HTML pages checked)`);
