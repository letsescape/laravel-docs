import {useEffect} from 'react';
import useIsBrowser from '@docusaurus/useIsBrowser';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useHistory, useLocation} from '@docusaurus/router';
import {
  getDocsVersionSearchTag,
  useActivePluginAndVersion,
  useAllDocsData,
} from '@docusaurus/plugin-content-docs/client';
import {frameworkForPlugin, frameworks, pluginForFramework, type Framework} from './framework-docs';

function lastScope(key: string): URLSearchParams {
  try {
    return new URLSearchParams(window.localStorage.getItem(key) ?? '');
  } catch {
    return new URLSearchParams();
  }
}

export function useDocsSearchScope() {
  const docs = useAllDocsData();
  const active = useActivePluginAndVersion();
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const isBrowser = useIsBrowser();
  const location = useLocation();
  const history = useHistory();
  const storageKey = `laravel-docs.search.${currentLocale}`;
  const params = new URLSearchParams(isBrowser ? location.search : '');
  const selected = isBrowser && !params.has('framework') && !params.has('version') ? lastScope(storageKey) : params;
  const name = selected.get('framework');
  const requested = name === 'go' || name === 'rust' ? name : 'php';
  const framework = active ? frameworkForPlugin(active.activePlugin.pluginId)
    : docs[pluginForFramework(requested)] ? requested : 'php';
  const pluginId = pluginForFramework(framework);
  const versions = docs[pluginId]!.versions;
  const version = active?.activeVersion ?? versions.find((v) => v.name === selected.get('version')) ??
    versions.find((v) => v.isLast)!;
  const scopeParams = new URLSearchParams({framework, version: version.name}).toString();
  const tag = getDocsVersionSearchTag(pluginId, version.name);

  useEffect(() => {
    if (isBrowser) {
      try {
        window.localStorage.setItem(storageKey, scopeParams);
      } catch {
        // The URL also carries the selection when browser storage is disabled.
      }
    }
  }, [isBrowser, storageKey, scopeParams]);

  function select(nextFramework: Framework, nextVersion?: string) {
    const nextVersions = docs[pluginForFramework(nextFramework)]!.versions;
    const search = new URLSearchParams(history.location.search);
    search.set('framework', nextFramework);
    search.set('version', nextVersion ?? nextVersions.find((v) => v.isLast)!.name);
    history.replace({search: search.toString()});
  }

  return {
    framework, version, versions, tag, select, scopeParams, currentLocale,
    facetFilters: [`language:${currentLocale}`, `docusaurus_tag:${tag}`],
    availableFrameworks: (Object.keys(frameworks) as Framework[]).filter((f) => docs[pluginForFramework(f)]),
  };
}
