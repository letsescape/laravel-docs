import React from 'react';
import Head from '@docusaurus/Head';
import {useLocation} from '@docusaurus/router';
import Translate, {translate} from '@docusaurus/Translate';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import JsonLd from '@site/src/components/JsonLd';
import {localizeProductMetadata} from '@site/src/utils/product-metadata';

const TRANSLATION_IN_PROGRESS_LOCALES = new Set(['en']);

function Root({children}: Readonly<{children: React.ReactNode}>): React.ReactElement {
  const {siteConfig, i18n} = useDocusaurusContext();
  const {currentLocale} = i18n;
  const {pathname} = useLocation();
  const showTranslationBanner = TRANSLATION_IN_PROGRESS_LOCALES.has(currentLocale);

  const siteName = translate({
    id: 'theme.siteName',
    message: 'Laravel 한국어 문서',
    description: 'The localized Open Graph site name',
  });

  return (
    <>
      <Head>
        <meta property="og:site_name" content={localizeProductMetadata(siteName, currentLocale)} />
      </Head>
      {pathname === '/' && <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: localizeProductMetadata(siteName, currentLocale),
        alternateName: '라라벨 한국어 문서',
        url: new URL('/', siteConfig.url).href,
      }} />}
      {showTranslationBanner && (
        <div className="translation-banner" role="status">
          <Translate
            id="theme.translationBanner.message"
            description="The message for the translation banner shown on locales that are still being translated"
          >
            This documentation is currently being translated. Some pages may appear in Korean.
          </Translate>
        </div>
      )}
      {children}
    </>
  );
}

export default Root;
