import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import versions from '../../versions.json';

export const stableDocsVersions = versions.filter((version) => version !== 'master');
export const latestDocsVersion = stableDocsVersions[0];

export const docsPathForVersion = (version: string, slug = 'installation'): string => {
  const normalizedSlug = slug.replace(/^\/+/, '').replace(/\/+$/, '') || 'installation';
  const segments = ['php', 'docs', ...(version === latestDocsVersion ? [] : [version]), normalizedSlug];
  return '/' + segments.join('/');
};

export const docsPath = (slug = 'installation'): string =>
  docsPathForVersion(latestDocsVersion, slug);

export function docsVersionsForFramework(framework: string): string[] {
  if (framework === 'php') return versions;
  const file = resolve(__dirname, '../..', framework + '_versions.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
}

export const hasLocalDocs = (framework: string) => docsVersionsForFramework(framework).length > 0;

export const latestDocsPathPattern = /^\/php\/docs\/(?!master(?:\/|$)|\d+\.x(?:\/|$))/;
