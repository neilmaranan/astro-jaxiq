import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const quickFacts = z
  .object({
    sun: z.string().optional(),
    soil: z.string().optional(),
    water: z.string().optional(),
    harvestWindow: z.string().optional(),
    difficulty: z.string().optional(),
  })
  .optional();

const regionalWindow = z.object({
  region: z.string(),
  sowIndoors: z.string().optional(),
  sowOutdoors: z.string().optional(),
  transplant: z.string().optional(),
  harvest: z.string().optional(),
});

const faq = z.object({
  question: z.string(),
  answer: z.string(),
});

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    description: z.string(),
    summary: z.string().optional(),
    publishDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    draft: z.boolean().default(false),
    category: z.string(),
    tags: z.array(z.string()).default([]),
    author: z.string().default('Jaxiq New Zealand'),
    featuredImage: z.union([image(), z.string().url()]).optional(),
    featuredImageAlt: z.string().optional(),
    quickFacts,
    regionalWindows: z.array(regionalWindow).optional(),
    faqs: z.array(faq).default([]),
    canonicalUrl: z.string().url().optional(),
    noindex: z.boolean().default(false),
  }),
});

const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    updatedDate: z.coerce.date().optional(),
    draft: z.boolean().default(false),
    noindex: z.boolean().default(false),
    widget: z.enum(['none', 'contact', 'guestbook', 'embed']).default('none'),
  }),
});

export const collections = { posts, pages };
