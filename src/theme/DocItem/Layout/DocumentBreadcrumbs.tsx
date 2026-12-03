import React, {type ReactNode} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useActivePlugin, useBreadcrumbsStructuredData, useDoc} from '@docusaurus/plugin-content-docs/client';
import JsonLd from '@site/src/components/JsonLd';
import {frameworkForPlugin, frameworks} from '@site/src/utils/framework-docs';

export default function DocumentBreadcrumbs(): ReactNode {
  const {metadata} = useDoc();
  const {siteConfig: {baseUrl}, i18n: {currentLocale}} = useDocusaurusContext();
  const framework = frameworkForPlugin(useActivePlugin()?.pluginId);
  const data = useBreadcrumbsStructuredData({
    breadcrumbs: [
      {type: 'link', label: currentLocale === 'ja' ? 'ホーム' : '홈', href: baseUrl},
      {type: 'link', label: `Laravel ${frameworks[framework]}`, href: `${baseUrl}${framework}/`},
      {type: 'link', label: metadata.title, href: metadata.permalink.replace(/\/?$/, '/')},
    ],
  });
  return <JsonLd data={{...data}} />;
}
