import React, {useEffect, useRef, useState, type ReactNode} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {translate} from '@docusaurus/Translate';
import Layout from '@theme/Layout';
import Head from '@docusaurus/Head';
import SocialCard from '@site/src/components/SocialCard';
import koreanHomepage from '@site/src/i18n/ko/homepage.json';
import japaneseHomepage from '@site/src/i18n/ja/homepage.json';
import koreanArticles from '@site/src/generated/ko/articles.json';
import japaneseArticles from '@site/src/generated/ja/articles.json';
import koreanEvents from '@site/src/generated/ko/events.json';
import japaneseEvents from '@site/src/generated/ja/events.json';
import koreanJobs from '@site/src/generated/ko/jobs.json';
import japaneseJobs from '@site/src/generated/ja/jobs.json';

import HeroSection from '@site/src/components/Homepage/HeroSection';
import FrameworkSection from '@site/src/components/Homepage/FrameworkSection';
import CloudSection from '@site/src/components/Homepage/CloudSection';
import EventsSection from '@site/src/components/Homepage/EventsSection';

import '@site/src/components/Homepage/homepage.css';
import '@site/src/components/Homepage/home-sections.css';

const sections = [
  {id: 'cloud', ko: 'Cloud', ja: 'Cloud'},
  {id: 'announcements', ko: '새 소식', ja: 'お知らせ'},
  {id: 'writing', ko: '블로그', ja: 'ブログ'},
  {id: 'events', ko: '행사', ja: 'イベント'},
  {id: 'careers', ko: '팀', ja: 'チーム'},
];

export default function Home(): ReactNode {
  const {i18n} = useDocusaurusContext();
  const {currentLocale} = i18n;
  const ja = currentLocale === 'ja';
  const content = {
    ...(ja ? japaneseHomepage : koreanHomepage),
    articles: ja ? japaneseArticles : koreanArticles,
    events: ja ? japaneseEvents : koreanEvents,
    jobs: ja ? japaneseJobs : koreanJobs,
  };
  const [activeSection, setActiveSection] = useState('cloud');
  const sectionLinks = useRef<HTMLUListElement>(null);

  const title = translate({
    id: 'homepage.title',
    message: '라라벨 한국어 문서',
    description: 'The title for the homepage',
  });
  const description = translate({
    id: 'homepage.description',
    message: '라라벨 한국어 문서. PHP·Rust·Go 프레임워크의 설치, 라우팅, 데이터베이스 사용법. Inertia와 AI 개발 도구.',
    description: 'The description for the homepage',
  });
  const imageAlt = translate({
    id: 'homepage.imageAlt',
    message: 'Laravel 한국어 문서',
    description: 'The image alt text for the homepage',
  });

  useEffect(() => {
    document.body.classList.add('homepage-layout');
    const targets = sections.map(({id}) => document.getElementById(id)).filter(section => section !== null);
    let frame = 0;
    const updateSection = () => {
      frame = 0;
      if (!targets.length) return;
      const top = parseFloat(window.getComputedStyle(targets[0]).scrollMarginTop) + 2;
      const active = targets.filter(section => section.getBoundingClientRect().top <= top).pop();
      setActiveSection(active?.id ?? 'cloud');
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(updateSection); };
    updateSection();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
      document.body.classList.remove('homepage-layout');
    };
  }, []);

  useEffect(() => {
    const list = sectionLinks.current;
    const link = list?.querySelector<HTMLAnchorElement>('a[aria-current]');
    if (!list || !link) return;
    const positionMarker = () => {
      list.style.setProperty('--active-top', `${link.offsetTop}px`);
      list.style.setProperty('--active-height', `${link.offsetHeight}px`);
    };
    positionMarker();
    const observer = new ResizeObserver(positionMarker);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeSection]);

  return (
    <Layout description={description}>
      <Head>
        <title>{title}</title>
      </Head>
      <SocialCard title={title} description={description} product="home" alt={imageAlt} />
      <main className="homepage lh-home">
        <HeroSection ja={ja} />
        <div className="lh-content">
          <nav className="lh-section-nav" aria-label={ja ? 'このページの目次' : '이 페이지의 목차'}>
            <ul ref={sectionLinks}>{sections.map(section => <li key={section.id}><a href={`#${section.id}`} aria-current={activeSection === section.id ? 'location' : undefined}>{ja ? section.ja : section.ko}</a></li>)}</ul>
          </nav>
          <div className="lh-sections">
            <CloudSection ja={ja} />
            <FrameworkSection ja={ja} content={content} />
            <EventsSection ja={ja} content={content} />
          </div>
        </div>
      </main>
    </Layout>
  );
}
