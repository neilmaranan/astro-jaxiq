import fs from 'node:fs';
import path from 'node:path';
import type { TagEntry } from './tags.ts';

interface HastNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
  value?: string;
}

const SKIP_TAGS = new Set(['a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre', 'code', 'script', 'style']);
const SKIP_CLASSES = new Set(['verdict', 'meta-box']);

function classNames(props: Record<string, unknown> | undefined): string[] {
  const value = props?.className;
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string') return value.split(/\s+/);
  return [];
}

function shouldSkip(node: HastNode): boolean {
  if (node.type !== 'element' || !node.tagName) return false;
  if (SKIP_TAGS.has(node.tagName.toLowerCase())) return true;
  return classNames(node.properties).some((c) => SKIP_CLASSES.has(c));
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildMatcher(tags: TagEntry[]): RegExp | null {
  const sorted = [...tags]
    .filter((t) => t.name && t.slug)
    .sort((a, b) => b.name.length - a.name.length || a.name.localeCompare(b.name));
  if (sorted.length === 0) return null;
  const alternatives = sorted.map((t) => escapeRegex(t.name)).join('|');
  return new RegExp(`(?<![\\p{L}\\p{N}_])(?:${alternatives})(?![\\p{L}\\p{N}_])`, 'giu');
}

function tagsByLowerName(tags: TagEntry[]): Map<string, TagEntry> {
  const map = new Map<string, TagEntry>();
  for (const t of tags) {
    const key = t.name.toLowerCase();
    if (!map.has(key)) map.set(key, t);
  }
  return map;
}

export function autoLinkTree(
  tree: HastNode,
  tags: TagEntry[],
  opts: { maxPerTag?: number; maxTotal?: number } = {},
): void {
  const maxPerTag = opts.maxPerTag ?? 2;
  const maxTotal = opts.maxTotal ?? 25;
  const regex = buildMatcher(tags);
  if (!regex) return;

  const lookup = tagsByLowerName(tags);
  const perTag = new Map<string, number>();
  let total = 0;

  const processChildren = (parent: HastNode): void => {
    if (!parent.children) return;
    const next: HastNode[] = [];
    for (const child of parent.children) {
      if (child.type === 'element' && shouldSkip(child)) {
        next.push(child);
        continue;
      }
      if (child.type === 'element') {
        processChildren(child);
        next.push(child);
        continue;
      }
      if (child.type !== 'text' || !child.value) {
        next.push(child);
        continue;
      }

      const text = child.value;
      regex.lastIndex = 0;
      let last = 0;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text))) {
        const raw = match[0];
        const entry = lookup.get(raw.toLowerCase());
        if (!entry) continue;
        const used = perTag.get(entry.slug) ?? 0;
        if (total >= maxTotal || used >= maxPerTag) continue;

        if (match.index > last) {
          next.push({ type: 'text', value: text.slice(last, match.index) });
        }
        next.push({
          type: 'element',
          tagName: 'a',
          properties: { href: `/tag/${entry.slug}/`, rel: 'tag' },
          children: [{ type: 'text', value: raw }],
        });
        perTag.set(entry.slug, used + 1);
        total += 1;
        last = match.index + raw.length;
      }
      if (last === 0) {
        next.push(child);
      } else if (last < text.length) {
        next.push({ type: 'text', value: text.slice(last) });
      }
    }
    parent.children = next;
  };

  processChildren(tree);
}

function loadTags(): TagEntry[] {
  const file = path.resolve('src/data/tags.json');
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, 'utf8')) as TagEntry[];
}

function isPostFile(filePath: string | undefined, postsDir: string): boolean {
  if (!filePath) return false;
  const abs = path.resolve(process.cwd(), filePath);
  const rel = path.relative(postsDir, abs);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

export default function rehypeAutoLinkTags(options: {
  tags?: TagEntry[];
  postsDir?: string;
} = {}) {
  return (tree: HastNode, file: { path?: string }) => {
    const postsDir = options.postsDir
      ? path.resolve(options.postsDir)
      : path.resolve('src/content/posts');
    if (!isPostFile(file?.path, postsDir)) return;
    const tags = options.tags ?? loadTags();
    autoLinkTree(tree, tags);
  };
}
