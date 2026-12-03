import React, {useState} from 'react';
import {CloudFigure} from './HomeFigures';

const features = [
  {slug: 'preview-environments', ko: ['푸시로 배포', 'Git에서 바로 배포하고 미리보기 환경을 만듭니다.'], ja: ['プッシュでデプロイ', 'Gitから直接デプロイし、プレビュー環境を作成。']},
  {slug: 'autoscaling', ko: ['자동 확장', '트래픽에 맞춰 컴퓨팅 자원을 조정합니다.'], ja: ['自動スケーリング', 'トラフィックに応じてリソースを調整。']},
  {slug: 'scale-to-zero', ko: ['유휴 시 중지', '요청이 없으면 절전 상태로 전환합니다.'], ja: ['スケールゼロ', 'アクセスのない間は休止状態に。']},
  {slug: 'managed-databases-and-cache', ko: ['데이터베이스', 'Postgres와 MySQL을 관리합니다.'], ja: ['データベース', 'マネージドのPostgresとMySQL。']},
  {slug: 'managed-queues', ko: ['큐와 워커', '백그라운드 작업과 스케줄러를 실행합니다.'], ja: ['キューとワーカー', 'バックグラウンドジョブとスケジューラーを実行。']},
  {slug: 'monitoring', ko: ['모니터링', '로그와 지표를 한곳에서 확인합니다.'], ja: ['オブザーバビリティ', 'ログとメトリクスをひとつの画面で確認。']},
];

export default function CloudSection({ja}: {ja: boolean}) {
  const [active, setActive] = useState(0);
  return (
    <section id="cloud" className="lh-section" aria-labelledby="cloud-title">
      <h2 id="cloud-title"><strong>Laravel Cloud. {ja ? '無料で始めて、サービスの成長に合わせて拡張。' : '무료로 시작하고 서비스 규모에 맞춰 확장하세요.'}</strong> {ja ? 'コードをプッシュすれば、あとはCloudに任せられます。' : '코드를 푸시하면 나머지는 Cloud가 맡습니다.'}</h2>
      <div className="lh-cloud-features">
        <div className="lh-cloud-preview"><small>◩ FIG.{String(active + 1).padStart(2, '0')}</small><div className="lh-chart-grain"><CloudFigure index={active} /></div></div>
        <ul>{features.map((feature, i) => {
          const [title, description] = ja ? feature.ja : feature.ko;
          return (
            <li key={feature.slug}>
              <a href={`https://laravel.com/cloud/${feature.slug}`} onFocus={() => setActive(i)} onPointerEnter={() => setActive(i)}>
                <div className="lh-cloud-mobile-figure lh-chart-grain"><CloudFigure index={i} /></div>
                <small>{String(i + 1).padStart(2, '0')}</small><b>{title}<i className="lh-mobile-arrow" aria-hidden="true">›</i></b><span>{description}</span><i className="lh-row-arrow" aria-hidden="true">›</i>
              </a>
            </li>
          );
        })}</ul>
      </div>
    </section>
  );
}
