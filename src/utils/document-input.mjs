import path from 'node:path';

export function documentSource({siteDir, filePath}) {
  const relative = path.relative(siteDir, filePath).split(path.sep).join('/');
  const match = /^(?:(?:(rust|go)_)?versioned_docs|i18n\/(ko|ja)\/docusaurus-plugin-content-docs(?:-(rust|go))?)\/version-([^/]+)\/(.+)\.mdx?$/.exec(relative);
  if (!match) return null;
  const [, framework, locale, localizedFramework, version, id] = match;
  if (id.split('/').some(part => part.startsWith('_') || part === 'origin') ||
      ['documentation', 'readme'].includes(id.split('/').at(-1))) return null;
  return {framework: framework ?? localizedFramework ?? 'php', locale: locale ?? 'ko', version, id};
}

export function normalizeDocumentInput({siteDir, filePath, result}) {
  if (!filePath.endsWith('.md')) return result;
  const source = documentSource({siteDir, filePath});
  if (source?.id !== 'installation' || result.frontMatter.slug !== '/') return result;
  return {...result, frontMatter: {...result.frontMatter, slug: '/installation'}};
}
