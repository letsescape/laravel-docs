import React from 'react';
import Link from '@docusaurus/Link';
import Translate from '@docusaurus/Translate';
import {useSearchLinkCreator} from '@docusaurus/theme-common';
import SearchBar from '@theme-original/SearchBar';
import type {DocSearchModalProps} from '@docsearch/react';
import {useDocsSearchScope} from '@site/src/utils/docs-search-scope';

export default function SearchBarWrapper() {
  const {facetFilters, scopeParams} = useDocsSearchScope();
  const createSearchLink = useSearchLinkCreator();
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
