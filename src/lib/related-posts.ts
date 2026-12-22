export const RELATED_HEADING = 'Check more of these reviews:';

export interface RelatedPostInput {
  id: string;
  data: {
    title: string;
    publishDate: Date | string;
    draft?: boolean;
    category?: string;
    tags?: string[];
    featuredImage?: unknown;
    featuredImageAlt?: string;
    description?: string;
  };
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function titleWords(title: string): string[] {
  const words = title.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return [...new Set(words.filter((w) => w.length >= 3))];
}

function normalizeTags(tags: string[] | undefined): string[] {
  return [...new Set((tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean))];
}

function sortNewest<T extends RelatedPostInput>(a: T, b: T): number {
  const diff = toDate(b.data.publishDate).getTime() - toDate(a.data.publishDate).getTime();
  if (diff !== 0) return diff;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function getRelatedPosts<T extends RelatedPostInput>(
  current: T,
  all: T[],
  opts: { limit?: number; now?: Date } = {},
): T[] {
  const limit = opts.limit ?? 6;
  if (limit <= 0) return [];
  const now = opts.now ?? new Date();
  const currentDate = now.getTime();

  const seen = new Set<string>();
  const pool: T[] = [];
  for (const post of all) {
    if (!post || !post.id) continue;
    if (seen.has(post.id)) continue;
    seen.add(post.id);
    if (post.id === current.id) continue;
    if (post.data.draft === true) continue;
    if (toDate(post.data.publishDate).getTime() > currentDate) continue;
    pool.push(post);
  }

  const poolSize = pool.length;
  if (poolSize === 0) return [];

  const tagFreq = new Map<string, number>();
  const wordFreq = new Map<string, number>();
  for (const post of pool) {
    for (const tag of normalizeTags(post.data.tags)) tagFreq.set(tag, (tagFreq.get(tag) ?? 0) + 1);
    for (const word of titleWords(post.data.title)) wordFreq.set(word, (wordFreq.get(word) ?? 0) + 1);
  }

  const currentTags = normalizeTags(current.data.tags);
  const currentWords = titleWords(current.data.title);
  const currentCategory = (current.data.category ?? '').trim();

  const scored = pool.map((post) => {
    let score = 0;
    const postTags = new Set(normalizeTags(post.data.tags));
    for (const tag of currentTags) {
      if (postTags.has(tag)) score += poolSize / (tagFreq.get(tag) ?? 1);
    }
    const category = (post.data.category ?? '').trim();
    if (currentCategory && category === currentCategory) score += 2;
    const postWords = new Set(titleWords(post.data.title));
    for (const word of currentWords) {
      if (postWords.has(word)) score += 0.5 * (poolSize / (wordFreq.get(word) ?? 1));
    }
    return { post, score };
  });

  const positive = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return sortNewest(a.post, b.post);
    });

  const results: T[] = positive.slice(0, limit).map((s) => s.post);
  const chosen = new Set(results.map((p) => p.id));

  if (results.length < limit) {
    const sameCategory = pool
      .filter((p) => !chosen.has(p.id) && currentCategory && (p.data.category ?? '').trim() === currentCategory)
      .sort(sortNewest);
    for (const post of sameCategory) {
      if (results.length >= limit) break;
      chosen.add(post.id);
      results.push(post);
    }
  }

  if (results.length < limit) {
    const rest = pool.filter((p) => !chosen.has(p.id)).sort(sortNewest);
    for (const post of rest) {
      if (results.length >= limit) break;
      chosen.add(post.id);
      results.push(post);
    }
  }

  return results;
}
