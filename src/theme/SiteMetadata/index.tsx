import React from 'react';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import SiteMetadata from '@theme-original/SiteMetadata';

export default function SiteMetadataWrapper() {
  const {pathname} = useLocation();
  const {siteConfig: {baseUrl}} = useDocusaurusContext();
  // 오류 HTML에는 존재하지 않는 /404.html/ 대표 URL과 언어별 링크를 생성하지 않는다.
  return pathname.replace(/\/$/, '') === `${baseUrl}404.html` ? null : <SiteMetadata />;
}
