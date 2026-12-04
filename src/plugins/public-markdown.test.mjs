import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {llmFiles, publicMarkdown} from './public-markdown.mjs';
import {unified} from 'unified';
import remarkParse from 'remark-parse';
import {visit} from 'unist-util-visit';
import replacePlaceholders from '../remark/replace-placeholders.ts';

test('LLM files index every published version and bundle only the current version of each framework', () => {
  for (const [locale, prefix, siteTitle] of [['ko', '', 'Laravel 한국어 문서'], ['ja', '/ja', 'Laravel 日本語ドキュメント']]) {
    const base = `https://docs.example${prefix}/`;
    const groups = [
      ['Laravel PHP 13.x', true, 'php/docs/13.x/routing.md'],
      ['Laravel PHP 12.x', false, 'php/docs/12.x/routing.md'],
      ['Laravel Go 0.x', true, 'go/docs/0.x/routing.md'],
    ].map(([name, isLast, path]) => ({
      name, isLast,
      documents: [{title: 'Routing [URI]', url: base + path, text: `# Routing\n\n${name} sample text.`}],
    }));
    const bundleUrl = base + 'llms-full.txt';
    const {'llms.txt': index, 'llms-full.txt': full} = llmFiles({locale, bundleUrl, groups});
    for (const file of [index, full]) assert.ok(file.startsWith('# ' + siteTitle));
    const links = [];
    visit(unified().use(remarkParse).parse(index), 'link', node => links.push(node.url));
    assert.deepEqual(links, [bundleUrl, ...groups.map(group => group.documents[0].url)]);
    for (const {name, isLast, documents: [doc]} of groups) {
      assert.ok(index.includes(`## ${name}\n`));
      assert.equal(full.includes(doc.url), isLast);
      assert.equal(full.includes(doc.text), isLast);
    }
  }
});

test('exported official document and landing links retain the selected locale', (t) => {
  const siteDir = mkdtempSync(path.join(tmpdir(), 'markdown-links-'));
  t.after(() => rmSync(siteDir, {recursive: true, force: true}));
  for (const file of ['versioned_docs/version-13.x/sanctum.md', 'src/pages/php/ai/sdk.tsx', 'src/pages/index.tsx']) {
    mkdirSync(path.dirname(path.join(siteDir, file)), {recursive: true});
    writeFileSync(path.join(siteDir, file), '');
  }
  const source = '[Sanctum](https://laravel.com/docs/sanctum#tokens)\n\n[AI](https://laravel.com/ai)\n\n[Laravel](https://laravel.com)';
  for (const baseUrl of ['/', '/ja/']) {
    const output = publicMarkdown(source, {siteDir, framework: 'php', version: '13.x', latestPhp: '13.x', baseUrl,
      linkToDocument: url => url, imageUrl: url => url});
    assert.equal(output, `[Sanctum](${baseUrl}php/docs/sanctum/#tokens)\n\n[AI](${baseUrl}php/ai/sdk/)\n\n[Laravel](${baseUrl})`);
  }
});

test('exports localized links and preserves Markdown examples verbatim', () => {
  const body = [
    '<!-- Original English heading -->', '# 설치', '',
    '<a name="setup"></a>', '<!-- Original paragraph -->', '[설치](/docs/{{version}}/installation#setup)',
    '[메일](mail.md#writing)', '![메일](images/mail.webp)', '',
    '`<!-- in inline code -->`', '',
    '```blade', '<!-- Keep this -->', '[예제](/docs/{{version}}/installation)', '```', '',
    '    <!-- Indented example -->', '',
  ].join('\n');
  const result = publicMarkdown(body, {
    framework: 'php', version: '13.x', latestPhp: '13.x', baseUrl: '/ja/',
    linkToDocument: () => '/ja/php/docs/mail/#writing',
    imageUrl: () => '/ja/php/docs/13.x/images/mail.webp',
  });
  assert.doesNotMatch(result, /Original /);
  assert.ok(result.startsWith('# 설치'));
  for (const text of ['<a name="setup"></a>', '[설치](/ja/php/docs/installation/#setup)',
    '[메일](/ja/php/docs/mail/#writing)', '![메일](/ja/php/docs/13.x/images/mail.webp)',
    '`<!-- in inline code -->`', '    <!-- Indented example -->',
    '```blade\n<!-- Keep this -->\n[예제](/docs/{{version}}/installation)\n```']) {
    assert.ok(result.includes(text), text);
  }
});
test('removing translation comments does not leave reconstructed comments', () => {
  const result = publicMarkdown('<div><!<!-- translation -->-- hidden --></div>', {
    framework: 'php', version: '13.x', latestPhp: '13.x', baseUrl: '/',
    linkToDocument: url => url, imageUrl: url => url,
  });
  assert.equal(result, '<div></div>');
});

test('HTML and public Markdown share document link policy across frameworks and locales', async () => {
  for (const [framework, version, source, expectedLinks] of [
    ['rust', '0.x', '[PHP routing](/docs/13.x/routing#parameters)', ['/php/docs/routing/#parameters']],
    ['go', '0.x', '[PHP routing](/docs/12.x/routing?from=go#parameters)', ['/php/docs/12.x/routing/?from=go#parameters']],
    ['php', '10.x', '[Migrations](/docs/{{version}}/migrations#writing-migrations)', ['/php/docs/10.x/migrations/#generating-migrations']],
    ['php', '8.x', '[`assertSimilarJson`](#assert-similar-json)', []],
  ]) {
    const processor = unified().use(remarkParse).use(replacePlaceholders,
      {siteDir: '/repo', latestPhpVersion: '13.x'});
    const folder = framework === 'php' ? 'versioned_docs' : `${framework}_versioned_docs`;
    const htmlTree = await processor.run(processor.parse(source), {path: `/repo/${folder}/version-${version}/routing.md`});
    const htmlLinks = []; const htmlCode = [];
    visit(htmlTree, 'link', node => htmlLinks.push(node.url));
    visit(htmlTree, 'inlineCode', node => htmlCode.push(node.value));
    assert.deepEqual(htmlLinks, expectedLinks);
    for (const baseUrl of ['/', '/ja/']) {
      const output = publicMarkdown(source, {framework, version, latestPhp: '13.x', baseUrl,
        linkToDocument: url => url, imageUrl: url => url});
      const markdownTree = unified().use(remarkParse).parse(output);
      const markdownLinks = []; const markdownCode = [];
      visit(markdownTree, 'link', node => markdownLinks.push(node.url));
      visit(markdownTree, 'inlineCode', node => markdownCode.push(node.value));
      assert.deepEqual(markdownLinks, htmlLinks.map(url => url.startsWith('/php/docs/') ? baseUrl + url.slice(1) : url));
      assert.deepEqual(markdownCode, htmlCode);
    }
  }
});
