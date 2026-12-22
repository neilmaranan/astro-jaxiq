export interface TagEntry {
  slug: string;
  name: string;
}

export function humanizeTag(slug: string): string {
  return slug.toLowerCase().replace(/-/g, ' ');
}

export function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ').replace(/ /g, '-');
}

export function mergeTags(
  existing: TagEntry[],
  incoming: string[],
): { tags: TagEntry[]; added: boolean } {
  const tags = existing.map((t) => ({ ...t }));
  const seen = new Set(tags.map((t) => t.slug));
  let added = false;

  for (const raw of incoming) {
    const slug = normalizeTag(raw);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    tags.push({ slug, name: humanizeTag(slug) });
    added = true;
  }

  return { tags, added };
}
