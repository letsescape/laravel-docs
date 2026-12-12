import React from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useIsBrowser from '@docusaurus/useIsBrowser';

type EventsSectionProps = {
  ja: boolean;
  content: {
    events: {title: string; date: string; endDate: string; location: string; format: string; url: string}[];
  };
};

export default function EventsSection({ja, content}: EventsSectionProps) {
  const {siteConfig} = useDocusaurusContext();
  const today = useIsBrowser() ? new Date().toISOString().slice(0, 10) : String(siteConfig.customFields!.buildDate);
  const events = content.events.filter(event => event.endDate >= today).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <section id="events" className="lh-section" aria-labelledby="events-title">
      <div className="lh-list-header"><h2 id="events-title"><strong>{ja ? 'コミュニティに会いに行こう。' : '커뮤니티를 만나보세요.'}</strong> {ja ? '世界各地で開催しています。' : '전 세계 곳곳에서 열립니다.'}</h2><a className="lh-arrow" href="https://laravel.com/community">{ja ? 'すべてのイベント' : '모든 행사'}</a></div>
      <ul className="lh-directory lh-events">{events.map(({date, title, location, format, url}) => (
        <li key={url}><a href={url}><time dateTime={date}>{date.replaceAll('-', '.')}</time><span className="lh-row-details"><b>{title}</b><span className="lh-badge">{format}</span><span>{location}</span></span><span className="lh-directory-action"><span>{ja ? '参加登録' : '참가 신청'}</span><i aria-hidden="true">›</i></span></a></li>
      ))}</ul>
    </section>
  );
}
