import React, {useEffect} from 'react';
import Link from '@docusaurus/Link';
import Translate from '@docusaurus/Translate';
import {useSearchLinkCreator} from '@docusaurus/theme-common';
import SearchBar from '@theme-original/SearchBar';
import type {DocSearchModalProps} from '@docsearch/react';
import {useDocsSearchScope} from '@site/src/utils/docs-search-scope';

export default function SearchBarWrapper() {
  const {facetFilters, scopeParams} = useDocsSearchScope();
  const createSearchLink = useSearchLinkCreator();
  useEffect(() => {
    const root = document.getElementById('__docusaurus')!;
    // DocSearch는 모달을 body에 붙이고 닫기 전에 검색 버튼으로 포커스를 옮긴다.
    const observer = new MutationObserver(() => {
      const open = document.body.classList.contains('DocSearch--active');
      if (root.inert === open) return;
      root.inert = open;
      if (!open && document.activeElement === document.body) {
        root.querySelector<HTMLButtonElement>('.DocSearch-Button')?.focus({preventScroll: true});
      }
    });
    observer.observe(document.body, {attributes: true, attributeFilter: ['class']});
    return () => {
      observer.disconnect();
      root.inert = false;
    };
  }, []);

  const resultsFooterComponent: DocSearchModalProps['resultsFooterComponent'] = ({state}) => (
    <Link to={`${createSearchLink(state.query)}&${scopeParams}`}>
      <Translate id="theme.SearchBar.seeAll" values={{count: state.context.nbHits}}>
        {'See all {count} results'}
      </Translate>
    </Link>
  );

  return (
    <SearchBar
      contextualSearch={false}
      searchParameters={{facetFilters}}
      resultsFooterComponent={resultsFooterComponent}
    />
  );
}
