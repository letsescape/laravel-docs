import React, {type ReactNode} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useDoc, useSidebarBreadcrumbs} from '@docusaurus/plugin-content-docs/client';
import DocItemPaginator from '@theme/DocItem/Paginator';
import DocVersionBanner from '@theme/DocVersionBanner';
import DocItemTOCMobile from '@theme/DocItem/TOC/Mobile';
import DocItemTOCDesktop from '@theme/DocItem/TOC/Desktop';
import DocItemContent from '@theme/DocItem/Content';
import ContentVisibility from '@theme/ContentVisibility';
import type {Props} from '@theme/DocItem/Layout';
import DocsNavigation from '@site/src/components/DocsNavigation';
import CopyMarkdown from './CopyMarkdown';
import DocumentBreadcrumbs from './DocumentBreadcrumbs';
import useDocumentResources from '../useDocumentResources';
import styles from './styles.module.css';

export default function DocItemLayout({children}: Props): ReactNode {
  const {metadata, frontMatter, toc} = useDoc();
  const {markdown} = useDocumentResources();
  const breadcrumbs = useSidebarBreadcrumbs();
  const section = breadcrumbs?.at(-2)?.label;
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const hasToc = toc.length > 0 && !frontMatter.hide_table_of_contents;

  return (
    <>
      <DocumentBreadcrumbs />
      <DocsNavigation />
      <ContentVisibility metadata={metadata} />
      <div className={styles.layout}>
        <div className={styles.main}>
          <DocVersionBanner className={styles.versionBanner} />
          <div className={styles.tools}>
            {section && <span className={styles.category}>{section}</span>}
            <div className={styles.compactCopy}><CopyMarkdown key={markdown} href={markdown} /></div>
          </div>
          {hasToc && <DocItemTOCMobile />}
          <article>
            <DocItemContent>{children}</DocItemContent>
          </article>
          <DocItemPaginator />
        </div>
        <aside className={styles.rail} aria-label={currentLocale === 'ja' ? 'ページ内ナビゲーション' : '문서 내 탐색'}>
          <CopyMarkdown key={markdown} href={markdown} />
          {hasToc && (
            <>
              <p className={styles.tocHeading}>{currentLocale === 'ja' ? 'このページの内容' : '이 페이지의 내용'}</p>
              <DocItemTOCDesktop />
            </>
          )}
        </aside>
      </div>
    </>
  );
}
