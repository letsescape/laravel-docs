import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {unified} from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import {visit} from 'unist-util-visit';

import replacePlaceholdersPlugin, {resolveReferencesPlugin} from './replace-placeholders.ts';
import {staleLinkResolution} from '../utils/stale-links.mjs';

assert.deepEqual(
  staleLinkResolution(
    '/docs/10.x/migrations#writing-migrations',
    '10.x',
  ),
  {
    target: '/docs/10.x/migrations#generating-migrations',
    retireMode: null,
  },
);
assert.deepEqual(staleLinkResolution('#assert-similar-json', '8.x'), {
  target: null,
  retireMode: 'bare-inline-code',
});
assert.equal(staleLinkResolution('#unknown', '10.x'), null);
assert.equal(
  staleLinkResolution('https://example.com/docs#writing-migrations', '10.x'),
  null,
);
assert.equal(
  staleLinkResolution('//example.com/docs/migrations#writing-migrations', '10.x'),
  null,
);
assert.equal(
  staleLinkResolution('mailto:migrations#writing-migrations', '10.x'),
  null,
);
assert.deepEqual(
  staleLinkResolution(
    'https://laravel.com/docs/10.x/migrations#writing-migrations',
    '10.x',
  ),
  {
    target: 'https://laravel.com/docs/10.x/migrations#generating-migrations',
    retireMode: null,
  },
);

const processor = unified().use(remarkParse).use(replacePlaceholdersPlugin, {siteDir: '/repo', latestPhpVersion: '13.x'});
test('external repairs match exact URLs and preserve version-specific API semantics', () => {
  const webhook = 'https://developer.paddle.com/webhook-reference/verifying-webhooks';
  assert.equal(staleLinkResolution(webhook, '9.x').target, 'https://classic.paddle.com/webhooks/verifying-webhooks/');
  assert.equal(staleLinkResolution(webhook, '11.x').target, 'https://developer.paddle.com/webhooks/about/signature-verification/');
  assert.equal(staleLinkResolution(webhook + '?custom=1', '9.x'), null);
  assert.equal(staleLinkResolution('https://example.com/' + webhook, '9.x'), null);
  assert.equal(staleLinkResolution(webhook, '13.x'), null);
});

test('unavailable original links keep their label and a localized notice without a dead hyperlink', async () => {
  const source = '[workspace setup](https://github.com/laravel/omega-workspace#setup)';
  for (const [root, notice] of [
    ['rust_versioned_docs', '원문 링크를 현재 이용할 수 없습니다'],
    ['i18n/ja/docusaurus-plugin-content-docs-rust', '原文のリンクは現在利用できません'],
  ]) {
    const tree = await processor.run(processor.parse(source), {path: `/repo/${root}/version-main/installation.md`});
    assert.equal(tree.children[0].children[0].type, 'text');
    assert.match(tree.children[0].children[0].value, new RegExp(`workspace setup.*${notice}`));
  }
});
test('official links use available translations and keep unavailable destinations external', async (t) => {
  const siteDir = mkdtempSync(path.join(tmpdir(), 'localized-links-'));
  t.after(() => rmSync(siteDir, {recursive: true, force: true}));
  for (const file of ['versioned_docs/version-13.x/sanctum.md', 'versioned_docs/version-12.x/sail.md',
    'versioned_docs/version-13.x/installation.md', 'rust_versioned_docs/version-0.x/routing.md',
    'go_versioned_docs/version-main/routing.md',
    'versioned_docs/version-13.x/documentation.md', 'versioned_docs/version-13.x/origin/sanctum.md',
    'src/pages/index.tsx', 'src/pages/php/ai/sdk.tsx', 'src/pages/starter-kits.tsx']) {
    mkdirSync(path.dirname(path.join(siteDir, file)), {recursive: true});
    writeFileSync(path.join(siteDir, file), '');
  }
  for (const framework of ['rust', 'go']) {
    writeFileSync(path.join(siteDir, `${framework}_versions.json`), '["main", "0.x"]');
  }
  const pairs = [
    ['https://laravel.com/docs/sanctum?from=fortify#api-token-authentication', '/php/docs/sanctum/?from=fortify#api-token-authentication'],
    ['https://laravel.com/php/docs/12.x/sail', '/php/docs/12.x/sail/'],
    ['https://laravel.com/php/docs', '/php/docs/installation/'],
    ['https://laravel.com/rust/docs/0.x/routing#parameters', '/rust/docs/routing/#parameters'],
    ['https://laravel.com/go/docs/main/routing', '/go/docs/main/routing/'],
    ['https://laravel.com/ai', '/php/ai/sdk/'],
    ['https://laravel.com', '/'],
    ['https://laravel.com/starter-kits', '/starter-kits/'],
    ...['https://laravel.com/docs/13.x/untranslated', 'https://laravel.com/docs/5.8/authentication',
      'https://laravel.com/docs/documentation', 'https://laravel.com/docs/origin/sanctum',
      'https://laravel.com/cloud', 'https://laravel.com.evil.test/docs/sanctum',
      'https://example.com/docs/sanctum'].map(url => [url, url]),
  ];
  const markdown = pairs.map(([url], i) => `[Link ${i}](${url})`).join('\n\n');
  const renderer = unified().use(remarkParse).use(replacePlaceholdersPlugin, {siteDir, latestPhpVersion: '13.x'});
  for (const root of ['versioned_docs', 'i18n/ja/docusaurus-plugin-content-docs']) {
    const tree = await renderer.run(renderer.parse(markdown), {path: `${siteDir}/${root}/version-13.x/fortify.md`});
    const links = [];
    visit(tree, 'link', node => links.push(node.url));
    assert.deepEqual(links, pairs.map(([, expected]) => expected));
  }
});

test('contribution email renders one visible link and preserves ordinary links', async () => {
  const markdown = '<a href="mailto:security@laravel.com">security@laravel.com</a> ' +
    'taylor@laravel.com [문서](https://laravel.com/docs)';
  const renderer = unified().use(remarkParse).use(remarkGfm)
    .use(replacePlaceholdersPlugin, {siteDir: '/repo', latestPhpVersion: '13.x'}).use(remarkRehype, {allowDangerousHtml: true}).use(rehypeRaw);
  const tree = await renderer.run(renderer.parse(markdown), {path: '/repo/versioned_docs/version-13.x/contributions.md'});
  const links = [];
  visit(tree, 'element', (node) => { if (node.tagName === 'a') links.push(node); });
  assert.deepEqual(links.map((node) => node.properties.href), [
    'mailto:security@laravel.com', 'mailto:taylor@laravel.com', 'https://laravel.com/docs',
  ]);
  assert.equal(links[0].children[0].value, 'security@laravel.com');
});

test('renderer replaces version, installation, and stale links while preserving code examples', async () => {
  const markdown = [
    'Version {{version}}',
    '[Installation](/docs/{{version}}/installation#installation)',
    '[Migrations](/docs/{{version}}/migrations#writing-migrations)',
    '[External](https://example.com/docs/migrations#writing-migrations)',
    '`{{version}}`',
    '```text\n{{version}}\n[Example](#writing-migrations)\n```',
  ].join('\n\n');
  for (const root of ['versioned_docs', 'i18n/ja/docusaurus-plugin-content-docs']) {
    const tree = await processor.run(processor.parse(markdown), {
      path: `/repo/${root}/version-10.x/migrations.md`,
    });
    const links = [];
    const code = [];
    visit(tree, 'link', (node) => links.push(node.url));
    visit(tree, (node) => {
      if (node.type === 'code' || node.type === 'inlineCode') code.push(node.value);
    });
    assert.equal(tree.children[0].children[0].value, 'Version 10.x');
    assert.deepEqual(links, [
      '/php/docs/10.x/installation/#installation',
      '/php/docs/10.x/migrations/#generating-migrations',
      'https://example.com/docs/migrations#writing-migrations',
    ]);
    assert.deepEqual(code, ['{{version}}', '{{version}}\n[Example](#writing-migrations)']);
  }
});

test('reference links follow the same version, repair and retirement rules as inline links', async () => {
  const renderer = unified().use(remarkParse).use(resolveReferencesPlugin)
    .use(replacePlaceholdersPlugin, {siteDir: '/repo', latestPhpVersion: '13.x'}).use(remarkRehype);
  const source = [
    '[Migrations][schema] and [again][SCHEMA]',
    '[schema]: /docs/{{version}}/migrations#writing-migrations "Guide"',
    '[schema]: https://example.com/duplicate',
  ].join('\n\n');
  const rendered = await renderer.run(renderer.parse(source), {path: '/repo/versioned_docs/version-10.x/routing.md'});
  const links = [];
  visit(rendered, {type: 'element', tagName: 'a'}, node => { links.push(node.properties); });
  assert.deepEqual(links, Array(2).fill({href: '/php/docs/10.x/migrations/#generating-migrations', title: 'Guide'}));

  const retired = await renderer.run(renderer.parse('[`assertSimilarJson`][api]\n\n[api]: #assert-similar-json'), {
    path: '/repo/versioned_docs/version-8.x/http-tests.md',
  });
  assert.equal(retired.children[0].children[0].tagName, 'code');
  assert.equal(retired.children[0].children[0].children[0].value, 'assertSimilarJson');
});

test('retired references preserve emphasis in notices and use the plain API name in code', async () => {
  const renderer = unified().use(remarkParse).use(resolveReferencesPlugin)
    .use(replacePlaceholdersPlugin, {siteDir: '/repo', latestPhpVersion: '13.x'}).use(remarkRehype);
  const source = '[**Jared *Lewis***][jared]\n\n[jared]: https://github.com/jrd-lewis';
  const rendered = await renderer.run(renderer.parse(source), {path: '/repo/versioned_docs/version-9.x/test.md'});
  const [label, notice] = rendered.children[0].children;
  assert.equal(label.tagName, 'strong');
  assert.equal(label.children[1].tagName, 'em');
  assert.equal(label.children[1].children[0].value, 'Lewis');
  assert.equal(notice.value, ' (원문 링크를 현재 이용할 수 없습니다)');

  const removed = await renderer.run(renderer.parse('[**assertSimilarJson**][api]\n\n[api]: #assert-similar-json'), {
    path: '/repo/versioned_docs/version-8.x/test.md',
  });
  assert.equal(removed.children[0].children[0].tagName, 'code');
  assert.equal(removed.children[0].children[0].children[0].value, 'assertSimilarJson');
  await assert.rejects(renderer.run(renderer.parse('[**![Logo](logo.png)**][api]\n\n[api]: #assert-similar-json'), {
    path: '/repo/versioned_docs/version-8.x/test.md',
  }), /stale link cannot be retired safely/);
});

test('renderer retires a removed API link without losing its label', async () => {
  const tree = await processor.run(processor.parse('[`assertSimilarJson`](#assert-similar-json)'), {
    path: '/repo/versioned_docs/version-8.x/http-tests.md',
  });
  assert.deepEqual(tree.children[0].children, [{type: 'inlineCode', value: 'assertSimilarJson'}]);
});

test('renderer keeps version and link normalization for MDX document inputs', async () => {
  const content = 'Version {{version}}\n\n[Routing](/docs/{{version}}/routing#parameters)\n\n`{{version}}`';
  const tree = await processor.run(processor.parse(content), {
    path: '/repo/versioned_docs/version-13.x/routing.mdx',
  });
  assert.equal(tree.children[0].children[0].value, 'Version 13.x');
  assert.equal(tree.children[1].children[0].url, '/php/docs/routing/#parameters');
  assert.equal(tree.children[2].children[0].value, '{{version}}');
});

test('renderer repairs the AI SDK schema link without changing the MCP schema link', async () => {
  const markdown = [
    '[JSON Schema](/docs/{{version}}/ai-sdk#tool-input-schemas)',
    '[Laravel MCP](/docs/{{version}}/mcp#tool-input-schemas)',
  ].join('\n\n');
  for (const root of ['versioned_docs', 'i18n/ja/docusaurus-plugin-content-docs']) {
    const tree = await processor.run(processor.parse(markdown), {
      path: `/repo/${root}/version-13.x/validation.md`,
    });
    const links = [];
    visit(tree, 'link', (node) => links.push(node.url));
    assert.deepEqual(links, [
      '/php/docs/ai-sdk/#tools',
      '/php/docs/mcp/#tool-input-schemas',
    ]);
  }
});

for (const version of ['13.x', 'master', '12.x']) {
  for (const label of ['Core Development Discussion', '코어 개발 논의', 'コア開発の議論']) {
    const link = `[${label}](#core-development-discussion)`;
    const markdown = [
      `- ${link}`,
      link,
      `- See ${link}`,
      `\`${link}\``,
      `<!-- ${link} -->`,
      `\`\`\`md\n- ${link}\n\`\`\`\n`,
      `<a name="core-development-discussion"></a>\n## ${label}`,
    ].join('\n\n');
    const original = processor.parse(markdown);
    const tree = await processor.run(processor.parse(markdown), {
      path: `/repo/versioned_docs/version-${version}/contributions.md`,
    });
    assert.deepEqual(tree, original);
  }
}
