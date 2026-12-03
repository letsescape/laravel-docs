import {test, expect} from '@playwright/test';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join, relative, resolve, sep} from 'node:path';
import {parseDocumentFrontMatter} from '../src/utils/document-front-matter.mjs';
import {koreanDocTitles} from '../src/utils/korean-doc-titles';
import {load} from 'cheerio';
import phpVersions from '../versions.json';
import {announcement} from '../src/theme/AnnouncementBar/config';
import {DISMISSAL_STORAGE_KEY} from '../src/theme/AnnouncementBar/constants';

const siteDir = resolve(__dirname, '..');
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
    const file = join(siteDir, framework + '_versions.json');
    if (!existsSync(file)) return [];
    const versions: string[] = JSON.parse(readFileSync(file, 'utf8'));
    return [{framework, product: framework === 'rust' ? 'Laravel Rust' : 'Laravel Go',
      versions, stable: versions.find(v => v !== 'main')!}];
  }),
];
const landings = ['/', '/php/', '/rust/', '/go/', '/inertia/', '/php/ai/', '/php/ai/sdk/',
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
        const versionDir = `version-${version}`;
        const sourceDir = join(siteDir, locale === 'ko'
          ? (framework === 'php' ? 'versioned_docs' : `${framework}_versioned_docs`)
          : `i18n/ja/docusaurus-plugin-content-docs${framework === 'php' ? '' : '-' + framework}`, versionDir);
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
    test(`${locale}/${framework}/${version || 'landings and query'} build metadata and alternate links`, async () => {
      const sourceRoutes = documents.get(`${locale}/${framework}/${version}`);
      const routes = version ? [...sourceRoutes!.keys()] : [...landings, '/q/'].map(path => prefix + path);
      if (!version) expect(existsSync(join(buildDir, prefix, 'search/index.html'))).toBe(false);
      for (const route of routes) {
        await test.step(route, async () => {
          const $ = load(readFileSync(join(buildDir, route, 'index.html'), 'utf8'));
          checkJapaneseDocumentAnchors($, route);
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
          if (!version) expect(title === ogTitle || title === `${ogTitle} | Laravel`).toBe(true);
          expect(new URL(value('head link[rel="canonical"]', 'href')).href).toBe(`${origin}${route}`);
          expect(value('head meta[property="og:site_name"]')).toBe(`Laravel ${label}`);
          const query = route === `${prefix}/q/`;
          if (!query) {
            const description = value('head meta[name="description"]');
            expect(description).not.toMatch(/^(?:[-*+]\s|\d+[.)]\s)/);
            expect(value('head meta[property="og:description"]')).toBe(description);
          }
          if (version) {
            expect(value('head meta[name="docsearch:language"]')).toBe(locale);
            expect(value('head meta[name="docsearch:docusaurus_tag"]')).toBe(
              `docs-${framework === 'php' ? 'default' : framework}-${version}`);
            const source = sourceRoutes!.get(route)!;
            const markdown = readFileSync(join(buildDir, prefix, framework, 'docs', version, source.id + '.md'), 'utf8');
            expect(markdown.trim(), route).not.toBe('');
            expect(markdown, route).not.toMatch(/^---\r?\n/);
            const heading = $('h1').clone();
            heading.find('.hash-link').remove();
            expect(heading).toHaveLength(1);
            const name = normalizedText(heading.text());
            expect(name).not.toBe('');
            const sourceTitle = normalizedText(source.title ?? name);
            const topic = locale === 'ko' ? koreanDocTitles.get(sourceTitle) ?? sourceTitle : sourceTitle;
            expect(title).toBe(`${topic} — ${product} ${version} ${label}`);
            expect(ogTitle).toBe(sourceTitle);
          }
          const robots = $('head meta[name="robots"]').toArray()
            .flatMap((node) => ($(node).attr('content') ?? '').toLowerCase().split(/[\s,]+/));
          if (query) expect(robots).toContain('noindex');
          expect(robots.filter((token) => (query ? ['index', 'all'] : ['noindex', 'none']).includes(token))).toEqual([]);
          const structured = $('head script[type="application/ld+json"]').toArray()
            .map((node) => JSON.parse($(node).text()));
          if (route === '/') {
            expect(structured).toEqual([{
              '@context': 'https://schema.org', '@type': 'WebSite', name: 'Laravel 한국어 문서',
              alternateName: '라라벨 한국어 문서', url: `${origin}/`,
            }]);
          } else if (version) {
            const items = $('.theme-doc-breadcrumbs .breadcrumbs__item').toArray().slice(1)
              .flatMap(node => {
                const link = $(node).find('.breadcrumbs__link');
                const href = link.attr('href') ?? ($(node).hasClass('breadcrumbs__item--active') ? route : undefined);
                // Link는 화면 href에 trailingSlash를 적용하지만 breadcrumb 데이터에는 적용하지 않는다.
                return href ? [{name: normalizedText(link.text()), item: new URL(href, origin + route).href.replace(/\/$/, '')}] : [];
              });
            expect(structured).toEqual(items.length ? [{
              '@context': 'https://schema.org', '@type': 'BreadcrumbList',
              itemListElement: items.map((item, index) => ({'@type': 'ListItem', position: index + 1, ...item})),
            }] : []);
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

  test(`${locale} sitemap contains exactly its homepage and source documents`, () => {
    const $ = load(readFileSync(join(buildDir, prefix, 'sitemap.xml'), 'utf8'), {xmlMode: true});
    expect($.root().children()).toHaveLength(1);
    expect($('urlset').attr('xmlns')).toBe('http://www.sitemaps.org/schemas/sitemap/0.9');
    const actual = $('urlset > url').toArray().map((node) => {
      const loc = $(node).children('loc');
      expect(loc).toHaveLength(1);
      expect(loc.text().trim()).not.toBe('');
      return loc.text().trim();
    });
    const expected = [...pages].filter((route) =>
      (prefix ? route.startsWith(prefix + '/') : !route.startsWith('/ja/')) && route !== `${prefix}/q/`);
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
