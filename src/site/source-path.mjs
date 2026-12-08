import path from 'node:path';
import {getVcsPreset} from '@docusaurus/utils';

export function managedSource(siteDir, filePath) {
  const relative = path.relative(siteDir, path.resolve(siteDir, filePath)).split(path.sep).join('/');
  const sidebar = /^i18n\/(ko|ja)\/docusaurus-plugin-content-docs(?:-(rust|go))?\/version-([^/]+)\.json$/.exec(relative);
  if (sidebar) return `content/sidebars/${sidebar[2] ?? 'php'}/${sidebar[3]}.${sidebar[1]}.json`;
  const match = /^(?:(?:(rust|go)_)?versioned_docs|i18n\/(ko|ja)\/docusaurus-plugin-content-docs(?:-(rust|go))?)\/version-([^/]+)\/(.+)$/.exec(relative);
  if (!match) return relative.startsWith('i18n/') ? `src/${relative}` : relative;
  const [, framework, locale, localizedFramework, version, document] = match;
  return `content/translations/docs/${framework ?? localizedFramework ?? 'php'}/${version}/${locale ?? 'ko'}/${document}`;
}

export function sourceVcs(siteDir) {
  const root = path.resolve(siteDir, '../..');
  const vcs = getVcsPreset('default-v1');
  return {
    initialize: () => vcs.initialize({siteDir: root}),
    getFileCreationInfo: file => vcs.getFileCreationInfo(path.resolve(root, managedSource(siteDir, file))),
    getFileLastUpdateInfo: file => vcs.getFileLastUpdateInfo(path.resolve(root, managedSource(siteDir, file))),
  };
}
