import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSchemaGraph, faqMatchesVisible } from '../src/lib/schema.ts';

const base = {
  site: 'https://jaxiq.com',
  canonicalUrl: 'https://jaxiq.com/hello/',
};

test('always includes Organization and WebSite', () => {
  const graph = buildSchemaGraph(base) as any[];
  const types = graph.map((n) => n['@type']);
  assert.deepEqual(types, ['Organization', 'WebSite']);
  assert.equal(graph[0]['@id'], 'https://jaxiq.com/#organization');
  assert.equal(graph[1]['@id'], 'https://jaxiq.com/#website');
});

test('post graph has Article with exact fields', () => {
  const graph = buildSchemaGraph({
    ...base,
    post: {
      title: 'Hello',
      description: 'Desc',
      publishDate: new Date('2026-01-01T00:00:00Z'),
      image: 'https://jaxiq.com/img.jpg',
      category: 'growing-guides',
      tags: ['a', 'b'],
      author: 'Jaxiq New Zealand',
      faqs: [],
    },
  }) as any[];
  const article = graph.find((n) => n['@type'] === 'Article');
  assert.equal(article['@id'], 'https://jaxiq.com/hello/#article');
  assert.equal(article.datePublished, '2026-01-01T00:00:00.000Z');
  assert.equal(article.dateModified, '2026-01-01T00:00:00.000Z');
  assert.equal(article.author['@id'], 'https://jaxiq.com/#organization');
  assert.equal(article.keywords, 'a, b');
  assert.equal(graph.some((n) => n['@type'] === 'FAQPage'), false);
});

test('FAQPage only when faqs exist and matches input', () => {
  const faqs = [{ question: 'Q?', answer: 'A.' }];
  const graph = buildSchemaGraph({
    ...base,
    post: {
      title: 'Hello',
      description: 'Desc',
      publishDate: new Date('2026-01-01T00:00:00Z'),
      category: 'growing-guides',
      tags: [],
      author: 'Jaxiq New Zealand',
      faqs,
    },
  }) as any[];
  const faq = graph.find((n) => n['@type'] === 'FAQPage');
  assert.equal(faq['@id'], 'https://jaxiq.com/hello/#faq');
  assert.equal(faq.mainEntity[0].acceptedAnswer.text, 'A.');
});

test('breadcrumbs positions start at 1', () => {
  const graph = buildSchemaGraph({
    ...base,
    breadcrumbs: [
      { name: 'Home', url: 'https://jaxiq.com/' },
      { name: 'Hello', url: 'https://jaxiq.com/hello/' },
    ],
  }) as any[];
  const crumbs = graph.find((n) => n['@type'] === 'BreadcrumbList');
  assert.equal(crumbs.itemListElement[0].position, 1);
  assert.equal(crumbs.itemListElement[1].position, 2);
});

test('faqMatchesVisible normalizes entities and whitespace', () => {
  const faqs = [{ question: 'Who?', answer: 'Tom & Jerry' }];
  assert.equal(faqMatchesVisible(faqs, '<p>Who?</p>\n<p>Tom   &amp;  Jerry</p>'), true);
  assert.equal(faqMatchesVisible(faqs, '<p>Who?</p>'), false);
});
