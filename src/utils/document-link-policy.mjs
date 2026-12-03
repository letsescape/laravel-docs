import {canonicalPhpDocUrl} from './php-doc-url.mjs';
import {staleLinkResolution} from './stale-links.mjs';

export const replaceDocumentVersion = (text, version) => text.replaceAll('{{version}}', version);

export function resolveDocumentLink(url, {framework, version, latestPhpVersion}) {
  const normalized = replaceDocumentVersion(url, version);
  const rule = framework === 'php' ? staleLinkResolution(normalized, version) : null;
  if (rule?.target === null) return rule;
  return {target: canonicalPhpDocUrl(rule?.target ?? normalized, latestPhpVersion), retireMode: null};
}
