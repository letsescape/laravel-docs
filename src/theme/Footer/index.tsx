import React from 'react';
import {useThemeConfig} from '@docusaurus/theme-common';
import FooterSection from '@site/src/components/Homepage/FooterSection';

export default function Footer() {
  return useThemeConfig().footer ? <FooterSection /> : null;
}
