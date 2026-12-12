import React, {type ReactNode} from 'react';
import Translate, {translate} from '@docusaurus/Translate';
import {PageMetadata} from '@docusaurus/theme-common';
import Heading from '@theme/Heading';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';

export default function NotFoundContent(): ReactNode {
  const {siteConfig: {baseUrl}} = useDocusaurusContext();
  const title = translate({
    id: 'theme.NotFound.title',
    message: 'Page Not Found',
  });

  return (
    <>
      <PageMetadata title={title}>
        <meta name="robots" content="noindex, follow" />
      </PageMetadata>
      <main className="container margin-vert--xl">
        <div className="row">
          <div className="col col--6 col--offset-3">
            <Heading as="h1" className="hero__title">{title}</Heading>
            <p><Translate id="theme.NotFound.p1">We could not find what you were looking for.</Translate></p>
            <p><Translate id="theme.NotFound.p2">Please contact the owner of the site that linked you to the original URL and let them know their link is broken.</Translate></p>
            <a className="button button--secondary" href={baseUrl}>
              {translate({
                id: 'theme.NotFound.goHome',
                message: 'Go to main page →',
              })}
            </a>
          </div>
        </div>
      </main>
    </>
  );
}
