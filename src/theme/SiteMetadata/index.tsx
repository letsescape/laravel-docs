import React from 'react';
import Head from '@docusaurus/Head';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import routes from '@generated/routes';
import {matchRoutes} from 'react-router-config';
import SiteMetadata from '@theme-original/SiteMetadata';

export default function SiteMetadataWrapper() {
  const {pathname} = useLocation();
  const {siteConfig: {baseUrl, url}, i18n: {currentLocale}} = useDocusaurusContext();
  if (!matchRoutes(routes, pathname).some(({route}) => route.exact)) return null;
  const pagePath = pathname.replace(/\/?$/, '/');
  const ja = currentLocale === 'ja';
  return <>
    <SiteMetadata />
    <Head>
      <meta property="og:locale" content={ja ? 'ja_JP' : 'ko_KR'} />
      <meta property="og:locale:alternate" content={ja ? 'ko_KR' : 'ja_JP'} />
      <meta name="twitter:url" content={url + pagePath} />
      {pagePath !== baseUrl + 'q/' && <link rel="describedby" type="text/plain" href={url + baseUrl + 'llms.txt'} />}
    </Head>
  </>;
}
