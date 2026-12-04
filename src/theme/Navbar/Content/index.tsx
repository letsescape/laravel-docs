import React, {useEffect, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import Head from '@docusaurus/Head';
import {useColorMode} from '@docusaurus/theme-common';
import {useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useAlternatePageUtils} from '@docusaurus/theme-common/internal';
import NavbarColorModeToggle from '@theme/Navbar/ColorModeToggle';
import NavbarDropdowns, {frameworkLinks, SiteLink, type NavLink} from '@site/src/components/Homepage/NavbarDropdowns';
import {DocsHeaderTools} from '@site/src/components/DocsNavigation';
import {useFrameworkDocLink} from '@site/src/utils/framework-docs';
import './styles.module.css';

const cloud = {label: 'Cloud', href: 'https://laravel.com/cloud'};
const blog = {label: 'Blog', href: 'https://laravel.com/blog'};
const community = [
  {label: 'Events', href: 'https://laravel.com/community'},
  {label: 'Partners', href: 'https://laravel.com/partners'},
];
const aiLinks = [
  {label: 'Laravel AI', href: '/php/ai/'},
  {label: 'Laravel AI SDK', href: '/php/ai/sdk/'},
  {label: 'Laravel Boost', href: '/php/ai/boost/'},
  {label: 'Laravel Converse', href: '/php/ai/converse/'},
  {label: 'Laravel Agent Kit', href: '/php/ai/agent-kit/'},
  {label: 'Laravel MCP', href: '/php/ai/mcp/'},
];

export default function NavbarContent() {
  const {i18n: {currentLocale, localeConfigs, locales}} = useDocusaurusContext();
  const {pathname, search, hash} = useLocation();
  const {colorMode} = useColorMode();
  const alternate = useAlternatePageUtils();
  const docLink = useFrameworkDocLink();
  const segments = pathname.replace(/^\/ja(?=\/|$)/, '').split('/').filter(Boolean);
  const [section, subsection] = segments;
  const framework = section === 'php' || section === 'rust' || section === 'go' ? section : undefined;
  const isDoc = !!framework && subsection === 'docs';
  const ja = currentLocale === 'ja';
  const deploy = ja ? 'Cloud にデプロイ' : 'Cloud에 배포';
  const localesMenu = locales.map(locale => ({
    label: localeConfigs[locale].label,
    lang: localeConfigs[locale].htmlLang,
    href: alternate.createUrl({locale, fullyQualified: false}) + search + hash,
  }));
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState('');
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const theme = isDoc || section === 'q' ? 'auto' : framework === 'rust' ? 'dark' : 'light';
  const activeTheme = theme === 'auto' ? colorMode : theme;

  function closeMobile() {
    dialog.current?.close();
    setMobile(false);
    setOpen('');
  }
  useEffect(() => {
    closeMobile();
  }, [pathname]);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 0);
    update();
    window.addEventListener('scroll', update, {passive: true});
    return () => window.removeEventListener('scroll', update);
  }, []);
  useEffect(() => {
    if (!open || mobile) return;
    const outside = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('.site-nav-group')) setOpen('');
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open, mobile]);
  useEffect(() => {
    if (!mobile) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const desktop = window.matchMedia('(min-width: 50rem)');
    const onResize = () => { if (desktop.matches) closeMobile(); };
    desktop.addEventListener('change', onResize);
    return () => {
      document.body.style.overflow = previous;
      desktop.removeEventListener('change', onResize);
    };
  }, [mobile]);

  function dropdown(label: string, links: NavLink[], inDialog: boolean, locale = false) {
    const id = (inDialog ? 'mobile-' : 'desktop-') + label;
    return <NavbarDropdowns label={label} links={links} mobile={inDialog} locale={locale}
      open={open === id} onToggle={() => setOpen(value => value === id ? '' : id)}
      onClose={() => setOpen(value => value === id ? '' : value)} />;
  }
  function navigation(inDialog: boolean) {
    return <>
      <SiteLink link={cloud} />
      {dropdown('Frameworks', frameworkLinks, inDialog)}
      {dropdown('AI', aiLinks, inDialog)}
      {dropdown('Community', community, inDialog)}
      <SiteLink link={blog} />
      <Link to={docLink('php')} autoAddBaseUrl={false} aria-current={isDoc && framework === 'php' ? 'location' : undefined}>Docs</Link>
    </>;
  }
  function containTab(event: React.KeyboardEvent<HTMLDialogElement>) {
    if (event.key !== 'Tab') return;
    const controls = event.currentTarget.querySelectorAll<HTMLElement>('a[href], button');
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  const localeMenu = (inDialog: boolean) => dropdown(localeConfigs[currentLocale].label, localesMenu, inDialog, true);
  const brand = <Link to="/" aria-label="Laravel" className="site-nav-brand"><span aria-hidden="true" className="site-logo-mark" /></Link>;
  const deployButton = <a className="site-nav-deploy" href={cloud.href}>{deploy}<span className="site-nav-arrow" aria-hidden="true" /></a>;

  return (
    <div className="site-nav-shell" data-palette={theme} data-scrolled={scrolled || undefined} data-document={isDoc || undefined}>
      <Head><meta name="theme-color" content={activeTheme === 'dark' ? '#111110' : '#fdfdfc'} /></Head>
      {brand}
      <div className="site-nav-desktop">{navigation(false)}</div>
      <div className="site-nav-actions">
        {isDoc && <DocsHeaderTools />}
        {(isDoc || section === 'q') && <NavbarColorModeToggle className="navbar-color-mode-toggle" />}
        <div className="site-nav-desktop">{localeMenu(false)}{deployButton}</div>
        <button type="button" className="site-nav-mobile-toggle" aria-label={ja ? 'メニューを開く' : '메뉴 열기'} aria-haspopup="dialog"
          aria-expanded={mobile} onClick={() => { setOpen(''); dialog.current?.showModal(); setMobile(true); }}>
          <span aria-hidden="true" className="site-nav-bars" />
        </button>
      </div>
      <dialog ref={dialog} className="site-mobile-menu" aria-label={ja ? 'サイトメニュー' : '사이트 메뉴'}
        onKeyDown={containTab}
        onClick={event => { if ((event.target as Element).closest('a[href]')) closeMobile(); }}
        onClose={() => { setMobile(false); setOpen(''); }}>
        <div className="site-mobile-bar">{brand}<button type="button" aria-label={ja ? 'メニューを閉じる' : '메뉴 닫기'} onClick={closeMobile}><span aria-hidden="true" className="site-nav-bars" /></button></div>
        <div className="site-mobile-links">{navigation(true)}{localeMenu(true)}</div>
        <div className="site-mobile-bottom">
          {mobile && isDoc && <NavbarColorModeToggle className="site-mobile-theme" />}
          {deployButton}
        </div>
      </dialog>
    </div>
  );
}
