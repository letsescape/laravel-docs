import React, {type ReactNode} from 'react';
import {PageMetadata} from '@docusaurus/theme-common';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {koreanDocTitles} from '@site/src/utils/korean-doc-titles';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useDocumentResources from '../useDocumentResources';
import SocialCard from '@site/src/components/SocialCard';

export default function DocItemMetadata(): ReactNode {
  const {metadata, frontMatter, assets} = useDoc();
  const {siteConfig: {url}, i18n: {currentLocale}} = useDocusaurusContext();
  const language = currentLocale === 'ja' ? '日本語ドキュメント' : '한국어 문서';
  const {framework, markdown, titlePrefix} = useDocumentResources();
  const topic = currentLocale === 'ko' ? koreanDocTitles.get(metadata.title) ?? metadata.title : metadata.title;
  const title = `${topic} — ${titlePrefix} ${metadata.version} ${language}`;

  const product = framework === 'php' ? 'Laravel PHP' : titlePrefix;
  return (
    <>
      <PageMetadata
        description={metadata.description}
        keywords={frontMatter.keywords}
      >
        <title>{title}</title>
        <meta name="DC.title" content={metadata.title} />
        <link rel="alternate" type="text/markdown" href={new URL(markdown, url).href} />
      </PageMetadata>
      <SocialCard title={`${topic} — ${product} ${metadata.version} ${language}`} description={metadata.description}
        product={framework} alt={product} image={assets.image ?? frontMatter.image} />
    </>
  );
}
