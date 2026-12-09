import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import versions from '../../../content/versions/php.json';

export const stableDocsVersions = versions.filter((version) => version !== 'master');
export const latestDocsVersion = stableDocsVersions[0];

export const docsPathForVersion = (version: string, slug = 'installation'): string => {
  const segments = ['php', 'docs', ...(version === latestDocsVersion ? [] : [version]), slug];
  return '/' + segments.join('/');
};

export const docsPath = (slug = 'installation'): string =>
  docsPathForVersion(latestDocsVersion, slug);

export function docsVersionsForFramework(framework: string): string[] {
  if (framework === 'php') return versions;
  const file = resolve(__dirname, '../../..', 'content/versions/' + framework + '.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
}

export const hasLocalDocs = (framework: string) => docsVersionsForFramework(framework).length > 0;
