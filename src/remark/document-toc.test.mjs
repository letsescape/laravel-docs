import assert from 'node:assert/strict';
import test from 'node:test';
import {evaluate} from '@mdx-js/mdx';
import * as runtime from 'react/jsx-runtime';
import headings from '@docusaurus/mdx-loader/lib/remark/headings/index.js';
import toc from '@docusaurus/mdx-loader/lib/remark/toc/index.js';
import remarkDirective from 'remark-directive';
import remarkFrontmatter from 'remark-frontmatter';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import {unified} from 'unified';
import {visit} from 'unist-util-visit';
import safeHtmlPlugin from '../rehype/safe-html.mjs';
import documentTocPlugin, {documentTocExportPlugin} from './document-toc.ts';
import replacePlaceholdersPlugin from './replace-placeholders.ts';

async function render(markdown, path = '/repo/versioned_docs/version-13.x/example.md') {
  const processor = unified().use(remarkParse).use(remarkFrontmatter).use(documentTocPlugin)
    .use(remarkRehype).use(safeHtmlPlugin);
  return processor.run(processor.parse(markdown), {path});
}

test('compiled outline keeps the authored order, hierarchy and safe labels instead of every heading', async () => {
  const frontMatter = {};
  const result = await evaluate({value: '# Title\n\n- [Summary](#summary)\n  - [`<Thing>` & details](#details)\n    - [Example](#example)\n\n## Unlisted\n\n## Summary\n\n### Details\n\n#### Example', data: {frontMatter}}, {
    ...runtime, format: 'md', remarkPlugins: [documentTocPlugin, [headings.default, {anchorsMaintainCase: false}], toc.default, documentTocExportPlugin],
  });
  assert.deepEqual(result.toc, [
    {value: 'Summary', id: 'summary', level: 2},
    {value: '<code>&lt;Thing&gt;</code> &amp; details', id: 'details', level: 3},
    {value: 'Example', id: 'example', level: 4},
  ]);
  assert.equal(frontMatter.toc_max_heading_level, 4);
});

test('compiled outline falls back to headings when no explicit contents list exists', async () => {
  const result = await evaluate('# Title\n\nBody.\n\n## Introduction\n\n### Details', {
    ...runtime, format: 'md', remarkPlugins: [documentTocPlugin, [headings.default, {anchorsMaintainCase: false}], toc.default, documentTocExportPlugin],
  });
  assert.deepEqual(result.toc, [
    {value: 'Introduction', id: 'introduction', level: 2},
    {value: 'Details', id: 'details', level: 3},
  ]);
});

test('compiled outline uses the same repaired fragment as the body contents list', async () => {
  const result = await evaluate({
    value: '# AI\n\n- [Agent Integration](#agents-integration)\n\n## Agent Integration',
    path: '/repo/versioned_docs/version-12.x/ai.md',
  }, {
    ...runtime, format: 'md', remarkPlugins: [documentTocPlugin, [headings.default, {anchorsMaintainCase: false}], toc.default,
      [replacePlaceholdersPlugin, {siteDir: '/repo', latestPhpVersion: '13.x'}], documentTocExportPlugin],
  });
  assert.deepEqual(result.toc, [{value: 'Agent Integration', id: 'agent-integration', level: 2}]);
});

test('compiled outline preserves literal colons parsed as simple directives', async () => {
  const result = await evaluate('# Resources\n\n- [JSON:API Resources](#jsonapi-resources)\n\n## Resources', {
    ...runtime, format: 'md', remarkPlugins: [remarkDirective, documentTocPlugin,
      [headings.default, {anchorsMaintainCase: false}], toc.default, documentTocExportPlugin],
  });
  assert.deepEqual(result.toc, [{value: 'JSON:API Resources', id: 'jsonapi-resources', level: 2}]);
});

for (const [path, label] of [
  ['/repo/versioned_docs/version-13.x/example.md', '목차'],
  ['i18n/ja/docusaurus-plugin-content-docs/version-13.x/example.md', '目次'],
]) {
  test(`marks the leading nested fragment list as ${label}`, async () => {
    const tree = await render('---\nslug: /\n---\n\n<!-- # Original -->\n# Title\n\n- [Introduction](#introduction)\n  - [`Code`](#code)\n\n## Introduction\n\nBody.', path);
    const nav = tree.children.find(node => node.tagName === 'nav');
    assert.equal(nav.properties.role, 'navigation');
    assert.equal(nav.properties['aria-label'], label);
    assert.equal(nav.children.filter(node => node.type === 'element')[0].tagName, 'ul');
    const links = [];
    visit(nav, {type: 'element', tagName: 'a'}, node => { links.push(node.properties.href); });
    assert.deepEqual(links, ['#introduction', '#code']);
    assert.ok(tree.children.some(node => node.tagName === 'h2'));
  });
}

for (const markdown of [
  '# Title\n\n- Install dependencies\n- [Continue](#continue)',
  '# Title\n\n- [External](https://laravel.com)\n- [Internal](#internal)',
  '# Title\n\n- [Introduction](#introduction)\n  - Read the example',
  '# Title\n\nBody paragraph.\n\n- [Introduction](#introduction)',
  '## Section\n\n- [Introduction](#introduction)',
  '# Title\n\nNo contents list.',
]) {
  test(`does not mark a body list as navigation: ${markdown}`, async () => {
    const tree = await render(markdown);
    assert.equal(tree.children.some(node => node.tagName === 'nav'), false);
  });
}
