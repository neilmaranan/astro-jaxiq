import fs from 'node:fs';
import { defineConfig } from 'astro/config';
import svelte from '@astrojs/svelte';
import sitemap from '@astrojs/sitemap';
import cloudflare from '@astrojs/cloudflare';
import rehypeAutoLinkTags from './src/lib/rehype-auto-link-tags.ts';

let noindexPaths = [];
try {
  noindexPaths = JSON.parse(fs.readFileSync('src/data/noindex.json', 'utf8'));
} catch {
  noindexPaths = [];
}

export default defineConfig({
  site: 'https://jaxiq.com',
  trailingSlash: 'always',
  output: 'static',
  integrations: [
    svelte(),
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname;
        return !path.startsWith('/api/') && !noindexPaths.includes(path);
      },
    }),
  ],
  adapter: cloudflare({ imageService: 'compile' }),
  markdown: {
    rehypePlugins: [rehypeAutoLinkTags],
  },
});
