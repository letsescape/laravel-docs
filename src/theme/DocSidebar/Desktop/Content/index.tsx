import React from 'react';
import DocSidebarDesktopContent from '@theme-original/DocSidebar/Desktop/Content';
import type {Props} from '@theme/DocSidebar/Desktop/Content';
import {useWindowSize} from '@docusaurus/theme-common';
import {DocsCollectionControls} from '@site/src/components/DocsNavigation';
import './sidebar.css';

export default function SidebarContent(props: Props) {
  const size = useWindowSize({desktopBreakpoint: 1023});
  if (size === 'mobile') return null;
  return <><DocsCollectionControls /><DocSidebarDesktopContent {...props} /></>;
}
