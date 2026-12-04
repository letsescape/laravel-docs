import React, {useEffect, useState, type CSSProperties, type ReactNode} from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import SocialCard from '@site/src/components/SocialCard';
import {useFrameworkDocLink} from '@site/src/utils/framework-docs';
import {useCopyCommand} from '@site/src/utils/use-copy-command';
import {productNames, start, type Copy, type Example, type ProductPage} from './content';
import {Faq} from './Faq';
import {ProjectStats} from './ProjectStats';
import styles from './styles.module.css';

const statsLabels: Copy[] = [['릴리스', 'リリース'], ['기여자', 'コントリビューター'], ['GitHub 스타', 'GitHub スター'], ['열린 PR', 'オープン PR']];

function CopyCommand({command, ja}: {command: string; ja: boolean}) {
  const {status, copy} = useCopyCommand(command);

  return (
    <div className={styles.command} style={{'--characters': command.length} as CSSProperties}>
      <span aria-hidden="true">$</span><code><span>{command}</span></code>
      <button type="button" onClick={copy} aria-label={ja ? 'インストールコマンドをコピー' : '설치 명령 복사'}>
        <span className={styles.copyIcon} aria-hidden="true">
          {status === 'done' ? '✓' : status === 'failed' ? (ja ? 'コピー失敗' : '복사 실패') : '⧉'}
        </span>
      </button>
      <span className={styles.visuallyHidden} role="status">
        {status === 'done' && (ja ? 'コピーしました' : '복사했습니다')}
        {status === 'failed' && (ja ? 'コピー失敗' : '복사 실패')}
      </span>
    </div>
  );
}

function Examples({examples, label}: {examples: Example[]; label: string}) {
  const [active, setActive] = useState(0);
  return (
    <div className={styles.examples}>
      <div className={styles.files} role="group" aria-label={label}>
        {examples.map((example, index) => examples.length === 1
          ? <span key={example.name}>{example.name}</span>
          : <button key={example.name} type="button" aria-pressed={active === index} onClick={() => setActive(index)}>{example.name}</button>)}
      </div>
      <pre><code>{examples[active].code}</code></pre>
    </div>
  );
}

export default function AiLanding({page, renderDemo}: {
  page: ProductPage;
  renderDemo?: (sectionId: string, ja: boolean) => ReactNode;
}) {
  const {i18n} = useDocusaurusContext();
  const docLink = useFrameworkDocLink();
  const ja = i18n.currentLocale === 'ja';
  const local = (value: Copy) => typeof value === 'string' ? value : value[ja ? 1 : 0];
  const heading = local(page.title);
  const description = local(page.description);
  const path = (href: string) => href.startsWith('/') && ja ? '/ja' + href : href;
  const primary = docLink('php', page.doc);
  const [activeSection, setActiveSection] = useState(page.sections[0].id);

  useEffect(() => {
    const nodes = [...page.sections.map(section => section.id), page.startId]
      .map(id => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    function updateActive() {
      const visible = nodes.filter(node => node.getBoundingClientRect().top <= window.innerHeight * 0.32);
      setActiveSection((visible.at(-1) ?? nodes[0])?.id);
    }
    updateActive();
    window.addEventListener('scroll', updateActive, {passive: true});
    return () => window.removeEventListener('scroll', updateActive);
  }, [page]);

  const actions = (
    <div className={styles.actions}>
      <Link className={styles.primary} to={primary}>{local(page.primaryLabel)} <span aria-hidden="true">›</span></Link>
      <Link className={styles.secondary} to={path(page.secondary.href)}>{local(page.secondary.label)}</Link>
    </div>
  );

  const title = ja ? page.name : `${page.name} — ${page.topic}`;
  return (
    <Layout title={title} description={description}>
      <SocialCard title={title} description={description} product={page.id} alt={page.name} />
      <main className={styles.surface}>
        <div className={styles.frame}>
          <header className={styles.hero} data-product={page.id}>
            <div className={styles.heroInner}>
              <div>
                <h1>{heading}</h1>
                <p>{description}</p>
                {page.providers && <div className={styles.providers}>{page.providers}</div>}
              </div>
              <div className={styles.heroActions}>
                {actions}
                {page.command && <CopyCommand key={page.id} command={page.command} ja={ja}/>}
              </div>
            </div>
          </header>
          <div className={styles.columns}>
            <nav className={styles.sidebar} aria-label={ja ? 'このページの目次' : '이 페이지의 목차'}>
              <div>{[...page.sections, {id: page.startId, label: start}].map(section => (
                <a key={section.id} href={'#' + section.id} aria-current={activeSection === section.id ? 'location' : undefined}>{local(section.label)}</a>
              ))}</div>
            </nav>
            <div className={styles.article}>
              {page.sections.map(section => (
                <section key={section.id} id={section.id} className={styles.section}>
                  <div className={styles.kicker}>{local(section.label)}</div>
                  <h2>{local(section.title)}</h2>
                  {section.body && <p>{local(section.body)}</p>}
                  {renderDemo?.(section.id, ja)}
                  {section.examples && <Examples key={section.id} examples={section.examples} label={ja ? 'コード例' : '코드 예제'}/>}
                  {section.cards && <div className={styles.cards}>{section.cards.map(card => <div key={local(card.title)}><h3>{local(card.title)}</h3><p>{local(card.body)}</p></div>)}</div>}
                  {section.link && <Link className={styles.inlineLink} to={path(section.link.href)}>{local(section.link.label)} <span aria-hidden="true">→</span></Link>}
                  {section.stats && <><ProjectStats labels={statsLabels.map(local)} values={section.stats}/><small>2026-12-03 · GitHub</small></>}
                  {section.questions && <Faq questions={section.questions} local={local}/>}
                  {section.related && <div className={styles.related}>{section.related.map(key => <Link key={key} to={path('/php/ai/' + key)}>{productNames[key]} <span aria-hidden="true">↗</span></Link>)}</div>}
                </section>
              ))}
              <section className={styles.section} id={page.startId}><h2>{local(page.startTitle)}</h2>{actions}</section>
            </div>
          </div>
        </div>
      </main>
    </Layout>
  );
}
