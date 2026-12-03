import type {ProductId, Question} from './types';

function faq(koQ: string, jaQ: string, koA: string, jaA: string): Question {
  return {q: [koQ, jaQ], a: [koA, jaA]};
}

const license = faq('오픈 소스인가요?', 'オープンソースですか？', '예. MIT 라이선스로 공개되어 있습니다.', 'はい。MIT ライセンスで公開されています。');
const frontends = faq('어떤 프런트엔드를 지원하나요?', 'どのフロントエンドに対応していますか？', '내장 Inertia를 통해 React, Vue, Svelte로 페이지를 만들 수 있습니다.', '組み込みの Inertia を使い、React、Vue、Svelte でページを構築できます。');
const deploy = faq('어디에 배포할 수 있나요?', 'どこにデプロイできますか？', 'Linux 서버에서 실행할 수 있습니다. Laravel Cloud를 사용하면 빌드·실행과 자동 확장을 관리형 서비스에 맡길 수 있습니다.', 'Linux サーバーで実行できます。Laravel Cloud ではビルド、実行、オートスケーリングの運用を任せられます。');

export const questions: Record<ProductId, Question[]> = {
  php: [
    faq('Laravel PHP란 무엇인가요?', 'Laravel PHP とは？', 'PHP 웹 앱용 프레임워크입니다. 라우팅, Eloquent ORM, 큐, 인증, 테스트 도구를 함께 제공합니다.', 'PHP のウェブアプリケーション用フレームワークです。ルーティング、Eloquent ORM、キュー、認証、テストツールを備えています。'),
    license,
    faq('처음 배우는 개발자도 사용할 수 있나요?', '初めてでも学べますか？', '설치 문서에서 첫 앱을 만들고 라우트와 뷰부터 시작할 수 있습니다.', 'インストールガイドに沿って最初のアプリを作成し、ルートとビューから学べます。'),
    faq('앱을 어디에 배포하나요?', 'どこにデプロイできますか？', 'PHP를 실행할 수 있는 서버에 배포할 수 있습니다. Laravel Cloud와 Forge도 선택할 수 있습니다.', 'PHP が動くサーバーへデプロイできます。Laravel Cloud や Forge も利用できます。'),
    faq('새 프로젝트는 어떻게 만드나요?', '新しいプロジェクトの作り方は？', 'PHP, Composer와 Laravel 설치 도구를 준비한 뒤 laravel new example-app을 실행하세요.', 'PHP、Composer、Laravel インストーラーを用意し、laravel new example-app を実行します。'),
    faq('어떤 PHP 버전이 필요한가요?', '必要な PHP バージョンは？', 'Laravel 13은 PHP 8.3 이상이 필요합니다. 기존 앱은 사용 중인 Laravel 버전의 요구 사항을 확인하세요.', 'Laravel 13 には PHP 8.3 以上が必要です。既存アプリでは利用中の Laravel バージョンの要件を確認してください。'),
    faq('AI 기능을 만들 수 있나요?', 'AI 機能を開発できますか？', 'Laravel AI SDK로 에이전트, 대화, 임베딩, 이미지 생성 기능을 추가할 수 있습니다.', 'Laravel AI SDK でエージェント、チャット、埋め込み、画像生成を追加できます。'),
    faq('API 서버로만 쓸 수 있나요?', 'API サーバーとして使えますか？', '예. API 리소스로 데이터 모델을 JSON으로 변환해 앱이나 별도 프런트엔드에 제공합니다.', 'はい。API リソースでモデルを JSON に変換し、アプリや別のフロントエンドから利用できます。'),
    faq('코딩 에이전트와 함께 쓸 수 있나요?', 'コーディングエージェントと一緒に使えますか？', 'Laravel Boost는 설치한 패키지에 맞는 문서와 개발 도구를 에이전트에 제공합니다.', 'Laravel Boost はインストール済みのパッケージに対応するドキュメントと開発ツールを提供します。'),
    faq('대규모 서비스에도 적합한가요?', '大規模サービスでも使えますか？', '예. PHP 애플리케이션을 수평 확장하고, 큐와 캐시로 작업 부하를 분산할 수 있습니다.', 'はい。PHP アプリケーションを水平スケーリングし、キューやキャッシュで負荷を分散できます。'),
    faq('다른 PHP 프레임워크와 어떤 점이 다른가요?', '他の PHP フレームワークとの違いは？', '라우팅부터 ORM, 인증, 큐, 결제까지 공식 도구를 공통 규칙으로 연결합니다.', 'ルーティング、ORM、認証、キュー、決済まで、公式ツールを共通の規約で連携できます。'),
  ],
  rust: [
    faq('Rust를 알아야 사용할 수 있나요?', 'Rust の知識は必要ですか？', 'Rust로 작성된 프레임워크이므로 문법과 타입을 알면 도움이 됩니다. 코딩 에이전트용 지침과 컴파일러가 구현을 검증할 때 도움을 줍니다.', 'Rust の構文や型を理解していると役立ちます。エージェント向けの指示とコンパイラーが実装の検証を支援します。'),
    frontends,
    faq('서버 템플릿을 지원하나요?', 'サーバーテンプレートに対応していますか？', 'Jinja 문법의 뷰와 템플릿에 레이아웃, 컴포넌트, 자동 HTML 이스케이프를 사용할 수 있습니다.', 'Jinja 構文のビューとテンプレートで、レイアウト、コンポーネント、HTML の自動エスケープを利用できます。'),
    faq('어떤 데이터베이스를 지원하나요?', '対応データベースは？', 'PostgreSQL, MySQL, SQLite를 공통 마이그레이션 및 모델 API로 다룹니다.', 'PostgreSQL、MySQL、SQLite を共通のマイグレーションとモデル API で操作できます。'),
    deploy, license,
  ],
  go: [
    faq('Go를 알아야 사용할 수 있나요?', 'Go の知識は必要ですか？', '기본 Go 문법과 Laravel 규칙을 익히면서 시작할 수 있습니다. 프로젝트에 코딩 에이전트용 지침도 포함됩니다.', 'Go の基本構文と Laravel の規約を学びながら始められます。プロジェクトにはエージェント向けの指示も含まれます。'),
    frontends,
    faq('서버 템플릿을 지원하나요?', 'サーバーテンプレートに対応していますか？', 'Go의 html/template을 기반으로 레이아웃, 자동 이스케이프, 부분 렌더링을 지원합니다.', 'Go の html/template を利用し、レイアウト、自動エスケープ、部分描画に対応します。'),
    faq('기존 Go 패키지를 사용할 수 있나요?', '既存の Go パッケージを使えますか？', 'net/http 기반이라 표준 핸들러와 미들웨어를 연결할 수 있습니다.', 'net/http が基盤なので、標準のハンドラーやミドルウェアを組み込めます。'),
    faq('필요한 Go 버전은 무엇인가요?', '必要な Go バージョンは？', 'Go 1.27 이상입니다.', 'Go 1.27 以上です。'),
    deploy, license,
  ],
  inertia: [
    faq('Inertia.js란 무엇인가요?', 'Inertia.js とは？', '서버 라우트와 컨트롤러로 React·Vue·Svelte 싱글 페이지 앱을 만드는 도구입니다.', 'サーバーのルートとコントローラーで React、Vue、Svelte の SPA を作るためのツールです。'),
    faq('별도 API를 만들어야 하나요?', '別途 API の構築は必要ですか？', '컨트롤러가 페이지 이름과 props를 반환하면 Inertia가 해당 컴포넌트에 전달합니다.', 'コントローラーが返すページ名と props を、Inertia がコンポーネントへ渡します。'),
    faq('어떤 프런트엔드를 지원하나요?', '対応するフロントエンドは？', 'React, Vue, Svelte용 공식 어댑터와 링크·폼 등의 컴포넌트를 제공합니다.', 'React、Vue、Svelte に公式アダプターがあり、リンクやフォームなどのコンポーネントを利用できます。'),
    faq('Laravel에서만 쓸 수 있나요?', 'Laravel 以外で使えますか？', '어댑터가 있는 다른 백엔드에서도 사용할 수 있습니다. 예를 들면 Rails, Django, Phoenix가 있습니다.', 'アダプターのあるバックエンドで利用できます。Rails、Django、Phoenix などが対応しています。'),
    faq('검색 엔진이 페이지를 읽을 수 있나요?', '検索エンジンが本文を取得できますか？', 'SSR을 활성화하면 첫 요청부터 본문이 포함된 HTML을 보냅니다.', 'SSR を有効にすると、最初のリクエストで本文を含む HTML を返します。'),
    faq('Inertia와 Livewire 중 무엇을 선택하나요?', 'Inertia と Livewire の選び方は？', 'React·Vue·Svelte로 UI를 작성한다면 Inertia가 적합합니다. Laravel PHP와 Blade 중심의 반응형 UI에는 Livewire를 선택할 수 있습니다.', 'React、Vue、Svelte で UI を書くなら Inertia、Laravel PHP と Blade を中心にリアクティブな UI を書くなら Livewire が候補です。'),
    license,
    faq('새 앱을 어떻게 시작하나요?', '新しいアプリの始め方は？', 'Laravel PHP에서는 React·Vue·Svelte 스타터 키트를 선택합니다. Laravel Rust·Go에서는 새 프로젝트의 Inertia 설정을 사용할 수 있습니다.', 'Laravel PHP では React、Vue、Svelte のスターターキットを選びます。Laravel Rust と Go は新規プロジェクトの Inertia 設定を利用できます。'),
  ],
};
