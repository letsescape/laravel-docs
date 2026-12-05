import React from 'react';
import Head from '@docusaurus/Head';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import SiteMetadata from '@theme-original/SiteMetadata';

export default function SiteMetadataWrapper() {
  const {pathname} = useLocation();
  const {siteConfig: {baseUrl, url}, i18n: {currentLocale}} = useDocusaurusContext();
  // 오류 HTML에는 존재하지 않는 /404.html/ 대표 URL과 언어별 링크를 생성하지 않는다.
  if (pathname.replace(/\/$/, '') === `${baseUrl}404.html`) return null;
  const ja = currentLocale === 'ja';
  const pagePath = pathname.replace(/\/?$/, '/');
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
