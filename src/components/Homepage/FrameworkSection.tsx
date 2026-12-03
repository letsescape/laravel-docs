import React from 'react';
import Link from '@docusaurus/Link';
import {ArticleFigure} from './HomeFigures';

type FrameworkSectionProps = {
  ja: boolean;
  content: {
    announcement: {
      title: string;
      description: string;
      links: {label: string; path: string}[];
      features: {title: string; description: string}[];
    };
    articles: {
      title: string;
      url: string;
      author: string;
      publishedAt: string;
      highlight?: {label: string; value: string};
    }[];
  };
};

export default function FrameworkSection({ja, content}: FrameworkSectionProps) {
  const {announcement, articles} = content;
  const latestArticles = [...articles].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 3);
  return (
    <>
      <section id="announcements" className="lh-section lh-announcements" aria-labelledby="announce-title">
        <h2 id="announce-title"><strong>{announcement.title}</strong> {announcement.description}</h2>
        <div className="lh-explore">{announcement.links.map(link => (
          <Link className="lh-arrow" key={link.path} to={link.path}>{link.label}</Link>
        ))}</div>
        <ul className="lh-benefits">{announcement.features.map(({title, description}) => (
          <li key={title}><h3>{title}</h3><p>{description}</p></li>
        ))}</ul>
      </section>
      <section id="writing" className="lh-section" aria-labelledby="writing-title">
        <h2 id="writing-title"><strong>{ja ? 'Laravel ブログの最新記事' : 'Laravel 블로그 최신 글'}</strong></h2>
        <ul className="lh-articles">{latestArticles.map((article, i) => (
          <li key={article.url}>
            <a href={article.url}>
              <ArticleFigure index={i} highlight={article.highlight} />
              <h3>{article.title}<i className="lh-mobile-arrow" aria-hidden="true">›</i></h3>
              <p><time dateTime={article.publishedAt}>{article.publishedAt.slice(0, 10)}</time> · {article.author}</p>
            </a>
          </li>
        ))}</ul>
      </section>
    </>
  );
}
