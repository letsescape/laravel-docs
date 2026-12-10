import {existsSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {documentSource} from './document-input.mjs';
import {canonicalPhpDocUrl} from './php-doc-url.mjs';
import {staleLinkResolution} from './stale-links.mjs';

export const replaceDocumentVersion = (text, version) => text.replaceAll('{{version}}', version);

function localLaravelLink(url, siteDir, latestPhpVersion) {
  const match = /^(?:https?:)?\/\/(?:www\.)?laravel\.com(\/[^?#]*)?([?#].*)?$/.exec(url);
  if (!match || !siteDir) return url;
  const [, pathname = '/', suffix = ''] = match;
  const document = /^\/(?:(php|rust|go)\/)?docs(?:\/(.*))?$/.exec(pathname);
  if (document) {
    const framework = document[1] ?? 'php';
    const prefix = framework === 'php' ? '' : `${framework}_`;
    let latest = latestPhpVersion;
    if (framework !== 'php') {
      const versionsFile = path.join(siteDir, `${prefix}versions.json`);
      if (!existsSync(versionsFile)) return url;
      latest = JSON.parse(readFileSync(versionsFile, 'utf8')).find(version => version !== 'main');
    }
    const parts = (document[2] ?? '').split('/').filter(Boolean);
    const version = /^(?:master|main|\d+\.x|\d+\.\d+)$/.test(parts[0]) ? parts.shift() : latest;
    const slug = parts.join('/') || 'installation';
    if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(slug) || !version) return url;
    const filePath = path.join(siteDir, `${prefix}versioned_docs`, `version-${version}`, `${slug}.md`);
    if (!documentSource({siteDir, filePath}) || !existsSync(filePath)) return url;
    return `/${framework}/docs/${version === latest ? '' : version + '/'}${slug}/${suffix}`;
  }
  const aliases = {'/ai': '/php/ai/sdk', '/boost': '/php/ai/boost', '/mcp': '/php/ai/mcp'};
  const route = aliases[pathname.replace(/\/$/, '')] ?? pathname;
  const slug = route.replace(/^\/|\/$/g, '');
  if (slug && !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(slug)) return url;
  const pages = path.join(siteDir, 'src/pages');
  if (!existsSync(path.join(pages, `${slug}.tsx`)) && !existsSync(path.join(pages, slug, 'index.tsx'))) return url;
  return (slug ? `/${slug}/` : '/') + suffix;
}

export function resolveDocumentLink(url, {framework, version, latestPhpVersion, siteDir}) {
  const normalized = replaceDocumentVersion(url, version);
  const rule = framework === 'php' || /^https?:\/\//.test(normalized)
    ? staleLinkResolution(normalized, version) : null;
  if (rule?.target === null) return rule;
  const target = canonicalPhpDocUrl(rule?.target ?? normalized, latestPhpVersion);
  return {target: localLaravelLink(target, siteDir, latestPhpVersion), retireMode: null};
}
