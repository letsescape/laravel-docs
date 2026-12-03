import {agentStack, faq, github, numbers, guide, type ProductPage} from '@site/src/components/AiLanding/content';

export const mcp: ProductPage = {
  id: 'mcp',
  topic: 'PHP로 MCP 서버 만들기',
  primaryLabel: guide,
  name: 'Laravel MCP',
  title: ['Laravel에서 MCP 서버를 만드세요.', 'Laravel で MCP サーバーを構築。'],
  description: ['Laravel 앱의 도구, 리소스, 프롬프트를 Claude, ChatGPT 등 AI 클라이언트에 제공합니다. 기존 라우팅, 미들웨어, 인증을 그대로 활용할 수 있습니다.', 'Laravel アプリのツール、リソース、プロンプトを Claude や ChatGPT などの AI クライアントに公開。Laravel のルーティング、ミドルウェア、認証を活用できます。'],
  doc: 'mcp', secondary: {label: github, href: 'https://github.com/laravel/mcp'}, command: 'composer require laravel/mcp',
  sections: [
    {id: 'mcp-features', label: ['기능', '機能'], title: ['PHP로 구성하는 MCP 서버', 'PHP で構成する MCP サーバー'], body: ['서버에 도구, 리소스, 프롬프트를 등록합니다. AI 클라이언트가 요청하면 Laravel MCP가 프로토콜 메시지를 처리합니다.', 'サーバーにツール、リソース、プロンプトを登録します。AI クライアントからのリクエストは Laravel MCP がプロトコルに沿って処理します。'], cards: [
      {title: 'Tools', body: ['입력 스키마로 검색·예약 같은 동작을 제공합니다.', '入力スキーマを定義して検索・予約などの操作を提供します。']},
      {title: 'Resources', body: ['클라이언트가 읽을 수 있는 데이터를 제공합니다.', 'クライアントが読み取れるデータを提供します。']},
      {title: 'Prompts', body: ['반복하는 작업을 위한 프롬프트를 등록합니다.', '繰り返し行う作業のためのプロンプトを登録します。']},
    ]},
    {id: 'mcp-examples', label: ['예제', '実装例'], title: ['PHP로 구현하는 MCP 서버', 'PHP で実装する MCP サーバー'], body: ['서버와 도구를 등록하고 프롬프트, 리소스, 테스트를 작성하는 예제를 살펴보세요.', 'サーバーとツールの登録、プロンプト、リソース、テストの実装例を確認できます。']},
    {id: 'mcp-stats', label: numbers, title: ['Laravel MCP 오픈 소스 현황', 'Laravel MCP の開発状況'], stats: ['v1.3.0', '69', '885', '10']},
    {id: 'mcp-faq', label: 'FAQ', title: faq, questions: [
      {q: ["Laravel MCP는 무엇인가요?", "Laravel MCP とは？"], a: ["Laravel 앱을 Model Context Protocol 서버로 제공하는 공식 오픈 소스 패키지입니다.", "Laravel アプリを Model Context Protocol サーバーとして提供する公式オープンソースパッケージです。"]},
      {q: ["어떻게 시작하나요?", "始め方は？"], a: ["Composer로 laravel/mcp를 추가한 뒤 서버 클래스를 생성하고 MCP 라우트에 등록합니다.", "Composer で laravel/mcp を追加し、サーバークラスを作成して MCP のルートに登録します。"]},
      {q: ["도구, 리소스, 프롬프트는 언제 사용하나요?", "ツール、リソース、プロンプトはどう使い分けますか？"], a: ["도구는 동작 실행, 리소스는 데이터 읽기, 프롬프트는 재사용할 작업 지시를 제공합니다.", "ツールは操作の実行、リソースはデータの参照、プロンプトは再利用できる作業指示を提供します。"]},
      {q: ["서버를 어떻게 테스트하나요?", "サーバーをテストするには？"], a: ["Laravel 테스트에서 서버가 제공하는 도구를 호출하고 응답과 오류를 검증할 수 있습니다.", "Laravel のテストからサーバーのツールを呼び出し、応答やエラーを検証できます。"]},
      {q: ["스트리밍 응답을 지원하나요?", "ストリーミング応答に対応していますか？"], a: ["처리 중 알림을 보내고 결과를 반환하는 스트리밍 응답을 작성할 수 있습니다.", "処理中に通知を送りながら結果を返すストリーミング応答を実装できます。"]},
      {q: ['웹 서버와 로컬 서버의 차이는 무엇인가요?', 'Web サーバーとローカルサーバーの違いは？'], a: ['웹 서버는 HTTP로 요청을 받고 로컬 서버는 클라이언트가 실행한 프로세스의 표준 입출력을 사용합니다.', 'Web サーバーは HTTP でリクエストを受け取り、ローカルサーバーはクライアントが起動したプロセスの標準入出力を使います。']},
      {q: ['접근 권한은 어떻게 제어하나요?', 'アクセス権限はどうやって制御しますか？'], a: ['웹 MCP 라우트에 인증 미들웨어를 적용하고 각 도구에서 사용자의 권한을 확인합니다.', 'Web MCP ルートに認証ミドルウェアを適用し、各ツールでユーザーの権限を確認します。']},
      {q: ['Laravel Boost와 무엇이 다른가요?', 'Laravel Boost との違いは？'], a: ['MCP는 앱용 서버를 만드는 패키지입니다. Boost는 코딩 에이전트가 Laravel 프로젝트를 이해하도록 도와주는 도구 모음입니다.', 'MCP はアプリ独自のサーバーを作るパッケージです。Boost はコーディングエージェントが Laravel プロジェクトを理解するためのツール群です。']},
    ]},
    {id: 'ai-products', label: agentStack, title: agentStack, related: ['sdk', 'converse', 'agent-kit', 'boost']},
  ],
  startTitle: ['첫 MCP 서버를 등록하세요.', '最初の MCP サーバーを登録しましょう。'], startId: 'mcp-start',
};
