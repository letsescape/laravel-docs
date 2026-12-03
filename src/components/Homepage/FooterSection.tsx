import React from 'react';
import Link from '@docusaurus/Link';
import {useLocation} from '@docusaurus/router';
import IconGitHub from '@theme/Icon/Socials/GitHub';
import IconLinkedIn from '@theme/Icon/Socials/LinkedIn';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {frameworkLinks, SiteLink} from './NavbarDropdowns';
import './FooterSection.css';

const products = [
  {label: 'Cloud', href: 'https://laravel.com/cloud'},
  {label: 'Forge', href: 'https://forge.laravel.com'},
  {label: 'Nightwatch', href: 'https://nightwatch.laravel.com'},
];
const legal = [
  {label: 'Legal', href: 'https://laravel.com/legal'},
  {label: 'Trust', href: 'https://trust.laravel.com'},
  {label: 'Status', href: 'https://status.laravel.com'},
];
const community = [
  {label: 'Laravel Korea', href: 'https://laravel.kr'},
  {label: 'PHP Korea', href: 'https://php64.net'},
  {label: 'Laravel, Open Chat', href: 'https://open.kakao.com/o/g3dWlf0'},
  {label: 'Modern PHP, Discord', href: 'https://discord.gg/WUMhVr85cv'},
];
const social = [
  {label: 'LinkedIn', Icon: IconLinkedIn, href: 'https://linkedin.chanhyung.kim/'},
  {label: 'GitHub', Icon: IconGitHub, href: 'https://git.chanhyung.kim/'},
];

export default function FooterSection() {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const {pathname} = useLocation();
  const route = pathname.replace(/^\/ja(?=\/|$)/, '');
  const ja = currentLocale === 'ja';
  const palette = /^\/(?:php|rust|go)\/docs\b|^\/q\b/.test(route) ? 'auto' : /^\/rust\/?$/.test(route) ? 'dark' : 'light';
  const groups = [
    {title: ja ? '製品' : '제품', items: products},
    {title: ja ? 'フレームワーク' : '프레임워크', items: frameworkLinks},
    {title: ja ? '会社' : '회사', items: [
      {label: 'Blog', href: 'https://laravel.com/blog'},
      {label: 'Community', href: 'https://laravel.com/community'},
      {label: 'Partners', href: 'https://laravel.com/partners'},
      {label: ja ? '採用情報' : '채용', href: 'https://laravel.com/team#positions'},
      {label: ja ? 'チーム紹介' : '팀 소개', href: 'https://laravel.com/team'},
    ]},
  ];
  return <footer className="site-footer" data-palette={palette}>
    <div className="site-footer-inner">
      <nav className="site-footer-grid" aria-label={ja ? 'フッター' : '푸터'}>
        <div className="site-footer-brand">
          <Link to="/" aria-label="Laravel"><span aria-hidden="true" className="site-logo-mark" /></Link>
          <p>{ja ? 'アプリケーションの開発からスケールまで。' : '애플리케이션 개발부터 확장까지.'}</p>
        </div>
        <div className="site-footer-groups">
          {groups.map(({title, items}) => <section key={title}>
            <h2>{title}</h2>
            <ul>{items.map(link => <li key={link.href}><SiteLink link={link} /></li>)}</ul>
          </section>)}
          <section>
            <h2>{ja ? 'コミュニティ' : '커뮤니티'}</h2>
            <ul>{community.map(link => <li key={link.href}><SiteLink link={link} /></li>)}</ul>
            <a className="site-footer-note" href="https://github.com/letsescape/laravel-docs">
              {ja ? '個人による非公式翻訳' : '개인 비공식 번역'}
            </a>
          </section>
        </div>
      </nav>
      <div className="site-footer-bottom">
        <div><a href="https://laravel.com">© 2026 Laravel</a></div>
        <ul>{legal.map(link => <li key={link.label}><SiteLink link={link} /></li>)}</ul>
        <ul className="site-footer-social" aria-label={ja ? 'ソーシャルリンク' : '소셜 링크'}>{social.map(({label, href, Icon}) =>
          <li key={label}><a aria-label={label} href={href}><Icon aria-hidden="true" /></a></li>
        )}</ul>
      </div>
    </div>
  </footer>;
}
