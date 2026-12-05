import React, {type ReactNode} from 'react';
import {translate} from '@docusaurus/Translate';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useActivePlugin, useBreadcrumbsStructuredData, useDoc} from '@docusaurus/plugin-content-docs/client';
import JsonLd from '@site/src/components/JsonLd';
import {frameworkForPlugin, frameworks} from '@site/src/utils/framework-docs';

export default function DocumentBreadcrumbs(): ReactNode {
  const {metadata} = useDoc();
  const {siteConfig: {baseUrl}} = useDocusaurusContext();
  const framework = frameworkForPlugin(useActivePlugin()?.pluginId);
  const siteName = translate({id: 'theme.siteName', message: 'Laravel 한국어 문서'});
  const data = useBreadcrumbsStructuredData({
    breadcrumbs: [
      {type: 'link', label: siteName, href: baseUrl},
      {type: 'link', label: `Laravel ${frameworks[framework]}`, href: `${baseUrl}${framework}/`},
      {type: 'link', label: metadata.title, href: metadata.permalink.replace(/\/?$/, '/')},
    ],
  });
  return <JsonLd data={{...data}} />;
}
