import React from 'react';
import DocSidebarDesktopContent from '@theme-original/DocSidebar/Desktop/Content';
import type {Props} from '@theme/DocSidebar/Desktop/Content';
import {useWindowSize} from '@docusaurus/theme-common';
import {useActivePlugin} from '@docusaurus/plugin-content-docs/client';
import SearchBar from '@theme/SearchBar';
import {withChangelog} from '@site/src/components/DocsNavigation';
import './sidebar.css';

export default function SidebarContent(props: Props) {
  const size = useWindowSize({desktopBreakpoint: 1023});
  const plugin = useActivePlugin();
  if (size === 'mobile') return null;
  return <><div className="docs-sidebar-search"><SearchBar /></div><DocSidebarDesktopContent {...props} sidebar={withChangelog(props.sidebar, plugin?.pluginId)} /></>;
}
