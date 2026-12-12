import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {llmFiles, llmVersionOrder, publicMarkdown} from './public-markdown.mjs';
import {unified} from 'unified';
import remarkParse from 'remark-parse';
import {visit} from 'unist-util-visit';
import replacePlaceholders from '../remark/replace-placeholders.ts';

test('public Markdown repairs external references and explains unavailable sources in its locale', () => {
  const source = '[API](https://phpunit.readthedocs.io/en/9.5/annotations.html#group)\n\n' +
    '<https://phpunit.readthedocs.io/en/9.5/annotations.html#group>\n\n' +
    '[Jared Lewis](https://github.com/jrd-lewis)\n\n' +
    '`[Jared Lewis](https://github.com/jrd-lewis)`';
  for (const locale of ['ko', 'ja']) {
    const result = publicMarkdown(source, {framework: 'php', version: '9.x', latestPhp: '13.x', locale, baseUrl: '/'}).text;
    assert.ok(result.includes('[API](https://docs.phpunit.de/en/9.6/annotations.html#group)'));
    assert.ok(result.includes('[https://phpunit.readthedocs.io/en/9.5/annotations.html#group](<https://docs.phpunit.de/en/9.6/annotations.html#group>)'));
    assert.ok(result.includes(locale === 'ja' ? 'Jared Lewis（原文のリンクは現在利用できません）' : 'Jared Lewis (원문 링크를 현재 이용할 수 없습니다)'));
    assert.ok(result.endsWith('`[Jared Lewis](https://github.com/jrd-lewis)`'));
  }
});

test('public Markdown retires reference links using their first definition and preserves literal samples', () => {
  const source = [
    '[`assertSimilarJson`][API] and [assertSimilarJson][api]', '`[sample][api]`',
    '[api]: #assert-similar-json', '[api]: https://example.test/other',
  ].join('\n\n');
  const {text} = publicMarkdown(source, {framework: 'php', version: '8.x', latestPhp: '13.x', baseUrl: '/'});
  assert.ok(text.startsWith('`assertSimilarJson` and `assertSimilarJson`\n\n`[sample][api]`'));
  assert.doesNotMatch(text, /#assert-similar-json/);
  const {text: removed} = publicMarkdown('[Person][]\n\n[person]: https://github.com/jrd-lewis',
    {framework: 'php', version: '9.x', locale: 'ja', baseUrl: '/ja/'});
  assert.equal(removed.trim(), 'Person（原文のリンクは現在利用できません）');
});

test('only the first image definition triggers asset publishing', () => {
  const source = '![Logo][assets]\n\n[assets]: images/first.png\n[ASSETS]: images/missing.png';
  const files = [];
  const {text} = publicMarkdown(source, {
    framework: 'go', version: '0.x', baseUrl: '/',
    imageUrl: file => { files.push(file); return '/go/docs/0.x/' + file; },
  });
  assert.deepEqual(files, ['images/first.png']);
  assert.equal(text, source.replace('images/first.png', '/go/docs/0.x/images/first.png'));
});

test('retiring a formatted API reference keeps the name without Markdown emphasis inside code', () => {
  const {text} = publicMarkdown('[**assertSimilarJson**][api]\n\n[api]: #assert-similar-json',
    {framework: 'php', version: '8.x', baseUrl: '/'});
  assert.equal(text.trim(), '`assertSimilarJson`');
});

test('exports native framework routes and referenced images in the selected locale with URL suffixes intact', () => {
  const source = [
    '[Go](/go/docs/routing/#parameters)', '[Rust](/rust/docs/main/mail/?a=1&amp;b=2#sample)',
    '![Inline](images/sample.png?v=1#foo)', '![Referenced][logo]', '[logo]: <./images/logo.webp> "Logo"',
  ].join('\n\n');
  const images = [];
  const {text, bundleText} = publicMarkdown(source, {
    framework: 'go', version: '0.x', latestPhp: '13.x', baseUrl: '/ja/',
    pageUrl: 'https://docs.example/ja/go/docs/mail/',
    imageUrl: file => { images.push(file); return '/ja/go/docs/0.x/' + file.replace(/^\.\//, ''); },
  });
  assert.deepEqual(images, ['images/sample.png', './images/logo.webp']);
  assert.equal(text, [
    '[Go](/ja/go/docs/routing/#parameters)', '[Rust](/ja/rust/docs/main/mail/?a=1&amp;b=2#sample)',
    '![Inline](/ja/go/docs/0.x/images/sample.png?v=1#foo)', '![Referenced][logo]', '[logo]: </ja/go/docs/0.x/images/logo.webp> "Logo"',
  ].join('\n\n'));
  assert.equal(bundleText, text);
});

test('LLM files index every published version and bundle only the current version of each framework', () => {
  for (const [locale, prefix, siteTitle] of [['ko', '', 'Laravel 한국어 문서'], ['ja', '/ja', 'Laravel 日本語ドキュメント']]) {
    const base = `https://docs.example${prefix}/`;
    const groups = [
      ['Laravel PHP 13.x', true, 'php/docs/13.x/routing.md'],
      ['Laravel PHP 12.x', false, 'php/docs/12.x/routing.md'],
      ['Laravel Go 0.x', true, 'go/docs/0.x/routing.md'],
    ].map(([name, isLast, path]) => ({
      name, isLast,
      documents: [{title: String.raw`Routing [App\URI]`, url: base + path, text: `# Routing\n\n${name} sample text.`}],
    }));
    const bundleUrl = base + 'llms-full.txt';
    const {'llms.txt': index, 'llms-full.txt': full} = llmFiles({locale, bundleUrl, groups});
    for (const file of [index, full]) assert.ok(file.startsWith('# ' + siteTitle));
    const links = [];
    visit(unified().use(remarkParse).parse(index), 'link', node => {
      if (node.url !== bundleUrl) assert.equal(node.children[0].value, String.raw`Routing [App\URI]`);
      links.push(node.url);
    });
    assert.deepEqual(links, [bundleUrl, ...groups.map(group => group.documents[0].url)]);
    for (const {name, isLast, documents: [doc]} of groups) {
      assert.ok(index.includes(`## ${name}\n`));
      assert.equal(full.includes(doc.url), isLast);
      assert.equal(full.includes(doc.text), isLast);
    }
  }
});

test('LLM index lists the current version first and unreleased versions last', () => {
  const versions = [
    {versionName: 'master', isLast: false, banner: 'unreleased'},
    {versionName: '13.x', isLast: true, banner: null},
    {versionName: '12.x', isLast: false, banner: 'unmaintained'},
    {versionName: '11.x', isLast: false, banner: 'unmaintained'},
  ];
  assert.deepEqual(llmVersionOrder(versions).map(version => version.versionName), ['13.x', '12.x', '11.x', 'master']);
});

test('bundle fragment destinations retain their source page while code examples and standalone Markdown are unchanged', () => {
  const source = [
    '[Section](<#introduction> "Intro")', '[More][intro]', '', '[intro]: #introduction',
    '', '`[Example](#introduction)`', '', '```md', '[Section](#introduction)', '```',
  ].join('\n');
  for (const route of ['/php/docs/routing/', '/ja/php/docs/validation/']) {
    const pageUrl = 'https://docs.example' + route;
    const {text, bundleText} = publicMarkdown(source, {framework: 'php', version: '13.x', pageUrl});
    assert.equal(text, source);
    assert.equal(bundleText, source.replace('<#introduction>', `<${pageUrl}#introduction>`)
      .replace('[intro]: #introduction', `[intro]: ${pageUrl}#introduction`));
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
    const {text: output} = publicMarkdown(source, {siteDir, framework: 'php', version: '13.x', latestPhp: '13.x', baseUrl,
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
  const {text: result} = publicMarkdown(body, {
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
  const {text: result} = publicMarkdown('<div><!<!-- translation -->-- hidden --></div>', {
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
      const {text: output} = publicMarkdown(source, {framework, version, latestPhp: '13.x', baseUrl,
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
