import assert from 'node:assert/strict';
import {existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync} from 'node:fs';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {load} from 'cheerio';

import latestDocRedirects, {redirectHtml} from './latest-doc-redirects.mjs';

const fixture = async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'latest-doc-redirects-'));
  t.after(() => rm(root, {recursive: true, force: true}));
  return root;
};

const siteUrl = 'https://docs.example.test';
function emitDocument(outDir, relative, html) {
  mkdirSync(join(outDir, relative), {recursive: true});
  writeFileSync(join(outDir, relative, 'index.html'), html);
}

const build = (outDir, routesPaths, baseUrl = '/') =>
  latestDocRedirects({}, {frameworkVersions: {php: ['master', '13.x', '12.x'], rust: ['0.x', 'main'], go: ['0.x', 'main']}}).postBuild({
    outDir, routesPaths, siteConfig: {baseUrl, url: siteUrl},
  });

test('postBuild uses emitted routes and the locale output directory', async (t) => {
  const root = await fixture(t);
  for (const [baseUrl, locale] of [['/project/', 'ko'], ['/project/ja/', 'ja']]) {
    const outDir = join(root, locale);
    const documents = ['php/docs/installation', 'php/docs/custom/nested', 'php/docs/12.x/old-only',
      'php/docs/master/future-only', 'rust/docs/installation', 'go/docs/main/installation'];
    for (const relative of documents) {
      emitDocument(outDir, relative, `<html lang="${locale}"><head>
        <title>${locale} · ${relative}</title>
        <meta property="og:title" content="${relative}">
        <meta property="og:url" content="${siteUrl}${baseUrl}${relative}/">
        <meta property="og:description" content="A &amp; B &lt;script&gt;">
        <meta property="og:image" content="${siteUrl}/img/card.png" onload="unexpected()">
        <meta name="twitter:card" content="summary_large_image">
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#111">
        <meta name="robots" content="index"><script>unexpected()</script>
        </head><body><p>Article</p></body></html>`);
    }
    build(outDir, [baseUrl, ...documents.map(doc => baseUrl + doc + '/'), `${baseUrl}q/`], baseUrl);

    for (const [alias, target] of [
      ['docs', 'php/docs/installation'], ['php/docs', 'php/docs/installation'],
      ['docs/13.x', 'php/docs/installation'], ['php/docs/13.x', 'php/docs/installation'],
      ['docs/custom/nested', 'php/docs/custom/nested'],
      ['docs/13.x/custom/nested', 'php/docs/custom/nested'],
      ['docs/12.x/old-only', 'php/docs/12.x/old-only'],
      ['docs/master/future-only', 'php/docs/master/future-only'],
      ['rust/docs/0.x/installation', 'rust/docs/installation'],
      ['go/docs/main', 'go/docs/main/installation'],
    ]) {
      const $ = load(readFileSync(join(outDir, alias, 'index.html'), 'utf8'));
      assert.equal($('html').attr('lang'), locale);
      assert.equal($('title').text(), `${locale} · ${target}`);
      assert.equal($('meta[property="og:title"]').attr('content'), target);
      assert.equal($('meta[property="og:url"]').attr('content'), `${siteUrl}${baseUrl}${target}/`);
      assert.equal($('meta[property="og:description"]').attr('content'), 'A & B <script>');
      assert.equal($('meta[property="og:image"]').attr('content'), `${siteUrl}/img/card.png`);
      assert.equal($('meta[name="twitter:card"]').attr('content'), 'summary_large_image');
      assert.equal($('meta[name="theme-color"][media="(prefers-color-scheme: dark)"]').attr('content'), '#111');
      assert.equal($('[onload], body p').length, 0);
      assert.equal($('script').length, 1);
      assert.equal($('link[rel=canonical]').attr('href'), `${siteUrl}${baseUrl}${target}/`);
      assert.equal($('meta[name=robots]').length, 0);
      assert.equal($('meta[http-equiv=refresh]').attr('content'), `0; url=${baseUrl}${target}/`);
      assert.equal($('body a').attr('href'), `${baseUrl}${target}/`);
      let location;
      runInNewContext($('script').text(), {window: {location: {
        search: '?source=nav', hash: '#example', replace: (url) => { location = url; },
      }}});
      assert.equal(location, `${baseUrl}${target}/?source=nav#example`);
    }
    for (const absent of ['project', 'ja', 'docs/old-only', 'docs/future-only', 'go/docs/0.x/installation']) {
      assert.equal(existsSync(join(outDir, absent)), false);
    }
  }
});

test('postBuild does not invent a root redirect when no root route was emitted', async (t) => {
  const outDir = await fixture(t);
  emitDocument(outDir, 'php/docs/cache', '<title>Cache</title>');
  build(outDir, ['/php/docs/cache/']);
  assert.equal(existsSync(join(outDir, 'docs/index.html')), false);
  assert.equal(existsSync(join(outDir, 'docs/cache/index.html')), true);
});

test('postBuild rejects symlinked target HTML before publishing any aliases', async (t) => {
  const root = await fixture(t);
  const outDir = join(root, 'build');
  emitDocument(outDir, 'php/docs/cache', '<title>Cache</title>');
  emitDocument(root, 'outside', '<title>Unrelated page</title>');
  mkdirSync(join(outDir, 'php/docs/routing'));
  symlinkSync(join(root, 'outside/index.html'), join(outDir, 'php/docs/routing/index.html'));
  assert.throws(() => build(outDir, ['/php/docs/cache/', '/php/docs/routing/']), /not a physical path/);
  assert.equal(existsSync(join(outDir, 'docs')), false);
});

test('postBuild validates every route before writing', async (t) => {
  const root = await fixture(t);
  for (const slug of [
    '../q', 'a/../../q', 'a//b', '/', 'a\\b', '%2e%2e', '%252e%252e',
    'a?b', 'a#b', 'x</script><script>alert(1)</script>', 'fullwidth．dot',
  ]) {
    const outDir = join(root, 'build');
    assert.throws(() => build(outDir, ['/php/docs/cache/', `/php/docs/${slug}/`]), /unsafe redirect slug/);
    assert.equal(existsSync(outDir), false);
  }
});

test('postBuild rejects collisions with emitted routes and duplicate aliases', async (t) => {
  const outDir = await fixture(t);
  for (const routes of [
    ['/php/docs/cache/', '/docs/cache/'],
    ['/php/docs/cache/', '/docs/cache'],
    ['/php/docs/cache/', '/php/docs/cache/'],
  ]) {
    assert.throws(() => build(outDir, ['/php/docs/installation/', ...routes]), /conflicts with an existing route/);
    assert.equal(existsSync(join(outDir, 'docs')), false);
  }
});

test('postBuild preserves existing output files', async (t) => {
  const outDir = await fixture(t);
  mkdirSync(join(outDir, 'docs/cache'), {recursive: true});
  writeFileSync(join(outDir, 'docs/cache/index.html'), 'existing page');
  assert.throws(() => build(outDir, ['/php/docs/installation/', '/php/docs/cache/']), /already exists/);
  assert.equal(existsSync(join(outDir, 'docs/index.html')), false);
  assert.equal(readFileSync(join(outDir, 'docs/cache/index.html'), 'utf8'), 'existing page');
});

test('postBuild rejects symlinks in the output path', async (t) => {
  const root = await fixture(t);
  const outside = join(root, 'outside');
  mkdirSync(outside);
  for (const relative of ['', 'docs', 'docs/cache']) {
    const outDir = join(root, `build-${relative.length}`);
    const link = join(outDir, relative);
    mkdirSync(join(link, '..'), {recursive: true});
    symlinkSync(outside, link);
    assert.throws(() => build(outDir, ['/php/docs/cache/']), /physical directory/);
    assert.equal(existsSync(join(outside, 'index.html')), false);
    assert.equal(existsSync(join(outside, 'docs')), false);
  }
});

test('plugin rejects unsafe version segments', () => {
  for (const latestVersion of ['', '../13.x', '/13.x', '13.x?query', null]) {
    assert.throws(() => latestDocRedirects({}, {frameworkVersions: {php: [latestVersion]}}), /unsafe documentation version/);
  }
});

test('redirectHtml encodes HTML attributes and script data separately', () => {
  for (const target of [
    '/docs/13.x/x</script><script>alert(1)</script>&"',
    '/docs/13.x/x</ScRiPt ><ScRiPt data-test="x">alert(1)</ScRiPt>&"',
  ]) {
    const $ = load(redirectHtml(target));
    assert.equal($('script').length, 1);
    assert.equal($('a').attr('href'), target);
    let location;
    runInNewContext($('script').text(), {window: {location: {
      search: '', hash: '', replace: (url) => { location = url; },
    }}});
    assert.equal(location, target);
  }
});
