import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

import sitemapIndex, {groupSitemapItems, sitemapGroup, sitemapGroups} from './sitemap-index.mjs';

const frameworkVersions = {php: ['master', '13.x', '12.x'], rust: ['main', '0.x'], go: ['0.x']};

test('sitemap groups follow URL paths and leave out unreleased versions', () => {
  assert.deepEqual(sitemapGroups(frameworkVersions), ['pages', 'php', 'php-12.x', 'rust', 'go']);
  for (const [pathname, group] of [
    ['', 'pages'],
    ['php/', 'pages'],
    ['php/ai/sdk/', 'pages'],
    ['php/docs/routing/', 'php'],
    ['php/docs/13.x/routing/', 'php'],
    ['php/docs/12.x/routing/', 'php-12.x'],
    ['php/docs/master/routing/', null],
    ['rust/docs/installation/', 'rust'],
    ['rust/docs/main/installation/', null],
    ['go/docs/0.x/routing/', 'go'],
    ['inertia/docs/routing/', 'pages'],
  ]) {
    assert.equal(sitemapGroup(pathname, frameworkVersions), group, pathname);
  }
});

test('each sitemap instance receives only the leaf routes of its group', async () => {
  const routes = [
    {path: '/ja/'},
    {path: '/ja/php/docs', routes: [
      {path: '/ja/php/docs/master', routes: [{path: '/ja/php/docs/master/routing/'}]},
      {path: '/ja/php/docs/12.x', routes: [{path: '/ja/php/docs/12.x/routing/'}]},
      {path: '/ja/php/docs', routes: [{path: '/ja/php/docs/routing/'}]},
    ]},
  ];
  const siteConfig = {baseUrl: '/ja/'};
  for (const [group, expected] of [
    ['pages', ['/ja/']],
    ['php', ['/ja/php/docs/routing/']],
    ['php-12.x', ['/ja/php/docs/12.x/routing/']],
  ]) {
    const received = await groupSitemapItems(group, frameworkVersions)({
      routes, siteConfig, defaultCreateSitemapItems: (params) => params.routes.map((route) => route.path),
    });
    assert.deepEqual(received, expected, group);
  }
});

test('index lists the locale root sitemaps of groups with indexable routes', async (t) => {
  const outDir = await mkdtemp(join(tmpdir(), 'sitemap-index-'));
  t.after(() => rm(outDir, {recursive: true, force: true}));
  await sitemapIndex({}, {frameworkVersions}).postBuild({
    outDir,
    routesPaths: ['/ja/', '/ja/q/', '/ja/php/docs/routing/', '/ja/php/docs/master/routing/', '/ja/go/docs/routing/', '/ja/rust/docs/routing/'],
    routesBuildMetadata: {'/ja/q/': {noIndex: true}, '/ja/rust/docs/routing/': {noIndex: true}},
    siteConfig: {url: 'https://docs.example', baseUrl: '/ja/'},
  });
  const xml = readFileSync(join(outDir, 'sitemap.xml'), 'utf8');
  assert.ok(xml.includes('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]), [
    'https://docs.example/ja/sitemap-pages.xml',
    'https://docs.example/ja/sitemap-php.xml',
    'https://docs.example/ja/sitemap-go.xml',
  ]);
});
