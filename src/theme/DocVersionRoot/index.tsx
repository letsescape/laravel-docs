import React, {useMemo} from 'react';
import type {PropSidebar} from '@docusaurus/plugin-content-docs';
import DocVersionRoot from '@theme-original/DocVersionRoot';
import type {Props} from '@theme/DocVersionRoot';
import {latestDocsVersion} from '@site/src/utils/docs';
import {canonicalPhpDocUrl} from '@site/src/utils/php-doc-url.mjs';

function canonicalizeLinks(items: PropSidebar): PropSidebar {
  return items.map((item) => {
    if (item.type === 'category') return {...item, items: canonicalizeLinks(item.items)};
    if (item.type === 'link' && item.href.startsWith('/docs/')) {
      return {...item, href: canonicalPhpDocUrl(item.href, latestDocsVersion)};
    }
    return item;
  });
}

export default function DocsVersion({version, ...props}: Props) {
  const canonicalVersion = useMemo(() => {
    if (version.pluginId !== 'default') return version;
    const docsSidebars = Object.fromEntries(Object.entries(version.docsSidebars)
      .map(([name, items]) => [name, canonicalizeLinks(items)]));
    return {...version, docsSidebars};
  }, [version]);
  return <DocVersionRoot {...props} version={canonicalVersion} />;
}
