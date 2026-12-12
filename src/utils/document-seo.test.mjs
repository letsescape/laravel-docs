import assert from 'node:assert/strict';
import {test} from 'node:test';
import {addDocumentSeo} from './document-seo.mjs';
import {documentSource, normalizeDocumentInput} from './document-input.mjs';

const siteDir = '/fixture';
const filePath = `${siteDir}/versioned_docs/version-13.x/routing.md`;
const enrich = (content, frontMatter = {}, file = filePath) =>
  addDocumentSeo({siteDir, filePath: file, result: {content, frontMatter}});

test('uses the real heading and localized paragraph after source comments and TOC', () => {
  const content = '<!-- # Wrong title -->\n# Routing example\n\n- [Introduction](#introduction)\n\n<a name="introduction"></a>\n<!-- ## Introduction -->\n## Introduction\n\n<!-- English paragraph. -->\n한국어 **라우팅**과 [링크](/docs/13.x/routing), `Route`를 설명합니다.\n이어지는 문장입니다.\n';
  const result = enrich(content);
  assert.equal(result.content, content);
  assert.deepEqual(result.frontMatter, {
    title: 'Routing example',
    description: '한국어 라우팅과 링크, Route를 설명합니다. 이어지는 문장입니다.',
  });
});

test('skips code, lists, blockquotes, images and HTML when choosing the description', () => {
  const result = enrich('# `Routing example` {#routing}\n\n```md\nWrong\n```\n\n> Note\n\n1. Entry\n\n![image](image.png)\n\n<div>HTML block</div>\n\n本文の<span>説明</span>です。');
  assert.equal(result.frontMatter.title, 'Routing example');
  assert.equal(result.frontMatter.description, '本文の説明です。');
});

test('keeps explicit metadata, other front matter and the parsed content unchanged', () => {
  const frontMatter = {title: 'Explicit', description: 'Explicit description', slug: '/', image: '/img/test.png'};
  const result = {frontMatter, content: '# Heading\n\nBody'};
  assert.equal(addDocumentSeo({siteDir, filePath, result}), result);
  assert.deepEqual(enrich(result.content, {title: 'Explicit', slug: '/'}).frontMatter,
    {title: 'Explicit', slug: '/', description: 'Body'});
  assert.deepEqual(frontMatter, result.frontMatter);
});

test('uses localized topic summaries only when a description is missing', () => {
  const content = '# Installation\n\nBody';
  assert.equal(enrich(content, {description: 'Explicit'}).frontMatter.description, 'Explicit');
  assert.equal(enrich(content, {title: 'Custom setup'}).frontMatter.description, 'Body');
  assert.match(enrich(content).frontMatter.description, /^라라벨 PHP 13\.x 설치\. 개발 환경/);
  const file = `${siteDir}/i18n/ja/docusaurus-plugin-content-docs-go/version-0.x/installation.md`;
  assert.match(enrich('Body', {title: 'Installation'}, file).frontMatter.description,
    /^ララベル ゴー 0\.x のインストール。開発環境/);
});

test('omits the description when no paragraph is suitable', () => {
  const result = enrich('# Custom setup\n\n**영향도: 낮음**\n\n![image](image.png)');
  assert.deepEqual(result.frontMatter, {title: 'Custom setup'});
});

test('does not add metadata to pages, partials, source caches or excluded documents', () => {
  for (const file of ['src/pages/example.md', 'i18n/en/docusaurus-plugin-content-docs/version-13.x/routing.md',
    'versioned_docs/version-13.x/_partial.md', 'versioned_docs/version-13.x/_parts/example.md',
    'versioned_docs/version-13.x/origin/routing.md', 'versioned_docs/version-13.x/documentation.md',
    'versioned_docs/version-13.x/readme.md', 'versioned_docs/version-13.x/nested/readme.md',
    'versioned_docs/version-13.x/nested/documentation.md', 'versioned_docs/version-13.x/component.mdx',
    '../versioned_docs/version-13.x/routing.md']) {
    const result = {frontMatter: {}, content: '# Heading\n\nBody'};
    assert.equal(addDocumentSeo({siteDir, filePath: `${siteDir}/${file}`, result}), result, file);
  }
});

test('provides localized license metadata without changing the legal text', () => {
  for (const [file, pattern] of [
    [`${siteDir}/versioned_docs/version-8.x/license.md`, /MIT 라이선스/],
    [`${siteDir}/i18n/ja/docusaurus-plugin-content-docs/version-master/license.md`, /MIT ライセンス/],
  ]) {
    const content = 'The MIT License (MIT)\n\nCopyright (c) Taylor Otwell';
    const result = enrich(content, {}, file);
    assert.equal(result.frontMatter.title, 'License');
    assert.match(result.frontMatter.description, pattern);
    assert.equal(result.content, content);
  }
});

test('handles setext headings and is idempotent', () => {
  const result = enrich('<!-- Source -->\nRouting example\n===============\n\n説明です。');
  assert.deepEqual(result.frontMatter, {title: 'Routing example', description: '説明です。'});
  assert.equal(addDocumentSeo({siteDir, filePath, result}), result);
});

test('uses upgrade instructions instead of the preceding impact label', () => {
  for (const label of ['영향 가능성: 높음', '영향도: 높음', '影響の可能性: 高', 'Likelihood Of Impact: High']) {
    const result = enrich(`# Example Upgrade Guide\n\n**${label}**\n\n의존성을 업데이트해야 합니다.`);
    assert.equal(result.frontMatter.description, '의존성을 업데이트해야 합니다.');
  }
});
test('document input owns installation routing independently of SEO metadata', () => {
  for (const root of ['versioned_docs', 'rust_versioned_docs', 'go_versioned_docs',
    'i18n/ja/docusaurus-plugin-content-docs', 'i18n/ko/docusaurus-plugin-content-docs-rust',
    'i18n/ja/docusaurus-plugin-content-docs-go']) {
    const filePath = `${siteDir}/${root}/version-0.x/installation.md`;
    const result = {frontMatter: {slug: '/', title: 'Installation', description: 'Explicit'}, content: '# Installation'};
    assert.equal(addDocumentSeo({siteDir, filePath, result}), result);
    const normalized = normalizeDocumentInput({siteDir, filePath, result});
    assert.equal(normalized.frontMatter.slug, '/installation');
    assert.equal(result.frontMatter.slug, '/');
    assert.equal(addDocumentSeo({siteDir, filePath, result: normalized}), normalized);
    assert.equal(normalizeDocumentInput({siteDir, filePath, result: normalized}), normalized);
    assert.equal(normalizeDocumentInput({siteDir, filePath: filePath + 'x', result}), result);
    assert.equal(enrich(result.content, {slug: '/'}, filePath).frontMatter.slug, '/');
  }
});

test('document identity shares locale and framework interpretation without admitting caches or unrelated inputs', () => {
  assert.deepEqual(documentSource({siteDir, filePath: `${siteDir}/i18n/ja/docusaurus-plugin-content-docs-rust/version-main/nested/routing.md`}),
    {framework: 'rust', locale: 'ja', version: 'main', id: 'nested/routing'});
  assert.deepEqual(documentSource({siteDir, filePath: `${siteDir}/go_versioned_docs/version-0.x/routing.md`}),
    {framework: 'go', locale: 'ko', version: '0.x', id: 'routing'});
  assert.deepEqual(documentSource({siteDir, filePath: `${siteDir}/versioned_docs/version-13.x/routing.mdx`}),
    {framework: 'php', locale: 'ko', version: '13.x', id: 'routing'});
  for (const path of ['i18n/en/docusaurus-plugin-content-docs-rust/version-0.x/installation.md',
    'versioned_docs/version-13.x/_partial.md', 'versioned_docs/version-13.x/origin/installation.md',
    'versioned_docs/version-13.x/documentation.md', 'src/pages/installation.md', '../versioned_docs/version-13.x/installation.md']) {
    const filePath = `${siteDir}/${path}`;
    const result = {frontMatter: {slug: '/'}, content: '# Installation'};
    assert.equal(documentSource({siteDir, filePath}), null);
    assert.equal(normalizeDocumentInput({siteDir, filePath, result}), result);
  }
  const filePath = `${siteDir}/versioned_docs/version-13.x/routing.md`;
  const result = {frontMatter: {slug: '/'}, content: '# Routing'};
  assert.equal(normalizeDocumentInput({siteDir, filePath, result}), result);
});
