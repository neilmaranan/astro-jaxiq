import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { load as parseYaml } from 'js-yaml';
import { mergeTags, type TagEntry } from '../src/lib/tags.ts';

const POSTS_DIR = path.resolve('src/content/posts');
const TAGS_FILE = path.resolve('src/data/tags.json');

export function readTagsFromFrontmatter(markdown: string): string[] {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return [];
  let data: unknown;
  try {
    data = parseYaml(match[1]);
  } catch {
    return [];
  }
  if (!data || typeof data !== 'object') return [];
  const tags = (data as { tags?: unknown }).tags;
  if (!Array.isArray(tags)) return [];
  return tags.filter((t): t is string => typeof t === 'string');
}

function walkMarkdown(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkMarkdown(full));
    else if (entry.isFile() && entry.name.endsWith('.md')) out.push(full);
  }
  return out;
}

export function syncTags(postsDir = POSTS_DIR, tagsFile = TAGS_FILE): boolean {
  const allTags: string[] = [];
  for (const file of walkMarkdown(postsDir)) {
    allTags.push(...readTagsFromFrontmatter(fs.readFileSync(file, 'utf8')));
  }

  const existing: TagEntry[] = fs.existsSync(tagsFile)
    ? (JSON.parse(fs.readFileSync(tagsFile, 'utf8')) as TagEntry[])
    : [];

  const { tags, added } = mergeTags(existing, allTags);
  if (added) {
    fs.mkdirSync(path.dirname(tagsFile), { recursive: true });
    fs.writeFileSync(tagsFile, JSON.stringify(tags, null, 2) + '\n');
  }
  return added;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const added = syncTags();
  console.log(added ? 'sync:tags updated src/data/tags.json' : 'sync:tags: no new tags');
}
