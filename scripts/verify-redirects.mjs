import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const errors = [];

function existsTarget(urlPath) {
  const clean = urlPath.split('?')[0].split('#')[0];
  if (!clean || clean === '/') return fs.existsSync(path.join(DIST, 'index.html'));
  const rel = clean.replace(/^\/+/, '');
  const direct = path.join(DIST, rel);
  if (clean.endsWith('/')) return fs.existsSync(path.join(direct, 'index.html'));
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) return true;
  if (fs.existsSync(path.join(direct, 'index.html'))) return true;
  return false;
}

const redirectsFile = path.resolve('public/_redirects');
const rules = [];
if (fs.existsSync(redirectsFile)) {
  for (const line of fs.readFileSync(redirectsFile, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [from, to, code] = trimmed.split(/\s+/);
    rules.push({ from, to, code });
  }
}

function matchesRedirect(urlPath) {
  return rules.some((rule) => {
    if (rule.from === urlPath) return true;
    if (rule.from.endsWith('*')) {
      const prefix = rule.from.slice(0, -1);
      return urlPath.startsWith(prefix);
    }
    return false;
  });
}

const legacyFile = path.resolve('tmp/legacy-urls.json');
if (fs.existsSync(legacyFile)) {
  const legacy = JSON.parse(fs.readFileSync(legacyFile, 'utf8'));
  for (const url of legacy) {
    const urlPath = url.split('?')[0].split('#')[0];
    if (!existsTarget(urlPath) && !matchesRedirect(urlPath)) {
      errors.push(`legacy URL not built or redirected: ${urlPath}`);
    }
  }
} else {
  console.warn('verify-redirects: tmp/legacy-urls.json missing, skipping legacy URL check');
}

function walkHtml(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkHtml(full));
    else if (entry.isFile() && entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

const checked = new Set();
for (const file of walkHtml(DIST)) {
  const html = fs.readFileSync(file, 'utf8');
  for (const m of html.matchAll(/href="(\/[^"#]*)(?:[?#][^"]*)?/g)) {
    const href = m[1];
    if (!href) continue;
    if (href.startsWith('//')) continue;
    if (href.startsWith('/_astro/') || href.startsWith('/pagefind/')) continue;
    if (href.startsWith('/api/')) continue;
    if (href.startsWith('/wp-')) continue;
    if (checked.has(href)) continue;
    checked.add(href);
    if (!existsTarget(href) && !matchesRedirect(href)) {
      errors.push(`broken internal link ${href} in ${path.relative(DIST, file).replace(/\\/g, '/')}`);
    }
  }
}

if (errors.length > 0) {
  console.error(`verify-redirects: ${errors.length} issue(s)`);
  for (const error of errors.slice(0, 80)) console.error(`  - ${error}`);
  process.exit(1);
}
console.log(`verify-redirects: OK (${rules.length} redirect rules, ${checked.size} internal links checked)`);
