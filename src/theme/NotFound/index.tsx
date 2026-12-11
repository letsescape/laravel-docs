import React, {type ReactNode, useEffect} from 'react';
import Translate, {translate} from '@docusaurus/Translate';
import {useHistory} from '@docusaurus/router';
import {PageMetadata} from '@docusaurus/theme-common';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useAllDocsData} from '@docusaurus/plugin-content-docs/client';
import {canonicalPhpDocUrl} from '@site/src/utils/php-doc-url.mjs';
import {latestDocsVersion} from '@site/src/utils/docs';

export default function NotFound(): ReactNode {
  const title = translate({
    id: 'theme.NotFound.title',
    message: 'Page Not Found',
  });
  const {siteConfig, i18n} = useDocusaurusContext();
  const history = useHistory();
  const docs = useAllDocsData();

  // siteConfig.baseUrl은 로케일별 빌드에서 이미 로케일 접두사 포함
  // 예: ja 빌드 → "/ja/"
  // 별도의 로케일 접두사 추가 시 "/ja/ja/"와 같은 이중 접두사 발생
  // 따라서 baseUrl만 사용해 정규화
  const baseUrl = siteConfig.baseUrl.endsWith('/')
    ? siteConfig.baseUrl
    : `${siteConfig.baseUrl}/`;
  const target = baseUrl;
  useEffect(() => {
    let {pathname, search, hash} = window.location;

    if (pathname === `${baseUrl}404.html`) {
      const from = new URLSearchParams(search).get('from');
      if (from?.startsWith(baseUrl)) {
        try {
          const original = new URL(from, window.location.origin);
          if (original.origin === window.location.origin && original.pathname.startsWith(baseUrl)) {
            ({pathname, search, hash} = original);
            history.replace(`${pathname}${search}${hash}`);
          }
        } catch {
          // 잘못된 복귀 주소는 무시하고 현재 로케일의 404 안내를 유지한다.
        }
      }
    }

    // GitHub Pages는 모든 누락 경로에 기본 로케일의 404.html을 제공한다.
    const locale = i18n.locales.find((candidate) => candidate !== i18n.defaultLocale &&
      pathname.startsWith(i18n.localeConfigs[candidate].baseUrl)) ?? i18n.defaultLocale;
    if (locale !== i18n.currentLocale) {
      const localized404 = `${i18n.localeConfigs[locale].baseUrl}404.html`;
      window.location.replace(`${localized404}?from=${encodeURIComponent(`${pathname}${search}${hash}`)}`);
      return undefined;
    }

    const localPath = '/' + pathname.slice(baseUrl.length);
    const alias = canonicalPhpDocUrl(localPath, latestDocsVersion);
    if (alias !== localPath) {
      const canonical = baseUrl + alias.slice(1);
      if (docs.default?.versions.some((version) => version.docs.some((doc) => doc.path.replace(/\/?$/, '/') === canonical))) {
        window.location.replace(canonical + search + hash);
      }
      return undefined;
    }
  }, [baseUrl, target, history, i18n, docs]);

  return (
    <>
      <PageMetadata title={title}>
        <meta name="robots" content="noindex, follow" />
      </PageMetadata>
      <Layout>
        <main className="container margin-vert--xl">
          <div className="row">
            <div className="col col--6 col--offset-3">
              <Heading as="h1" className="hero__title">{title}</Heading>
              <p><Translate id="theme.NotFound.p1">We could not find what you were looking for.</Translate></p>
              <p><Translate id="theme.NotFound.p2">Please contact the owner of the site that linked you to the original URL and let them know their link is broken.</Translate></p>
              <a className="button button--secondary" href={target}>
                {translate({
                  id: 'theme.NotFound.goHome',
                  message: 'Go to main page →',
                })}
              </a>
            </div>
          </div>
        </main>
      </Layout>
    </>
  );
}
