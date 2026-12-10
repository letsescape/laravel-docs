import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';

import {flattenRoutes} from '@docusaurus/utils';

const UNRELEASED = new Set(['master', 'main']);

const latestVersion = (versions) => versions.find((version) => !UNRELEASED.has(version)) ?? versions[0];

export const sitemapFilename = (group) => `sitemap-${group}.xml`;

export function sitemapGroups(frameworkVersions) {
  return ['pages', ...Object.entries(frameworkVersions).flatMap(([framework, versions]) => {
    const latest = latestVersion(versions);
    return versions.filter((version) => !UNRELEASED.has(version))
      .map((version) => (version === latest ? framework : `${framework}-${version}`));
  })];
}

// Unreleased versions stay published but are left out of every sitemap.
export function sitemapGroup(pathname, frameworkVersions) {
  const [framework, section, version] = pathname.split('/');
  const versions = frameworkVersions[framework];
  if (!versions || section !== 'docs') return 'pages';
  if (!versions.includes(version) || version === latestVersion(versions)) return framework;
  return UNRELEASED.has(version) ? null : `${framework}-${version}`;
}

export const groupSitemapItems = (group, frameworkVersions) =>
  ({defaultCreateSitemapItems, routes, siteConfig}) => defaultCreateSitemapItems({
    siteConfig,
    routes: flattenRoutes(routes).filter((route) =>
      sitemapGroup(route.path.slice(siteConfig.baseUrl.length), frameworkVersions) === group),
  });

export default function sitemapIndex(_context, {frameworkVersions}) {
  return {
    name: 'sitemap-index',
    async postBuild({outDir, routesPaths, routesBuildMetadata, siteConfig: {url, baseUrl}}) {
      const used = new Set(routesPaths.filter((route) => !routesBuildMetadata[route]?.noIndex)
        .map((route) => sitemapGroup(route.slice(baseUrl.length), frameworkVersions)));
      const entries = sitemapGroups(frameworkVersions).filter((group) => used.has(group))
        .map((group) => `  <sitemap><loc>${new URL(baseUrl + sitemapFilename(group), url).href}</loc></sitemap>`);
      await writeFile(join(outDir, 'sitemap.xml'), [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...entries,
        '</sitemapindex>',
        '',
      ].join('\n'));
    },
  };
}
