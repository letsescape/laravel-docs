import React, {useEffect, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import {useHistory} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useActiveDocContext, useActivePlugin, useAllDocsData, useDoc, useDocsSidebar} from '@docusaurus/plugin-content-docs/client';
import {useWindowSize} from '@docusaurus/theme-common';
import DocSidebarItems from '@theme/DocSidebarItems';
import IconMenu from '@theme/Icon/Menu';
import SearchBar from '@theme/SearchBar';
import {correspondingDoc, frameworkForPlugin, frameworks, pluginForFramework, type Framework} from '@site/src/utils/framework-docs';
import styles from './styles.module.css';

const historicalVersions = ['7.x', '6.x', '5.8', '5.7', '5.6', '5.5', '5.4', '5.3', '5.2', '5.1', '5.0', '4.2'];

function DocumentVersionSelect() {
  const plugin = useActivePlugin();
  const {activeDoc, activeVersion} = useActiveDocContext(plugin?.pluginId);
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const history = useHistory();
  if (!plugin || !activeDoc || !activeVersion) return null;
  const versions = plugin.pluginData.versions;
  const framework = frameworkForPlugin(plugin.pluginId);
  return (
    <span className={styles.version}>
      <select
        aria-label={currentLocale === 'ja' ? 'ドキュメントのバージョン' : '문서 버전'}
        value={activeVersion.name}
        onChange={(event) => {
          const name = event.target.value;
          const target = versions.find((item) => item.name === name);
          if (target) history.push(correspondingDoc(target, activeDoc.id));
          else if (framework === 'php') {
            const historicalVersion = historicalVersions.find((version) => version === name);
            if (historicalVersion) window.location.assign(`https://laravel.com/php/docs/${historicalVersion}`);
          }
        }}>
        {versions.map(({name, label}) => <option key={name} value={name}>{label}</option>)}
        {framework === 'php' && historicalVersions.filter((name) => !versions.some((v) => v.name === name)).map((name) => (
          <option key={name} value={name}>{name} ↗</option>
        ))}
      </select>
    </span>
  );
}

export function DocsHeaderTools() {
  const size = useWindowSize({desktopBreakpoint: 1023});
  if (size !== 'mobile') return null;
  return <div className={styles.headerTools}><SearchBar /><DocumentVersionSelect /></div>;
}

export function DocsCollectionControls({onNavigate}: {onNavigate?: () => void}) {
  const docs = useAllDocsData();
  const plugin = useActivePlugin();
  const {activeDoc, activeVersion} = useActiveDocContext(plugin?.pluginId);
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const ja = currentLocale === 'ja';

  if (!plugin || !activeVersion || !activeDoc) return null;
  const framework = frameworkForPlugin(plugin.pluginId);

  return (
    <nav className={styles.navigation} aria-label={ja ? 'ドキュメントナビゲーション' : '문서 탐색'}>
      <div className={styles.tabs}>
        {(Object.keys(frameworks) as Framework[]).map((name) => {
          const target = name === framework
            ? activeVersion
            : docs[pluginForFramework(name)]?.versions.find((version) => version.isLast);
          const href = target ? correspondingDoc(target, activeDoc.id) : `https://laravel.com/${name}/docs/installation`;
          return (
            <Link key={name} to={href} onClick={onNavigate} aria-current={name === framework ? 'page' : undefined}>
              <span>{frameworks[name]}</span>
            </Link>
          );
        })}
      </div>
      {!onNavigate && <><SearchBar /><DocumentVersionSelect /></>}
    </nav>
  );
}

export default function DocsNavigation() {
  const {metadata} = useDoc();
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const {pathname} = useHistory().location;
  const windowSize = useWindowSize({desktopBreakpoint: 1023});
  const sidebar = useDocsSidebar();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => { setOpen(false); }, [pathname, windowSize]);
  useEffect(() => {
    if (!open) return;
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.querySelector('.DocSearch-Modal, dialog[open]')) {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [open]);

  if (!sidebar) return windowSize === 'desktop' ? <DocsCollectionControls /> : null;
  if (windowSize === 'desktop') return null;
  return (
    <div className={styles.mobileBar} onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button ref={toggle} type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        aria-controls="document-sidebar-panel" className="clean-btn">
        <IconMenu />
        {currentLocale === 'ja' ? '目次' : '목차'}
      </button>
      <span>{metadata.title}</span>
      <div id="document-sidebar-panel" className={styles.panel} hidden={!open}>
        {open && <>
          <DocsCollectionControls onNavigate={() => setOpen(false)} />
          <nav className="menu" aria-label={currentLocale === 'ja' ? 'ドキュメント一覧' : '문서 목록'}>
            <ul className="theme-doc-sidebar-menu menu__list">
              <DocSidebarItems items={sidebar.items} activePath={pathname} level={1}
                onItemClick={item => { if (item.type === 'link' || (item.type === 'category' && item.href)) setOpen(false); }} />
            </ul>
          </nav>
        </>}
      </div>
    </div>
  );
}
