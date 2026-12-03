import React from 'react';
import Link from '@docusaurus/Link';
import {useFrameworkDocLink} from '@site/src/utils/framework-docs';
import {ProductFigure, ProductGlobe, type Product} from './HomeFigures';

const products: {id: Product; title: string; ko: string; ja: string}[] = [
  {id: 'cloud', title: 'Laravel Cloud', ko: '애플리케이션을 배포하고 운영하며 확장하는 플랫폼입니다.', ja: 'アプリケーションのデプロイ、運用、スケーリングを支えるプラットフォーム。'},
  {id: 'php', title: 'Laravel PHP', ko: '2011년부터 실제 서비스에서 검증된 PHP 프레임워크입니다.', ja: '2011年から本番環境で使われてきた、実績あるPHPフレームワーク。'},
  {id: 'rust', title: 'Laravel Rust', ko: 'Laravel의 개발 방식을 담은 풀스택 Rust 프레임워크입니다.', ja: 'Laravelの規約を取り入れた、フルスタックのRustフレームワーク。'},
  {id: 'go', title: 'Laravel Go', ko: 'Laravel의 간결함을 담은 풀스택 Go 프레임워크입니다.', ja: 'Laravelの簡潔な書き心地を備えた、フルスタックのGoフレームワーク。'},
];

export default function HeroSection({ja}: {ja: boolean}) {
  const docLink = useFrameworkDocLink();
  const deploy = ja ? 'Cloudにデプロイ' : 'Cloud에 배포하기';
  return (
    <>
      <section className="lh-intro" id="about" aria-labelledby="home-title">
        <div className="lh-intro-inner">
          <h1 id="home-title">
            {ja ? <>Laravelで、大きく育つ<br />アプリケーションをつくる。</> :
              <>Laravel로 애플리케이션을 만들고 <br />더 큰 규모로 확장하세요.</>}
          </h1>
          <div className="lh-intro-copy">
            <p>{ja ? <>Laravelが運営する<a href="https://laravel.com/cloud">Laravel Cloud</a>は、Laravel、Rails、Python、Node、Go、Rustのアプリケーションをデプロイし、規模に合わせて拡張できるフルマネージドのプラットフォームです。</> : <>Laravel이 운영하는 <a href="https://laravel.com/cloud">Laravel Cloud</a>는 Laravel, Rails, Python, Node, Go, Rust 애플리케이션의 배포와 확장을 관리하는 플랫폼입니다.</>}</p>
            <p>{ja ? '重要なサービスを支えるオープンソースのフレームワークも開発しています。' : '핵심 서비스를 뒷받침하는 오픈소스 프레임워크도 개발합니다. '}
              <Link to="/rust">Laravel Rust</Link>{ja ? '、' : ', '}<Link to="/go">Laravel Go</Link>{ja ? '、' : ', '}<Link to="/php">Laravel PHP</Link>{ja ? '、' : ', '}<Link to="/inertia">Inertia</Link>{ja ? 'です。' : '입니다.'}
            </p>
            <p>{ja ? '開発したいものに時間を使えるように。それが、私たちが製品をつくる理由です。' : '여러분이 만들고 싶은 것에 더 많은 시간을 쓰도록 돕습니다.'}</p>
            <a className="lh-button" href="https://laravel.com/cloud">{deploy}<span className="lh-chevron" aria-hidden="true" /></a>
          </div>
        </div>
      </section>
      <section className="lh-products" aria-label={ja ? '製品' : '제품'}>
        {products.map(({id, title, ko, ja: jp}) => {
          const productUrl = id === 'cloud' ? 'https://laravel.com/cloud' : `/${id}`;
          return (
            <div key={id} className="lh-product">
              <Link to={productUrl} className="lh-product-body">
                <ProductFigure product={id} />
                <div><h2>{title} <ProductGlobe /></h2><p>{ja ? jp : ko}</p></div>
              </Link>
              <a className="lh-product-link lh-arrow" href={id === 'cloud' ? 'https://cloud.laravel.com' : docLink(id)}>{id === 'cloud' ? deploy : ja ? 'ドキュメントを読む' : '문서 읽기'}</a>
            </div>
          );
        })}
      </section>
    </>
  );
}
