import React from 'react';

type EventsSectionProps = {
  ja: boolean;
  content: {
    events: {title: string; date: string; location: string; format: string; url: string}[];
    jobs: {title: string; team: string; region?: string | null; url: string}[];
  };
};

export default function EventsSection({ja, content}: EventsSectionProps) {
  const events = [...content.events].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <>
      <section id="events" className="lh-section" aria-labelledby="events-title">
        <div className="lh-list-header"><h2 id="events-title"><strong>{ja ? 'コミュニティに会いに行こう。' : '커뮤니티를 만나보세요.'}</strong> {ja ? '世界各地で開催しています。' : '전 세계 곳곳에서 열립니다.'}</h2><a className="lh-arrow" href="https://laravel.com/community">{ja ? 'すべてのイベント' : '모든 행사'}</a></div>
        <ul className="lh-directory lh-events">{events.map(({date, title, location, format, url}) => (
          <li key={url}><a href={url}><time dateTime={date}>{date.replaceAll('-', '.')}</time><span className="lh-row-details"><b>{title}</b><span className="lh-badge">{format}</span><span>{location}</span></span><span className="lh-directory-action"><span>{ja ? '参加登録' : '참가 신청'}</span><i aria-hidden="true">›</i></span></a></li>
        ))}</ul>
      </section>
      <section id="careers" className="lh-section" aria-labelledby="team-title">
        <div className="lh-list-header"><h2 id="team-title"><strong>{ja ? 'チームに参加しませんか。' : 'Laravel 팀에 합류하세요.'}</strong> {ja ? '好きな場所から、何百万もの人に製品を届けよう。' : '어디서든 일하며 수백만 명이 쓸 제품을 만드세요.'}</h2><a className="lh-arrow" href="https://laravel.com/team#positions">{ja ? 'すべての募集職種' : '모든 채용 공고'}</a></div>
        <ul className="lh-directory lh-jobs">{content.jobs.map(({title, team, region, url}) => (
          <li key={url}><a href={url}><span className="lh-row-details"><b>{title}</b><span>{team}</span>{region && <span className="lh-job-region">{region}</span>}</span><span className="lh-directory-action"><span>{ja ? '応募' : '지원'}</span><i aria-hidden="true">›</i></span></a></li>
        ))}</ul>
      </section>
    </>
  );
}
