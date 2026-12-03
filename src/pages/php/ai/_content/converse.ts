import {agentStack, faq, watch, start, type ProductPage} from '@site/src/components/AiLanding/content';

export const converse: ProductPage = {
  id: 'converse',
  topic: 'AI 에이전트를 여러 대화 채널에 연결하기',
  primaryLabel: start,
  name: 'Laravel Converse',
  title: ['하나의 에이전트를 여러 채널에 연결하세요.', 'ひとつのエージェントを複数のチャンネルへ。'],
  description: ['Laravel Converse는 AI 에이전트를 Slack, Telegram, GitHub, 앱의 React·Vue 채팅 화면에 연결합니다. 대화 기록, 응답 스트리밍, 작업 승인을 기본으로 제공합니다.', 'Laravel Converse は AI エージェントを Slack、Telegram、GitHub、アプリの React・Vue チャットに接続します。会話履歴、ストリーミング、承認が組み込まれています。'],
  doc: 'converse', secondary: {label: watch, href: 'https://www.youtube.com/watch?v=ol17N98LOGc'}, command: 'composer require laravel/converse',
  sections: [
    {id: 'converse-how', label: ['작동 방식', '仕組み'], title: ['에이전트는 한 번만 작성하세요.', 'エージェントの実装は一度だけ'], body: ['웹훅과 스레드, 채널별 메시지 형식은 Converse가 처리하고 메시지는 앱의 데이터베이스에 저장합니다. 터미널에서 먼저 시험한 뒤 채널을 연결할 수 있습니다.', 'Converse が Webhook、スレッド、チャンネルごとのメッセージ形式を処理し、メッセージをアプリのデータベースに保存します。まずターミナルで試してからチャンネルを接続できます。'], examples: [{name: 'Terminal', code: 'php artisan converse:chat\nphp artisan converse:setup'}]},
    {id: 'converse-channels', label: ['채널 연결', 'チャンネルの接続'], title: ['같은 에이전트를 Slack, Telegram, 웹에서', '同じエージェントを Slack、Telegram、Web で'], body: ['에이전트에 채널 드라이버를 연결합니다. 채널별로 같은 도구와 지침을 쓰고 스레드마다 메모리를 분리합니다.', 'エージェントにドライバーを接続します。各チャンネルで同じツールと指示を使い、スレッドごとにメモリを分けます。'], link: {label: ['GitHub에서 소스 보기', 'GitHub でソースを見る'], href: 'https://github.com/laravel/converse'}},
    {id: 'converse-frontend', label: ['프런트엔드', 'フロントエンド'], title: ['React·Vue 앱에 채팅 추가하기', 'React・Vue アプリにチャットを追加'], body: ['웹 드라이버를 사용하면 같은 대화 백엔드에서 스트리밍 응답과 작업 승인 UI를 연결할 수 있습니다.', 'Web ドライバーを使うと、同じ会話バックエンドからストリーミング応答と承認 UI を利用できます。']},
    {id: 'converse-threads', label: ['스레드', 'スレッド'], title: ['대화 기록과 작업 승인', '会話履歴と操作の承認'], cards: [
      {title: ['메모리', 'メモリ'], body: ['이전 메시지를 대화 맥락에 포함합니다.', '以前のメッセージを会話のコンテキストに含めます。']},
      {title: ['카드', 'カード'], body: ['도구 결과를 표와 버튼으로 보여줍니다.', 'ツールの結果を表やボタンで表示します。']},
      {title: ['승인', '承認'], body: ['사람이 작업을 확인할 때까지 실행을 보류합니다.', '人が操作を確認するまで実行を保留します。']},
    ]},
    {id: 'converse-faq', label: 'FAQ', title: faq, questions: [
      {q: ["Laravel Converse란 무엇인가요?", "Laravel Converse とは？"], a: ["에이전트를 채팅 채널과 앱 프런트엔드에 연결하고 대화를 데이터베이스에 저장하는 패키지입니다.", "エージェントをチャットチャンネルやアプリのフロントエンドに接続し、会話をデータベースに保存するパッケージです。"]},
      {q: ["기존 앱에 챗봇을 추가할 수 있나요?", "既存アプリにチャットボットを追加できますか？"], a: ["기존 Laravel 프로젝트에 Converse를 설치하고 에이전트를 등록한 뒤 채널을 연결하면 됩니다.", "既存の Laravel プロジェクトに Converse をインストールし、エージェントを登録してチャンネルを接続できます。"]},
      {q: ["React와 Vue를 지원하나요?", "React と Vue に対応していますか？"], a: ["웹 드라이버와 React·Vue용 채팅 UI를 연결해 기존 프런트엔드 안에서 대화할 수 있습니다.", "Web ドライバーを React・Vue 向けのチャット UI に接続して、既存のフロントエンド内で会話できます。"]},
      {q: ["AI SDK를 사용하나요?", "AI SDK を使いますか？"], a: ["AI SDK의 에이전트가 모델과 도구를 호출하고 Converse가 채널 전송과 스레드 처리를 담당합니다.", "AI SDK のエージェントがモデルやツールを呼び出し、Converse がチャンネル配信とスレッドを処理します。"]},
      {q: ["실행 전 확인을 요청할 수 있나요?", "実行前に確認を求められますか？"], a: ["승인이 필요한 도구 호출을 보류하고 사람이 버튼으로 응답한 뒤 재개할 수 있습니다.", "承認が必要なツールの呼び出しを保留し、人がボタンで回答してから再開できます。"]},
      {q: ['Agent Kit와 어떻게 다른가요?', 'Agent Kit との違いは？'], a: ['Converse는 기존 Laravel 앱에도 추가할 수 있는 패키지입니다. Agent Kit는 Converse를 포함한 새 에이전트 프로젝트의 시작점입니다.', 'Converse は既存のアプリにも追加できるパッケージです。Agent Kit は Converse を含む、新しいエージェント用プロジェクトの出発点です。']},
      {q: ['Slack을 연결하기 전에 시험할 수 있나요?', 'Slack に接続する前に試せますか？'], a: ['php artisan converse:chat으로 로컬 터미널에서 에이전트와 대화할 수 있습니다.', 'php artisan converse:chat を使えば、ローカルのターミナルでエージェントと会話できます。']},
    ]},
    {id: 'ai-products', label: agentStack, title: agentStack, related: ['sdk', 'agent-kit', 'mcp']},
  ],
  startTitle: ['기존 앱에 에이전트를 연결하세요.', '既存のアプリにエージェントをつなげましょう。'], startId: 'converse-start',
};
