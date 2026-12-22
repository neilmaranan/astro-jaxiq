import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoLinkTree } from '../src/lib/rehype-auto-link-tags.ts';

const tags = [
  { slug: 'bean', name: 'bean' },
  { slug: 'green-bean', name: 'green bean' },
  { slug: 'tomatoes', name: 'tomatoes' },
  { slug: 'soil', name: 'soil' },
];

function text(value: string) {
  return { type: 'text', value };
}

function p(...children: any[]) {
  return { type: 'element', tagName: 'p', properties: {}, children };
}

function depthText(node: any): string {
  if (node.type === 'text') return node.value;
  return (node.children ?? []).map(depthText).join('');
}

function links(node: any, out: string[] = []): string[] {
  if (node.type === 'element' && node.tagName === 'a' && node.properties?.rel === 'tag') {
    out.push(`${node.properties.href}|${node.properties.rel}|${depthText(node)}`);
    return out;
  }
  for (const c of node.children ?? []) links(c, out);
  return out;
}

test('matches case-insensitively and preserves text', () => {
  const tree = { type: 'root', children: [p(text('Grow Tomatoes in Soil'))] };
  autoLinkTree(tree, tags);
  assert.deepEqual(links(tree), ['/tag/tomatoes/|tag|Tomatoes', '/tag/soil/|tag|Soil']);
  assert.equal(depthText(tree), 'Grow Tomatoes in Soil');
});

test('longest match wins', () => {
  const tree = { type: 'root', children: [p(text('A green bean plant'))] };
  autoLinkTree(tree, tags);
  assert.deepEqual(links(tree), ['/tag/green-bean/|tag|green bean']);
});

test('whole word boundaries only', () => {
  const tree = { type: 'root', children: [p(text('beans and soiled soil'))] };
  autoLinkTree(tree, tags);
  assert.deepEqual(links(tree), ['/tag/soil/|tag|soil']);
});

test('per-tag cap is 2', () => {
  const tree = { type: 'root', children: [p(text('tomatoes tomatoes tomatoes'))] };
  autoLinkTree(tree, tags);
  assert.equal(links(tree).length, 2);
  assert.equal(depthText(tree), 'tomatoes tomatoes tomatoes');
});

test('total cap is 25', () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ slug: `t${i}`, name: `tag${i}` }));
  const words = Array.from({ length: 40 }, (_, i) => `tag${i % 20}`).join(' ');
  const tree = { type: 'root', children: [p(text(words))] };
  autoLinkTree(tree, many);
  assert.equal(links(tree).length, 25);
});

test('skips existing links, headings, code, scripts, styles, verdict and meta-box', () => {
  const tree = {
    type: 'root',
    children: [
      { type: 'element', tagName: 'a', properties: {}, children: [text('tomatoes')] },
      { type: 'element', tagName: 'h2', properties: {}, children: [text('tomatoes')] },
      { type: 'element', tagName: 'pre', properties: {}, children: [text('tomatoes')] },
      { type: 'element', tagName: 'code', properties: {}, children: [text('tomatoes')] },
      { type: 'element', tagName: 'script', properties: {}, children: [text('tomatoes')] },
      { type: 'element', tagName: 'style', properties: {}, children: [text('tomatoes')] },
      { type: 'element', tagName: 'div', properties: { className: ['verdict'] }, children: [p(text('tomatoes'))] },
      { type: 'element', tagName: 'div', properties: { className: ['meta-box'] }, children: [p(text('tomatoes'))] },
    ],
  };
  autoLinkTree(tree, tags);
  assert.equal(links(tree).length, 0);
});

test('links eligible text while skipping excluded subtrees', () => {
  const tree = {
    type: 'root',
    children: [
      p(text('tomatoes')),
      { type: 'element', tagName: 'div', properties: { className: 'verdict' }, children: [p(text('tomatoes'))] },
      p(text('soil')),
    ],
  };
  autoLinkTree(tree, tags);
  assert.deepEqual(links(tree), ['/tag/tomatoes/|tag|tomatoes', '/tag/soil/|tag|soil']);
});
