import React from 'react';
import DocRootLayout from '@theme-original/DocRoot/Layout';
import type {Props} from '@theme/DocRoot/Layout';
import DocsNavigation from '@site/src/components/DocsNavigation';

export default function DocumentLayout(props: Props) {
  return <><DocsNavigation /><DocRootLayout {...props} /></>;
}
