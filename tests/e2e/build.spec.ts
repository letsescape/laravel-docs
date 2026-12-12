import {test, expect} from '@playwright/test';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join, relative, resolve, sep} from 'node:path';
import {parseDocumentFrontMatter} from '../../src/utils/document-front-matter.mjs';
import {docTopics} from '../../src/utils/doc-topics';
import {localizeProductMetadata} from '../../src/utils/product-metadata';
import {load} from 'cheerio';
import phpVersions from '../../content/versions/php.json';
import staleLinks from '../../content-sync/stale-links.json';
import {announcement} from '../../src/theme/AnnouncementBar/config';
import {DISMISSAL_STORAGE_KEY} from '../../src/theme/AnnouncementBar/constants';

const siteDir = resolve(__dirname, '../..');
const buildDir = join(siteDir, 'build');
const origin = 'https://laravel.chanhyung.kim';
const locales = [
  {locale: 'ko', prefix: '', label: '한국어 문서'},
  {locale: 'ja', prefix: '/ja', label: '日本語ドキュメント'},
];
const normalizedText = (text: string) => text.replace(/\s+/g, ' ').trim();
const collections = [
  {framework: 'php', product: 'Laravel', versions: phpVersions, stable: phpVersions.find(v => v !== 'master')!},
  ...['rust', 'go'].flatMap(framework => {
    const file = join(siteDir, 'content/versions/' + framework + '.json');
    if (!existsSync(file)) return [];
    const versions: string[] = JSON.parse(readFileSync(file, 'utf8'));
    return [{framework, product: framework === 'rust' ? 'Laravel Rust' : 'Laravel Go',
      versions, stable: versions.find(v => v !== 'main')!}];
  }),
];
const landings = ['/', '/php/', '/rust/', '/go/', '/inertia/', '/starter-kits/', '/php/ai/', '/php/ai/sdk/',
  '/php/ai/boost/', '/php/ai/converse/', '/php/ai/agent-kit/', '/php/ai/mcp/'];
type DocumentSource = {id: string; title?: string};
const documents = new Map<string, Map<string, DocumentSource>>();
const documentTargets = new Map<string, Map<string, string>>();
const japaneseAnchors = new Map<string, Set<string>>();
const pages = new Set(locales.flatMap(({prefix}) => [...landings, '/q/'].map(path => prefix + path)));

test.beforeAll(async () => {
  for (const {framework, versions, stable} of collections) {
    expect(versions).toContain(stable);
    expect(new Set(versions).size).toBe(versions.length);
    for (const {locale, prefix} of locales) {
      const root = `${prefix}/${framework}/docs/`;
      const targets = new Map<string, string>();
      documentTargets.set(`${locale}/${framework}`, targets);
      for (const version of versions) {
        const sourceDir = join(siteDir, 'content/translations/docs', framework, version, locale);
        const versionRoot = root + (version === stable ? '' : version + '/');
        const routes = new Map<string, DocumentSource>();
        for (const entry of readdirSync(sourceDir, {recursive: true, withFileTypes: true})) {
          const filePath = join(entry.parentPath, entry.name);
          const name = relative(sourceDir, filePath).split(sep).join('/');
          if (!entry.isFile() || !name.endsWith('.md') ||
            name.split('/').some(part => part.startsWith('_') || part === 'origin') ||
            ['documentation.md', 'readme.md'].includes(entry.name)) continue;
          const {frontMatter} = await parseDocumentFrontMatter({filePath, fileContent: readFileSync(filePath, 'utf8')});
          const rawSlug = frontMatter.slug ?? name.slice(0, -3);
          expect(typeof rawSlug, filePath).toBe('string');
          const slug = rawSlug === '/' && name === 'installation.md' ? 'installation' : String(rawSlug).replace(/^\//, '');
          expect(slug, filePath).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/);
          const route = `${versionRoot}${slug}/`;
          expect(routes.has(route), `duplicate source route: ${route}`).toBe(false);
          routes.set(route, {id: String(frontMatter.id ?? name.slice(0, -3)), title: frontMatter.title == null ? undefined : String(frontMatter.title)});
          pages.add(route);
          targets.set(route, route);
          if (version === stable) targets.set(root + version + '/' + slug + '/', route);
          if (slug === 'installation') {
            targets.set(versionRoot, route);
            targets.set(root + version + '/', route);
          }
          if (framework === 'php') {
            const legacy = prefix + '/docs/';
            targets.set(legacy + version + '/' + slug + '/', route);
            if (version === stable) targets.set(legacy + slug + '/', route);
            if (slug === 'installation') {
              targets.set(legacy + version + '/', route);
              if (version === stable) targets.set(legacy, route);
            }
          }
        }
        expect(routes.has(`${versionRoot}installation/`), sourceDir).toBe(true);
        documents.set(`${locale}/${framework}/${version}`, routes);
      }
    }
  }
});

function checkJapaneseDocumentAnchors($: ReturnType<typeof load>, route: string) {
  for (const link of $('a[href*="#"], area[href*="#"]').toArray()) {
    const href = $(link).attr('href')!;
    const url = new URL(href, origin + route);
    if (url.origin !== origin) continue;
    const path = decodeURIComponent(url.pathname);
    const match = /^\/ja\/([^/]+)\/docs(?:\/|$)/.exec(path);
    if (!match) continue;
    const target = documentTargets.get('ja/' + match[1])?.get(path.replace(/\/index\.html$/, '/').replace(/\/?$/, '/'));
    if (!target) throw new Error(`${route} → ${href}: missing document`);
    const id = decodeURIComponent(url.hash.slice(1).split(':~:')[0]);
    if (!id || id.toLowerCase() === 'top') continue;
    let anchors = japaneseAnchors.get(target);
    if (!anchors) {
      const page = target === route ? $ : load(readFileSync(join(buildDir, target, 'index.html'), 'utf8'));
      anchors = new Set([
        ...page('[id]').map((_, node) => page(node).attr('id')).get(),
        ...page('a[name]').map((_, node) => page(node).attr('name')).get(),
      ]);
      japaneseAnchors.set(target, anchors);
    }
    if (!anchors.has(id)) throw new Error(`${route} → ${href}: anchor missing in ${target}`);
  }
}

test('build contains its homepage and static assets', () => {
  expect(existsSync(join(buildDir, 'index.html'))).toBe(true);
  expect(existsSync(join(buildDir, 'img')) || existsSync(join(buildDir, 'assets'))).toBe(true);
});

for (const {locale, prefix, label} of locales) {
  test(`${locale} build respects notice visibility`, () => {
    for (const route of [`${prefix}/`, `${prefix}/php/docs/installation/`]) {
      const html = readFileSync(join(buildDir, route, 'index.html'), 'utf8');
      const $ = load(html);
      const notice = $(`aside[aria-label="${announcement.locales[locale].label}"]`);
      expect(notice).toHaveLength(announcement.enabled ? 1 : 0);
      if (!announcement.enabled) expect(html).not.toContain(DISMISSAL_STORAGE_KEY);
    }
  });

  const groups = [
    {framework: '', product: '', version: ''},
    ...collections.flatMap(({framework, product, versions}) =>
      versions.map(version => ({framework, product, version}))),
  ];
  for (const {framework, product, version} of groups) {
    const repairedExternalLinks = new Set(staleLinks.links
      .filter(rule => rule.version === version && /^https?:\/\//.test(rule.from))
      .map(rule => rule.from));
    test(`${locale}/${framework}/${version || 'landings and query'} build metadata and alternate links`, async () => {
      const sourceRoutes = documents.get(`${locale}/${framework}/${version}`);
      const routes = version ? [...sourceRoutes!.keys()] : [...landings, '/q/'].map(path => prefix + path);
      if (!version) expect(existsSync(join(buildDir, prefix, 'search/index.html'))).toBe(false);
      for (const route of routes) {
        await test.step(route, async () => {
          const $ = load(readFileSync(join(buildDir, route, 'index.html'), 'utf8'));
          const unrepaired = $('a[href]').toArray().map(node => $(node).attr('href')!)
            .filter(href => repairedExternalLinks.has(href));
          expect(unrepaired, `${route}: retired external links remain in HTML`).toEqual([]);
          checkJapaneseDocumentAnchors($, route);
          const authoredToc = $('.theme-doc-markdown > nav a');
          if (authoredToc.length) {
            const items = (selector: string) => $(selector).toArray().map(node => ({
              href: $(node).attr('href'), text: normalizedText($(node).text()),
            }));
            expect(items('.theme-doc-toc-desktop a')).toEqual(items('.theme-doc-markdown > nav a'));
          }
          const value = (selector: string, attribute: string | null = 'content') => {
            const nodes = $(selector);
            expect(nodes, selector).toHaveLength(1);
            const text = normalizedText((attribute ? nodes.attr(attribute) : nodes.text()) ?? '');
            expect(text, selector).not.toBe('');
            return text;
          };
          expect(value('html', 'lang')).toBe(locale);
          const title = value('head title', null);
          const ogTitle = value('head meta[property="og:title"]');
          const query = route === `${prefix}/q/`;
          const landing = !version && !query;
          const brand = locale === 'ko' ? '라라벨' : 'ララベル';
          if (landing) {
            const metadataText = $('head title, head script[type="application/ld+json"]').text() +
              $('head meta[name="description"], head meta[name="DC.title"], head meta[property^="og:"], head meta[name^="twitter:"]').toArray()
                .filter(node => !/url|image$/.test($(node).attr('name') ?? $(node).attr('property') ?? ''))
                .map(node => $(node).attr('content')).join(' ');
            expect(metadataText).not.toMatch(/\b(?:Laravel|Rust|Go|Inertia|Cloud|Boost|Converse|Agent Kit)\b/);
          }
          if (!version) expect(title === ogTitle || title === `${ogTitle} | ${brand}`).toBe(true);
          expect(new URL(value('head link[rel="canonical"]', 'href')).href).toBe(`${origin}${route}`);
          expect(value('head meta[property="og:site_name"]')).toBe(`${brand} ${label}`);
          expect(value('head meta[property="og:locale"]')).toBe(locale === 'ko' ? 'ko_KR' : 'ja_JP');
          expect(value('head meta[property="og:locale:alternate"]')).toBe(locale === 'ko' ? 'ja_JP' : 'ko_KR');
          expect(value('head meta[name="theme-color"]')).toMatch(/^#[a-f\d]{6}$/i);
          expect(value('head meta[name="twitter:url"]')).toBe(origin + route);
          if (!query) {
            const description = value('head meta[name="description"]');
            expect(description).not.toMatch(/^(?:[-*+]\s|\d+[.)]\s)/);
            expect(value('head meta[property="og:description"]')).toBe(description);
            expect(value('head meta[name="twitter:description"]')).toBe(description);
            expect(value('head meta[name="twitter:title"]')).toBe(ogTitle);
            const image = value('head meta[property="og:image"]');
            expect(value('head meta[name="twitter:image"]')).toBe(image);
            if (new URL(image).origin === origin) expect(existsSync(join(buildDir, new URL(image).pathname))).toBe(true);
            expect(value('head link[rel="describedby"]', 'href')).toBe(`${origin}${prefix}/llms.txt`);
          } else {
            expect($('head link[rel="describedby"]')).toHaveLength(0);
          }
          if (version) {
            expect(value('head meta[name="docsearch:language"]')).toBe(locale);
            expect(value('head meta[name="docsearch:docusaurus_tag"]')).toBe(
              `docs-${framework === 'php' ? 'default' : framework}-${version}`);
            const source = sourceRoutes!.get(route)!;
            const ids = $('article [id]').toArray().map(node => $(node).attr('id'));
            expect(new Set(ids).size, route).toBe(ids.length);
            const markdown = readFileSync(join(buildDir, prefix, framework, 'docs', version, source.id + '.md'), 'utf8');
            expect(markdown.trim(), route).not.toBe('');
            expect(markdown, route).not.toMatch(/^---\r?\n/);
            const heading = $('h1').clone();
            heading.find('.hash-link').remove();
            expect(heading).toHaveLength(1);
            const name = normalizedText(heading.text());
            expect(name).not.toBe('');
            const sourceTitle = normalizedText(source.title ?? name);
            const localized = docTopics.get(sourceTitle.toLowerCase());
            const topic = localized?.[locale === 'ja' ? 'ja' : 'ko'][0] ?? sourceTitle;
            const prefixTitle = localizeProductMetadata(product, locale);
            expect(title).toBe(`${topic} — ${prefixTitle} ${version} ${label}`);
            expect(ogTitle).toBe(`${topic} — ${framework === 'php' ? brand + ' PHP' : prefixTitle} ${version} ${label}`);
            expect(value('head meta[name="DC.title"]')).toBe(sourceTitle);
            expect(value('head link[rel="alternate"][type="text/markdown"]', 'href')).toBe(
              `${origin}${prefix}/${framework}/docs/${version}/${source.id}.md`);
          }
          const robots = $('head meta[name="robots"]').toArray()
            .flatMap((node) => ($(node).attr('content') ?? '').toLowerCase().split(/[\s,]+/));
          if (query) expect(robots).toContain('noindex');
          expect(robots.filter((token) => (query ? ['index', 'all'] : ['noindex', 'none']).includes(token))).toEqual([]);
          const structured = $('head script[type="application/ld+json"]').toArray()
            .map((node) => JSON.parse($(node).text()));
          if (route === '/') {
            expect(structured).toEqual([{
              '@context': 'https://schema.org', '@type': 'WebSite', name: '라라벨 한국어 문서',
              alternateName: '라라벨 한국어 문서', url: `${origin}/`,
            }]);
          } else if (version) {
            const heading = $('h1').clone();
            heading.find('.hash-link').remove();
            const documentName = sourceRoutes!.get(route)!.title ?? normalizedText(heading.text());
            expect(structured).toEqual([{
              '@context': 'https://schema.org', '@type': 'BreadcrumbList',
              itemListElement: [
                {'@type': 'ListItem', position: 1, name: `Laravel ${label}`, item: `${origin}${prefix}/`},
                {'@type': 'ListItem', position: 2, name: framework === 'php' ? 'Laravel PHP' : product, item: `${origin}${prefix}/${framework}/`},
                {'@type': 'ListItem', position: 3, name: documentName, item: `${origin}${route}`},
              ],
            }]);
          } else {
            expect(structured).toEqual([]);
          }
          expect($('head link[rel="alternate"][hreflang]')).toHaveLength(3);
          for (const alternate of [...locales, {locale: 'x-default', prefix: ''}]) {
            const target = `${alternate.prefix}${route.slice(prefix.length)}`;
            expect(value(`head link[rel="alternate"][hreflang="${alternate.locale}"]`, 'href')).toBe(`${origin}${target}`);
            expect(pages.has(target), `missing alternate source: ${target}`).toBe(true);
            expect(existsSync(join(buildDir, target, 'index.html')), target).toBe(true);
          }
        });
      }
    });
  }

  for (const {framework} of collections) {
    test(`${locale}/${framework} build contains exactly the canonical documents and their aliases`, () => {
      const expected = documentTargets.get(`${locale}/${framework}`)!;
      const directories = [join(buildDir, prefix, framework, 'docs')];
      if (framework === 'php') directories.push(join(buildDir, prefix, 'docs'));
      const actual = directories.flatMap(directory => readdirSync(directory, {recursive: true, withFileTypes: true})
        .filter(entry => entry.isFile() && entry.name === 'index.html')
        .map(entry => '/' + relative(buildDir, entry.parentPath).split(sep).join('/') + '/'));
      expect(actual.sort()).toEqual([...expected.keys()].sort());
      for (const [alias, target] of expected) {
        if (alias === target) continue;
        const $ = load(readFileSync(join(buildDir, alias, 'index.html'), 'utf8'));
        const destination = origin + target;
        expect($('link[rel="canonical"]').attr('href'), alias).toBe(destination);
        expect($('body a').attr('href'), alias).toBe(target);
        expect($('meta[http-equiv="refresh"]').attr('content'), alias).toBe('0; url=' + target);
        expect($('meta[name="robots"]').length, alias).toBe(0);
      }
    });
  }

  test(`${locale} sitemap index splits its homepage and released source documents into locale root sitemaps`, () => {
    const $index = load(readFileSync(join(buildDir, prefix, 'sitemap.xml'), 'utf8'), {xmlMode: true});
    expect($index.root().children()).toHaveLength(1);
    expect($index('sitemapindex').attr('xmlns')).toBe('http://www.sitemaps.org/schemas/sitemap/0.9');
    const expectedSitemaps = new Map([[`${prefix}/sitemap-pages.xml`, landings.map(route => origin + prefix + route)]]);
    for (const {framework, versions, stable} of collections) {
      for (const version of versions.filter(version => version !== 'master' && version !== 'main')) {
        const filename = `${prefix}/sitemap-${framework}${version === stable ? '' : '-' + version}.xml`;
        expectedSitemaps.set(filename, [...documents.get(`${locale}/${framework}/${version}`)!.keys()].map(route => origin + route));
      }
    }
    expect($index('sitemapindex > sitemap > loc').toArray().map(node => new URL($index(node).text().trim()).pathname).sort())
      .toEqual([...expectedSitemaps.keys()].sort());
    const actual = $index('sitemapindex > sitemap > loc').toArray().flatMap((sitemap) => {
      const sitemapUrl = $index(sitemap).text().trim();
      const {origin: sitemapOrigin, pathname} = new URL(sitemapUrl);
      expect(sitemapOrigin).toBe(origin);
      expect(pathname).toMatch(new RegExp(`^${prefix}/sitemap-[a-z0-9.-]+\\.xml$`));
      const $ = load(readFileSync(join(buildDir, pathname), 'utf8'), {xmlMode: true});
      expect($('urlset').attr('xmlns'), sitemapUrl).toBe('http://www.sitemaps.org/schemas/sitemap/0.9');
      const urls = $('urlset > url').toArray().map((node) => {
        const loc = $(node).children('loc');
        expect(loc).toHaveLength(1);
        expect(loc.text().trim()).not.toBe('');
        return loc.text().trim();
      });
      expect([...urls].sort(), sitemapUrl).toEqual(expectedSitemaps.get(pathname)!.sort());
      return urls;
    });
    const unreleased = new RegExp(`^${prefix}/[a-z]+/docs/(?:master|main)/`);
    const expected = [...pages].filter((route) =>
      (prefix ? route.startsWith(prefix + '/') : !route.startsWith('/ja/')) && route !== `${prefix}/q/` && !unreleased.test(route));
    expect(new Set(actual).size).toBe(actual.length);
    expect(actual.sort()).toEqual(expected.map((route) => `${origin}${route}`).sort());
  });
}

test('robots.txt declares both locale sitemaps exactly once', () => {
  const robots = readFileSync(join(buildDir, 'robots.txt'), 'utf8');
  const actual = [...robots.matchAll(/^\s*Sitemap:\s*(\S+)\s*$/gim)].map((match) => match[1]);
  expect(new Set(actual).size).toBe(actual.length);
  expect(actual.sort()).toEqual(locales.map(({prefix}) => `${origin}${prefix}/sitemap.xml`).sort());
});

for (const {locale, prefix, label} of locales) {
  test(`${locale} LLM files index published Markdown and include each framework's default version`, () => {
    const index = readFileSync(join(buildDir, prefix, 'llms.txt'), 'utf8');
    const full = readFileSync(join(buildDir, prefix, 'llms-full.txt'), 'utf8');
    for (const file of [index, full]) expect(file.startsWith(`# Laravel ${label}`)).toBe(true);
    const expectedIndex = [`${origin}${prefix}/llms-full.txt`];
    const expectedFull = new Map<string, string>();
    for (const {framework, versions, stable} of collections) {
      for (const version of versions) {
        for (const [route, {id}] of documents.get(`${locale}/${framework}/${version}`)!) {
          const url = `${origin}${prefix}/${framework}/docs/${version}/${id}.md`;
          expectedIndex.push(url);
          if (version === stable) expectedFull.set(url, route);
        }
      }
    }
    const links = [...index.matchAll(/^- \[.*\]\(([^\s)]+)\)$/gm)].map(match => match[1]);
    expect(links.sort()).toEqual(expectedIndex.sort());
    const sections = [...full.matchAll(/^## Laravel (?:PHP|Go|Rust) \S+ — \[.*\]\(([^\s)]+)\)\n\n/gm)];
    expect(sections.map(match => match[1]).sort()).toEqual([...expectedFull.keys()].sort());
    for (const [i, section] of sections.entries()) {
      const pathname = new URL(section[1]).pathname;
      const body = full.slice(section.index! + section[0].length, sections[i + 1]?.index);
      const markdown = readFileSync(join(buildDir, pathname), 'utf8');
      const route = expectedFull.get(section[1])!;
      const fragmentPrefix = origin + route + '#';
      expect(body.trimEnd().replaceAll(fragmentPrefix, '#'), pathname)
        .toBe(markdown.trimEnd().replaceAll(fragmentPrefix, '#'));
      if (route.endsWith('/docs/routing/')) {
        expect(body, pathname).toContain('](' + fragmentPrefix + 'basic-routing)');
      }
    }
  });
}
