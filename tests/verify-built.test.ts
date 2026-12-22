import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve('dist');

test('built output has expected routes when dist exists', { skip: !fs.existsSync(dist) }, () => {
  assert.equal(fs.existsSync(path.join(dist, 'index.html')), true);
  assert.equal(fs.existsSync(path.join(dist, '404.html')), true);
  assert.equal(fs.existsSync(path.join(dist, 'rss.xml')), true);
  assert.equal(fs.existsSync(path.join(dist, 'sitemap-index.xml')), true);
  assert.equal(fs.existsSync(path.join(dist, 'pagefind', 'pagefind.js')), true);
  assert.equal(fs.existsSync(path.join(dist, 'growing-guides', 'index.html')), true);
  assert.equal(fs.existsSync(path.join(dist, 'tag', 'tomatoes', 'index.html')), true);
  assert.equal(fs.existsSync(path.join(dist, 'page', '2', 'index.html')), true);
});

test('post page has related posts, schema graph and auto-linked tags when built', { skip: !fs.existsSync(dist) }, () => {
  const post = path.join(dist, 'autumn-composting-tips-nz-turn-autumn-waste-into-pure-garden-gold', 'index.html');
  assert.equal(fs.existsSync(post), true);
  const html = fs.readFileSync(post, 'utf8');
  assert.equal(html.includes('related-posts'), true);
  assert.equal(html.includes('Check more of these reviews:'), true);
  assert.equal(html.includes('application/ld+json'), true);
  assert.equal(/href="\/tag\/[^"]+" rel="tag"/.test(html), true);
});
