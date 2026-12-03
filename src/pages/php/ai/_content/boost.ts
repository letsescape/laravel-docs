import {faq, github, numbers, guide, type ProductPage} from '@site/src/components/AiLanding/content';

export const boost: ProductPage = {
  id: 'boost',
  topic: '코딩 에이전트에 프로젝트 문서와 도구 연결하기',
  primaryLabel: guide,
  name: 'Laravel Boost',
  title: ['코딩 에이전트에 Laravel 앱의 맥락을 제공하세요.', 'コーディングエージェントに Laravel アプリのコンテキストを。'],
  description: ['Claude Code, Cursor, Codex 같은 에이전트를 앱의 데이터베이스 스키마, 로그, 설치된 패키지 버전의 문서에 연결합니다. 프로젝트에서 실제로 사용하는 기술에 맞게 코드를 작성할 수 있습니다.', 'Claude Code、Cursor、Codex などのエージェントを、アプリのスキーマ、ログ、インストール済みパッケージのドキュメントに接続。プロジェクトの構成を踏まえてコードを書けます。'],
  doc: 'boost', secondary: {label: github, href: 'https://github.com/laravel/boost'}, command: 'composer require laravel/boost --dev',
  sections: [
    {id: 'boost-accurate', label: ['맥락과 도구', 'コンテキストとツール'], title: ['Laravel 앱을 위한 MCP 도구', 'Laravel アプリ向けの MCP ツール'], body: ['프로젝트에서 사용 중인 Laravel과 PHP 버전을 확인하고, 로그와 데이터베이스를 조사하고, 설치 버전에 맞는 문서를 검색합니다.', 'Laravel と PHP のバージョンを確認し、ログやデータベースを調べ、インストール済みバージョンに合うドキュメントを検索します。'], cards: [
      {title: 'application-info', body: ['PHP·Laravel 버전과 패키지 목록', 'PHP・Laravel のバージョンとパッケージ一覧']},
      {title: 'last-error', body: ['앱에서 마지막으로 발생한 오류', 'アプリで最後に発生したエラー']},
    ]},
    {id: 'boost-database', label: ['데이터베이스', 'データベース'], title: ['앱이 사용하는 스키마 확인', 'アプリが使うスキーマを確認'], body: ['컬럼과 인덱스, 관계를 확인한 뒤 쿼리를 작성할 수 있습니다.', 'カラム、インデックス、リレーションを確認してからクエリを書けます。'], examples: [{name: 'database-schema', code: 'users\n  id          bigint\n  name        varchar\n  email       varchar\n  created_at  timestamp'}, {name: 'database-query', code: 'select id, name\nfrom users\norder by name\nlimit 10'}]},
    {id: 'boost-docs', label: ['문서와 규칙', 'ドキュメントとルール'], title: ['설치한 패키지 버전에 맞는 답', 'インストール済みのバージョンに合った回答'], body: ['버전에 맞는 문서 검색과 Laravel 개발 지침을 함께 사용합니다. 팀 전용 지침과 에이전트 스킬도 추가할 수 있습니다.', 'バージョンに対応するドキュメント検索と Laravel の開発ガイドラインを利用できます。チーム固有のガイドラインやスキルも追加できます。']},
    {id: 'boost-tools', label: ['도구', 'ツール'], title: ['코딩 에이전트가 활용하는 도구', 'コーディングエージェントが使うツール'], cards: [
      {title: 'search-docs', body: ['설치된 패키지 문서 검색', 'インストール済みパッケージの文書検索']},
      {title: 'read-log-entries', body: ['최근 애플리케이션 로그 확인', '最近のアプリケーションログを確認']},
      {title: 'browser-logs', body: ['브라우저 콘솔의 오류 조사', 'ブラウザーコンソールのエラーを調査']},
    ]},
    {id: 'boost-stats', label: numbers, title: ['Laravel Boost 오픈 소스 현황', 'Laravel Boost の開発状況'], stats: ['v2.11.1', '150', '3,698', '9']},
    {id: 'boost-setup', label: ['설치', 'セットアップ'], title: ['두 가지 명령으로 준비하기', '2 つのコマンドで準備'], examples: [{name: 'Terminal', code: 'composer require laravel/boost --dev\nphp artisan boost:install'}]},
    {id: 'boost-faq', label: 'FAQ', title: faq, questions: [
      {q: ["Laravel Boost란 무엇인가요?", "Laravel Boost とは？"], a: ["코딩 에이전트가 해당 앱의 구조와 패키지를 이해할 수 있도록 MCP 도구, 지침, 스킬, 문서 검색을 제공합니다.", "コーディングエージェントが対象アプリの構造とパッケージを把握するための MCP ツール、ガイドライン、スキル、文書検索を提供します。"]},
      {q: ["어떤 편집기에서 사용할 수 있나요?", "どのエディターで使えますか？"], a: ["Claude Code, Cursor, Codex 등과 연동할 수 있습니다. 설치 단계에서 프로젝트에 사용할 도구를 고릅니다.", "Claude Code、Cursor、Codex などと連携できます。インストール時にプロジェクトで使用するツールを選択します。"]},
      {q: ["어떤 MCP 도구가 있나요?", "どんな MCP ツールがありますか？"], a: ["앱 정보, 데이터베이스 스키마·쿼리, 브라우저 및 서버 로그, 버전에 맞는 문서 검색 등을 제공합니다.", "アプリ情報、データベースのスキーマとクエリ、ブラウザーとサーバーのログ、バージョン別ドキュメント検索などを提供します。"]},
      {q: ["가이드라인과 스킬의 차이는 무엇인가요?", "ガイドラインとスキルの違いは？"], a: ["가이드라인은 프로젝트에 적용하는 기본 규칙입니다. 스킬은 특정 작업을 할 때 필요한 절차와 지식을 제공합니다.", "ガイドラインはプロジェクトに適用する基本規則です。スキルは特定の作業に必要な手順と知識を提供します。"]},
      {q: ["팀의 스킬과 지침도 추가할 수 있나요?", "独自のスキルやガイドラインを追加できますか？"], a: ["프로젝트에 팀의 규칙과 스킬을 두어 설치된 Laravel 패키지의 기본 자료와 함께 사용할 수 있습니다.", "チーム独自のルールやスキルをプロジェクトに置き、Laravel パッケージの標準資料と一緒に使えます。"]},
      {q: ['기존 프로젝트에도 설치할 수 있나요?', '既存のプロジェクトにも導入できますか？'], a: ['Composer 개발 의존성으로 추가하고 boost:install을 실행해 사용할 에이전트를 선택합니다.', 'Composer の開発依存として追加し、boost:install を実行して使うエージェントを選びます。']},
      {q: ['지침을 어떻게 갱신하나요?', 'ガイドラインを更新するには？'], a: ['php artisan boost:update를 실행하면 설치된 패키지의 지침과 스킬을 갱신합니다.', 'php artisan boost:update を実行すると、インストール済みパッケージに合わせてガイドラインとスキルを更新できます。']},
    ]},
    {id: 'boost-tooling', label: ['관련 도구', '関連ツール'], title: ['Laravel의 다른 AI 도구', 'Laravel の関連 AI ツール'], related: ['sdk', 'mcp']},
  ],
  startTitle: ['프로젝트에 Boost를 설치하세요.', 'プロジェクトに Boost を追加しましょう。'], startId: 'boost-start',
};
