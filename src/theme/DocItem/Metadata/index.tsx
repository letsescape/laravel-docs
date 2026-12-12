import React, {type ReactNode} from 'react';
import {PageMetadata} from '@docusaurus/theme-common';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {docTopics} from '@site/src/utils/doc-topics';
import {localizeProductMetadata} from '@site/src/utils/product-metadata';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useDocumentResources from '../useDocumentResources';
import SocialCard from '@site/src/components/SocialCard';

export default function DocItemMetadata(): ReactNode {
  const {metadata, frontMatter, assets} = useDoc();
  const {siteConfig: {url}, i18n: {currentLocale}} = useDocusaurusContext();
  const language = currentLocale === 'ja' ? '日本語ドキュメント' : '한국어 문서';
  const {framework, markdown, titlePrefix} = useDocumentResources();
  const ja = currentLocale === 'ja';
  const topic = docTopics.get(metadata.title.toLowerCase())?.[ja ? 'ja' : 'ko'][0] ?? metadata.title;
  const prefix = localizeProductMetadata(titlePrefix, currentLocale);
  const product = framework === 'php' ? prefix + ' PHP' : prefix;
  const title = `${topic} — ${prefix} ${metadata.version} ${language}`;

  return (
    <>
      <PageMetadata
        description={metadata.description}
        keywords={frontMatter.keywords}
      >
        <title>{title}</title>
        <meta name="DC.title" content={metadata.title} />
        <meta name="author" content={ja ? 'ララベルのドキュメントと翻訳の貢献者' : '라라벨 문서 및 번역 기여자'} />
        <link rel="alternate" type="text/markdown" href={new URL(markdown, url).href} />
      </PageMetadata>
      <SocialCard title={`${topic} — ${product} ${metadata.version} ${language}`} description={metadata.description}
        product={framework} alt={product} image={assets.image ?? frontMatter.image} />
    </>
  );
}
