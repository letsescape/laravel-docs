import React, {useState} from 'react';
import Layout from '@theme/Layout';
import SocialCard from '@site/src/components/SocialCard';
import {landingDescriptions} from '@site/src/utils/product-metadata';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useIsBrowser from '@docusaurus/useIsBrowser';
import {useFrameworkDocLink} from '@site/src/utils/framework-docs';
import {useCopyCommand} from '@site/src/utils/use-copy-command';
import '@site/src/components/FrameworkLanding/styles.css';
import './starter-kits.css';

const kits = [
  {id: 'react', name: 'React', stack: 'React 19, TypeScript, Inertia 3, shadcn/ui'},
  {id: 'vue', name: 'Vue', stack: 'Vue 3, TypeScript, Inertia 3, shadcn-vue'},
  {id: 'livewire', name: 'Livewire', stack: 'Livewire 4, Flux UI'},
  {id: 'svelte', name: 'Svelte', stack: 'Svelte 5, TypeScript, Inertia 3, shadcn-svelte'},
];
const video = 'https://www.youtube.com/watch?v=y2FfKwcK_iU';
const command = 'laravel new example-app';

export default function StarterKitsPage() {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const ja = currentLocale === 'ja';
  const text = (ko: string, japanese: string) => ja ? japanese : ko;
  const local = (route: string) => (ja ? '/ja' : '') + route;
  const docs = useFrameworkDocLink()('php', 'starter-kits');
  const {status, copy} = useCopyCommand(command);
  const isBrowser = useIsBrowser();
  const [layout, setLayout] = useState('simple');
  const auth = ['simple', 'card', 'split'].includes(layout);
  const layoutFile = auth ? 'auth-layout.tsx' : 'app-layout.tsx';
  const layoutImage = layout === 'sidebar' ? 'dashboard' : layout;
  const title = text('다음 애플리케이션을 가장 빠르게 시작하는 방법.', '次のアプリケーションを最速で始める。');
  const description = text('인증, 회원가입, 설정과 모범 사례를 갖춘 스타터 키트로 초기 설정을 줄이고, 필요한 기능 개발에 집중하세요.', '認証、ユーザー登録、設定、ベストプラクティスを備えたスターターキットで、初期設定を省き、必要な機能の開発に集中できます。');
  const sections = [
    ['starter-kits-auth', text('인증', '認証')],
    ['starter-kits-app', text('애플리케이션', 'アプリケーション')],
    ['starter-kits-included', text('기본 구성', '標準機能')],
    ['starter-kits-layouts', text('레이아웃', 'レイアウト')],
    ['starter-kits-customize', text('커스터마이징', 'カスタマイズ')],
    ['starter-kits-start', text('시작하기', 'はじめる')],
  ];
  const features = [
    [text('레이아웃 선택', 'レイアウトを選択'), text('인증 화면과 앱 화면의 레이아웃을 용도에 맞게 선택하세요.', '認証画面とアプリ画面のレイアウトを用途に合わせて選べます。')],
    [text('자유로운 커스터마이징', '自由にカスタマイズ'), text('모든 코드가 앱에 포함되어 있어 직접 수정할 수 있습니다.', 'すべてのコードがアプリ内にあるため、自由に変更できます。')],
    ['Inertia / Livewire', <>{text('React·Svelte·Vue와 ', 'React、Svelte、Vue と ')}<a href={local('/inertia/')}>Inertia</a>{text('를 사용하거나 Livewire로 개발하세요.', 'を組み合わせるか、Livewire で開発できます。')}</>],
    ['Tailwind CSS v4', text('Tailwind CSS v4의 클래스와 표준을 사용합니다.', 'Tailwind CSS v4 のクラスと標準に対応しています。')],
    ['TypeScript', text('React·Svelte·Vue 키트는 TypeScript를 기본 지원합니다.', 'React、Svelte、Vue キットは TypeScript に標準対応しています。')],
    ['shadcn/ui & Flux UI', text('개발자에게 익숙한 컴포넌트 라이브러리로 화면을 구성합니다.', '開発者に親しまれているコンポーネントライブラリで画面を構築できます。')],
    [text('기본 CI 워크플로', '標準の CI ワークフロー'), text('GitHub Actions로 테스트와 코드 린트를 자동 실행합니다.', 'GitHub Actions でテストとコードの lint を自動実行します。')],
    [text('라이트·다크 모드', 'ライト・ダークモード'), text('라이트, 다크, 시스템 테마를 기본 지원합니다.', 'ライト、ダーク、システム設定のテーマに標準対応しています。')],
  ];
  const actions = <div className="fw-actions">
    <a className="fw-button fw-primary" href={docs}>{text('시작하기', 'はじめる')} <span aria-hidden="true">›</span></a>
    <a className="fw-button" href={video}>{text('영상 보기', '動画を見る')}</a>
  </div>;
  const image = (file: string, alt: string) => <img src={'/images/starter-kits/' + file + '.png'} alt={alt} loading="lazy" />;
  const pageTitle = text('Laravel 스타터 키트 — React·Vue·Livewire·Svelte', 'Laravel スターターキット — React・Vue・Livewire・Svelte');
  const summary = text(...landingDescriptions['starter-kits']);
  return <Layout title={pageTitle} description={summary}>
    <SocialCard title={pageTitle} description={summary} product="starter-kits" alt={text('Laravel 스타터 키트', 'Laravel スターターキット')} localizeProducts />
    <main className="fw-page sk-page">
      <div className="fw-frame">
        <section className="fw-hero">
          <div className="fw-hero-inner">
            <div><h1>{title}</h1><p>{description}</p></div>
            <div className="fw-hero-controls">
              {actions}
              <div className="fw-copy-wrap" style={{'--fw-command-length': command.length} as React.CSSProperties}>
                <span className="fw-command-prompt" aria-hidden="true">$</span><code className="fw-command-text">{command}</code>
                <button type="button" className="fw-copy" disabled={!isBrowser} onClick={copy} aria-label={text('명령 복사 ', 'コマンドをコピー ') + command}>{status === 'done' ? '✓' : '⧉'}</button>
                <small role="status">{status === 'done' && text('복사했습니다', 'コピーしました')}{status === 'failed' && text('명령을 선택해 복사하세요', 'コマンドを選択してコピーしてください')}</small>
              </div>
            </div>
          </div>
        </section>
        <div className="sk-hero-art" aria-hidden="true">
          {[3, 2, 1].map(number => <img key={number} src={`/images/starter-kits/dashboard-${number}.png`} alt="" />)}
        </div>
        <ul className="sk-kits">
          {kits.map(kit => <li key={kit.id}>
            <img className="sk-logo" src={`/images/starter-kits/${kit.id}.svg`} alt="" width="32" height="32" />
            <h2>{kit.name} {text('스타터 키트', 'スターターキット')}</h2><p>{kit.stack}</p>
            <div className="sk-links"><a href={docs}>{text('시작하기', 'はじめる')} ›</a><a href={`https://laravel.com/starter-kits/${kit.id}`}>{text('미리보기', 'プレビュー')} ↗</a></div>
          </li>)}
        </ul>
        <div className="fw-body">
          <aside className="fw-nav-column"><nav className="sk-section-nav" aria-label={text('페이지 섹션', 'ページ内のセクション')}>
            {sections.map(([id, label]) => <a key={id} href={'#' + id}>{label}</a>)}
          </nav></aside>
          <div className="fw-sections">
            <section className="fw-section" id="starter-kits-auth">
              <h2>{text('인증 기능을 갖춘 앱으로 시작하세요.', '認証機能を備えたアプリでスタート。')}</h2>
              <p className="fw-description">{text('애플리케이션에 맞는 인증 방식을 선택하세요.', 'アプリケーションに合った認証方式を選べます。')}</p>
              <div className="sk-pair">
                <article><h3>{text('Laravel 기본 인증', 'Laravel 標準の認証')}</h3><p>{text('로그인, 회원가입, 비밀번호 재설정, 이메일 인증에 필요한 기능을 제공합니다.', 'ログイン、ユーザー登録、パスワードのリセット、メール認証に必要な機能を備えています。')}</p>{image('features-auth', text('회원가입과 비밀번호 확인·재설정 화면', 'ユーザー登録、パスワード確認・リセット画面'))}</article>
                <article><h3>WorkOS AuthKit</h3><p>{text('GitHub·Google·Microsoft·Apple ID 로그인, 패스키, 이메일 인증 코드, 요청 제한, 지역 기반 보호, SSO를 지원합니다.', 'GitHub、Google、Microsoft、Apple ID でのログイン、パスキー、メール認証コード、レート制限、地域ベースの保護、SSO に対応しています。')}</p>{image('features-workos', text('WorkOS AuthKit 로그인 화면', 'WorkOS AuthKit のログイン画面'))}</article>
              </div>
            </section>
            <section className="fw-section" id="starter-kits-app">
              <h2>{text('대시보드와 설정 화면부터.', 'ダッシュボードと設定画面から。')}</h2>
              <p className="fw-description">{text('개발을 시작할 대시보드와 사용자에게 필요한 계정 설정을 제공합니다.', '開発の土台となるダッシュボードと、ユーザーに必要なアカウント設定を備えています。')}</p>
              <div className="sk-pair">
                <article><h3>{text('사용자 대시보드', 'ユーザーダッシュボード')}</h3><p>{text('새 아이디어를 구현할 기본 화면입니다.', '新しいアイデアを形にするための基本画面です。')}</p>{image('features-dashboard', text('스타터 키트 대시보드', 'スターターキットのダッシュボード'))}</article>
                <article><h3>{text('사용자 설정', 'ユーザー設定')}</h3><p>{text('프로필, 비밀번호, 화면 테마를 관리할 수 있습니다.', 'プロフィール、パスワード、画面テーマを管理できます。')}</p>{image('features-settings', text('프로필 설정 화면', 'プロフィール設定画面'))}</article>
              </div>
            </section>
            <section className="fw-section" id="starter-kits-included">
              <h2>{text('기본 도구도 준비되어 있습니다.', '基本のツールも設定済み。')}</h2>
              <p className="fw-description">{text('개발에 필요한 도구와 기본 설정을 모든 키트에 포함했습니다.', '開発に必要なツールと標準設定が、すべてのキットに含まれています。')}</p>
              <div className="sk-features">{features.map(([name, body], index) => <article key={index}><h3>{name}</h3><p>{body}</p></article>)}</div>
            </section>
            <section className="fw-section" id="starter-kits-layouts">
              <h2>{text('반응형 레이아웃을 선택하세요.', 'レスポンシブなレイアウトを選択。')}</h2>
              <p className="fw-description">{text('인증 화면은 simple·card·split, 앱 화면은 sidebar·header 레이아웃으로 구성할 수 있습니다.', '認証画面は simple・card・split、アプリ画面は sidebar・header のレイアウトに変更できます。')}</p>
              <div className="sk-layout-options" role="group" aria-label={text('레이아웃 선택', 'レイアウトを選択')}>
                {['simple', 'card', 'split', 'sidebar', 'header'].map(option => <button type="button" key={option} disabled={!isBrowser} aria-pressed={layout === option} onClick={() => setLayout(option)}>{option}</button>)}
              </div>
              <div className="sk-layout-preview" aria-live="polite">
                <div><p>{layoutFile}</p><pre tabIndex={0} role="group" aria-label={layoutFile}><code>{`import ${auth ? 'Auth' : 'App'}LayoutTemplate from\n  '@/layouts/${auth ? 'auth/auth' : 'app/app'}-${layout}-layout';\n\nexport default...`}</code></pre></div>
                {image('configure/' + layoutImage, text(layout + ' 레이아웃 미리보기', layout + ' レイアウトのプレビュー'))}
              </div>
            </section>
            <section className="fw-section" id="starter-kits-customize">
              <h2>{text('로고부터 로직까지 자유롭게.', 'ロゴからロジックまで自由に。')}</h2>
              <p className="fw-description">{text('모든 코드가 애플리케이션 안에 있습니다. 필요한 부분을 직접 수정해 앱에 맞게 구성하세요.', 'すべてのコードがアプリケーション内にあります。必要な部分を直接変更して、アプリに合わせてカスタマイズできます。')}</p>
              <div className="sk-pair sk-customize">{image('customize-files', text('애플리케이션 파일 구조', 'アプリケーションのファイル構成'))}{image('customize-form', text('커스터마이징 가능한 입력 폼', 'カスタマイズ可能な入力フォーム'))}</div>
              <blockquote><p>{text('“Livewire, Vue, React 중 무엇을 선호하든 Laravel 스타터 키트에는 앱 개발을 시작하는 데 필요한 모든 것이 있습니다.”', '「Livewire、Vue、React のどれを選んでも、Laravel スターターキットにはアプリ開発を始めるために必要なものが揃っています。」')}</p><footer>Aaron Francis · Try Hard Studios</footer></blockquote>
            </section>
            <section className="fw-section fw-final" id="starter-kits-start">
              <h2>{text('이제 만들어 볼까요?', 'さあ、作り始めましょう。')}</h2>
              <p className="fw-description">{text('AI 에이전트를 만든다면 ', 'AI エージェントを作るなら、')}<a href={local('/php/ai/agent-kit/')}>Laravel Agent Kit</a>{text('도 살펴보세요. Slack·Telegram·GitHub용 AI 에이전트를 위한 가벼운 Laravel 스타터 키트입니다.', 'もご覧ください。Slack、Telegram、GitHub 向けの AI エージェントを作るための軽量な Laravel スターターキットです。')}</p>
              {actions}
            </section>
          </div>
        </div>
      </div>
    </main>
  </Layout>;
}
