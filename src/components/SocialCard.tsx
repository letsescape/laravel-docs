import React from 'react';
import Head from '@docusaurus/Head';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {translate} from '@docusaurus/Translate';
import {useTitleFormatter} from '@docusaurus/theme-common/internal';
import {localizeProductMetadata} from '@site/src/utils/product-metadata';
import type {Product} from './AiLanding/content';
import type {ProductId} from './FrameworkLanding/types';

type Image = Product | ProductId | 'home' | 'starter-kits';

// The product images are the cards linked by the corresponding laravel.com landing pages.
const images: Record<Image, [file: string, width: number, height: number]> = {
  home: ['laravel-home.png', 2400, 1260],
  php: ['social/php.jpg', 2400, 1260],
  rust: ['social/rust.jpg', 2400, 1260],
  go: ['social/go.jpg', 2000, 1050],
  inertia: ['social/inertia.jpg', 2400, 1260],
  overview: ['social/overview.jpg', 2400, 1260],
  sdk: ['social/sdk.png', 1200, 630],
  boost: ['social/boost.jpg', 2400, 1260],
  converse: ['social/converse.jpg', 2400, 1260],
  'agent-kit': ['social/agent-kit.jpg', 2400, 1260],
  mcp: ['social/mcp.jpg', 2400, 1260],
  'starter-kits': ['social/starter-kits.png', 1200, 630],
};

export default function SocialCard({title, description, product, alt, image, localizeProducts = false}: Readonly<{
  title: string;
  description?: string;
  product: Image;
  alt: string;
  image?: string;
  localizeProducts?: boolean;
}>) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const titleFormatter = useTitleFormatter();
  const local = (text: string) => localizeProducts ? localizeProductMetadata(text, currentLocale) : text;
  const [file, width, height] = images[product];
  const url = useBaseUrl(image ?? `img/${file}`, {absolute: true});
  return <Head>
    {localizeProducts && <title>{local(product === 'home' ? title : titleFormatter.format(title))}</title>}
    {localizeProducts && <meta property="og:site_name" content={local(translate({id: 'theme.siteName', message: 'Laravel 한국어 문서'}))} />}
    <meta property="og:title" content={local(title)} />
    <meta name="twitter:title" content={local(title)} />
    {description && <meta name="description" content={local(description)} />}
    {description && <meta property="og:description" content={local(description)} />}
    {description && <meta name="twitter:description" content={local(description)} />}
    <meta property="og:image" content={url} />
    <meta name="twitter:image" content={url} />
    {!image && <meta property="og:image:alt" content={local(alt)} />}
    {!image && <meta name="twitter:image:alt" content={local(alt)} />}
    {!image && <meta property="og:image:width" content={String(width)} />}
    {!image && <meta property="og:image:height" content={String(height)} />}
  </Head>;
}
