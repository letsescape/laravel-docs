import React, {useEffect, useRef, useState} from 'react';
import Layout from '@theme/Layout';
import SocialCard from '@site/src/components/SocialCard';
import {landingDescriptions} from '@site/src/utils/product-metadata';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useFrameworkDocLink, type Framework} from '@site/src/utils/framework-docs';
import {useCopyCommand} from '@site/src/utils/use-copy-command';
import Artwork from './Artwork';
import AnimatedExamples from './AnimatedExamples';
import SectionDemo from './SectionDemo';
import {php} from './php';
import {go, rust, capabilities} from './rust-and-go';
import {inertia} from './inertia';
import {questions} from './questions';
import type {LocalText, ProductId, Resource, Section} from './types';
import './styles.css';

const products = {php, rust, go, inertia};
const koreanTopics = {
  php: '라우팅과 Eloquent ORM으로 웹 앱 개발하기',
  rust: '비동기 웹 애플리케이션 개발하기',
  go: '고루틴으로 웹 요청 처리하기',
  inertia: 'Laravel과 React·Vue·Svelte로 싱글 페이지 앱 만들기',
};
type Language = 0 | 1;

function CopyCommand({command, lang}: {command: string; lang: Language}) {
  const {status, copy} = useCopyCommand(command);
  return <div className="fw-copy-wrap" style={{'--fw-command-length': command.length} as React.CSSProperties}>
    <span className="fw-command-prompt" aria-hidden="true">$</span>
    <code className="fw-command-text">{command}</code>
    <button type="button" className="fw-copy" onClick={copy}
      aria-label={(lang ? 'コマンドをコピー ' : '명령 복사 ') + command}>
      <span aria-hidden="true">{status === 'done' ? '✓' : '⧉'}</span>
    </button>
    <small role="status">{status === 'done' && (lang ? 'コピーしました' : '복사했습니다')}{status === 'failed' && (lang ? 'コマンドを選択してコピーしてください' : '명령을 선택해 복사하세요')}</small>
  </div>;
}

function Benchmarks({lang}: {lang: Language}) {
  const rows = [
    {label: ['최대 처리량', 'ピーク処理量'], a: '1,774 req/s', b: '97 req/s'},
    {label: ['응답 지연 중앙값', 'レイテンシー中央値'], a: '62 ms', b: '78 ms'},
    {label: ['메모리 사용량', 'メモリ使用量'], a: '16 MB', b: '134 MB'},
    {label: ['복귀 시간 중앙값', '復帰時間中央値'], a: '154 ms', b: '712 ms'},
  ];
  return <section className="fw-section" id="benchmarks">
    <p className="fw-label">{lang ? 'パフォーマンス' : '성능'}</p>
    <h2>{lang ? '速く、小さく。' : '더 빠르게, 더 적은 메모리로.'}</h2>
    <div className="fw-table-scroll"><table><thead><tr><th>{lang ? '測定項目' : '측정 항목'}</th><th>Laravel Rust</th><th>Laravel PHP</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.a}><th>{row.label[lang]}</th><td>{row.a}</td><td>{row.b}</td></tr>)}</tbody></table></div>
    <p>{lang ? 'Laravel Cloud の公式測定値。処理量は20分の負荷試験で失敗のない最も忙しい10秒間、メモリと遅延は毎秒50リクエスト、復帰は9リージョンで測定しています。' : 'Laravel Cloud의 공식 측정값입니다. 처리량은 20분 부하 시험 중 요청 실패가 없는 가장 바쁜 10초, 메모리와 지연은 초당 50회 요청, 복귀 시간은 9개 리전에서 측정했습니다.'} <a href="https://laravel.com/rust#benchmarks">{lang ? '測定条件' : '측정 조건'} ↗</a></p>
  </section>;
}

function ResourceLinks({items, lang, link}: {items: Resource[]; lang: Language; link: (href: string) => string}) {
  return <ul className="fw-resource-list">{items.map(item => <li key={item.href}>
    <a href={link(item.href)}>{item.title[lang]} <span aria-hidden="true">↗</span></a>
  </li>)}</ul>;
}

function FeatureSection({section, lang, native, link}: {section: Section; lang: Language; native: boolean; link: (href: string) => string}) {
  return <section className="fw-section" id={section.id}>
    <p className="fw-label">{section.label[lang]}</p>
    <h2>{section.title[lang]}</h2>
    <p className="fw-description">{section.description[lang]}</p>
    {section.examples && <AnimatedExamples examples={section.examples} lang={lang} native={native} />}
    <SectionDemo sectionId={section.id} japanese={lang === 1} />
    {section.resources && <ResourceLinks items={section.resources} lang={lang} link={link} />}
  </section>;
}

function SectionNav({links, label}: {links: Array<[string, string]>; label: string}) {
  const [active, setActive] = useState(links[0][0]);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = nav.current!;
    const sections = Array.from(element.querySelectorAll('a')).flatMap(link => {
      const section = document.getElementById(link.hash.slice(1));
      return section ? [{link, section}] : [];
    });
    let frame = 0;
    function update() {
      frame = 0;
      let current = sections[0];
      for (const item of sections) {
        if (item.section.getBoundingClientRect().top > 100) break;
        current = item;
      }
      if (current) {
        setActive(current.section.id);
        element.style.setProperty('--fw-marker-top', current.link.offsetTop + 'px');
        element.style.setProperty('--fw-marker-height', current.link.offsetHeight + 'px');
      }
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);
  return <aside className="fw-nav-column">
    <nav className="fw-sections-nav" ref={nav} aria-label={label}>
      {links.map(([id, text]) => <a key={id} href={'#' + id} aria-current={active === id ? 'location' : undefined}>{text}</a>)}
    </nav>
  </aside>;
}

function Faq({product, lang, id}: {product: ProductId; lang: Language; id: string}) {
  const [open, setOpen] = useState<number | null>(null);
  return <section id={id} className="fw-section fw-faq">
    <h2>{products[product].name} FAQ</h2>
    {questions[product].map((item, i) => {
      const answerId = id + '-answer-' + i;
      return <div className="fw-question" key={item.q[0]}>
        <button type="button" aria-expanded={open === i} aria-controls={answerId} onClick={() => setOpen(open === i ? null : i)}>
          {item.q[lang]}
        </button>
        <div id={answerId} className="fw-answer" role="region" aria-hidden={open !== i} inert={open !== i}>
          <div><p>{item.a[lang]}</p></div>
        </div>
      </div>;
    })}
  </section>;
}

export default function FrameworkLanding({product}: {product: ProductId}) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const docLink = useFrameworkDocLink();
  const lang: Language = currentLocale === 'ja' ? 1 : 0;
  const text = (ko: string, ja: string) => lang ? ja : ko;
  const page = products[product];
  const [lead, ...body] = page.description[lang].split('\n');
  const cloudText = text('에 배포하세요.', ' にデプロイできます。');
  const description = landingDescriptions[product][lang];
  const native = product === 'go' || product === 'rust';
  const isInertia = product === 'inertia';
  const docUrl = isInertia ? 'https://laravel.com/inertia/docs' : docLink(product, 'installation');
  const link = (href: string) => {
    const match = /^\/(php|go|rust)\/docs\/([^#]+)(#.*)?$/.exec(href);
    if (match) return docLink(match[1] as Framework, match[2]) + (match[3] ?? '');
    return href.startsWith('/') && lang ? '/ja' + href : href;
  };
  const firstId = isInertia ? 'monolith' : 'framework';
  const faqId = native ? 'faq' : product + '-faq';
  const startId = native ? 'start' : product + '-start';
  const firstLabel: LocalText = isInertia ? ['모던 모놀리스', 'モダンモノリス'] : ['프레임워크', 'フレームワーク'];
  const nav: Array<[string, string]> = [[firstId, firstLabel[lang]], ...page.sections.map((s): [string, string] => [s.id, s.label[lang]])];
  if (product === 'rust') nav.push(['benchmarks', text('성능', 'パフォーマンス')]);
  nav.push([faqId, 'FAQ']);
  if (!native) nav.push([startId, text('시작하기', 'はじめる')]);
  const command = 'laravel new example-app' + (native ? ' --' + product : '');
  const action = text(isInertia ? '문서 읽기' : '시작하기', isInertia ? 'ドキュメントを読む' : 'はじめる');
  const title = text(`${page.name} — ${koreanTopics[product]}`, page.name);
  return <Layout title={title} description={description}>
    <SocialCard title={title} description={description} product={product} alt={page.name} localizeProducts />
    <main className={'fw-page fw-' + product}>
      <div className="fw-frame">
        <section className="fw-hero">
          <div className="fw-hero-inner">
            <div>
              <h1>{product === 'go' ? <>Laravel, let's <span className="fw-censor"><span className="sr-only">f******</span><span aria-hidden="true">######</span></span> Go.</> : page.title[lang]}</h1>
              <p>
                <strong>{lead}</strong>
                {body.map(line => <React.Fragment key={line}>{' '}<br />{line}</React.Fragment>)}
                {!isInertia && <> <a href="https://laravel.com/cloud">Laravel Cloud</a>{cloudText}</>}
              </p>
            </div>
            <div className="fw-hero-controls">
              <div className="fw-actions">
                <a className="fw-button fw-primary" href={docUrl}>{action} <span aria-hidden="true">›</span></a>
                {product === 'php' && <a className="fw-button" href={link('/starter-kits/')}>{text('스타터 키트 보기', 'スターターキットを見る')}</a>}
                {isInertia && <a className="fw-button" href="https://github.com/inertiajs/inertia">GitHub ↗</a>}
              </div>
              {!isInertia && <CopyCommand command={command} lang={lang} />}
            </div>
          </div>
        </section>
        <Artwork product={product} />
        <div className="fw-body">
          <SectionNav key={product} label={text('페이지 섹션', 'ページ内のセクション')} links={nav} />
          <div className="fw-sections">
            <section id={firstId} className="fw-section fw-introduction">
              <p className="fw-label">{firstLabel[lang]}</p>
              <h2>{page.introduction[lang]} <span>{page.summary[lang]}</span></h2>
              {native && <ResourceLinks items={capabilities(product)} link={link} lang={lang} />}
            </section>
            {page.sections.map(s => <FeatureSection key={s.id} section={s} lang={lang} native={native} link={link} />)}
            {product === 'rust' && <Benchmarks lang={lang} />}
            <Faq key={product} product={product} id={faqId} lang={lang} />
            <section id={startId} className="fw-section fw-final">
              <h2>{page.name}{text('로 첫 프로젝트를 시작하세요.', ' で最初のプロジェクトを作成。')}</h2>
              <div className="fw-actions"><a className="fw-button fw-primary" href={docUrl}>{action} <span aria-hidden="true">›</span></a>
                {(isInertia || product === 'php') && <a className="fw-button" href={link('/starter-kits/')}>{text('스타터 키트 보기', 'スターターキットを見る')}</a>}
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  </Layout>;
}
