import {agentStack, faq, watch, start, type ProductPage} from '@site/src/components/AiLanding/content';

export const agentKit: ProductPage = {
  id: 'agent-kit',
  topic: '팀용 AI 에이전트 스타터 키트',
  primaryLabel: start,
  name: 'Laravel Agent Kit',
  title: ['Slack, Telegram, GitHub에서 일하는 AI 에이전트', 'Slack、Telegram、GitHub で働く AI エージェント'],
  description: ['팀 에이전트를 위한 Laravel 스타터 키트입니다. 메모리, 승인, MCP 도구, 큐가 연결되어 있어 프로젝트를 만든 뒤 바로 에이전트와 도구를 작성할 수 있습니다.', 'チームのエージェントを構築する Laravel スターターキット。メモリ、承認、MCP ツール、キューが接続済みで、プロジェクト作成後すぐにエージェントとツールを実装できます。'],
  doc: 'agent-kit', secondary: {label: watch, href: 'https://www.youtube.com/watch?v=NsL__6O9MVQ'}, command: 'composer create-project laravel/agent-kit my-agent',
  sections: [
    {id: 'agent-kit-inside', label: ['키트 구성', 'キットの構成'], title: ['팀에 필요한 에이전트와 도구부터', 'チームに必要なエージェントとツールから'], body: ['프런트엔드 빌드 없이 터미널에서 에이전트를 시험하고 필요한 채팅 채널을 연결합니다.', 'フロントエンドのビルドなしで、ターミナルからエージェントを試し、必要なチャットチャンネルに接続できます。'], examples: [{name: 'Terminal', code: 'composer create-project laravel/agent-kit my-agent\ncd my-agent\nphp artisan converse:chat'}]},
    {id: 'agent-kit-workspace', label: ['워크스페이스', 'ワークスペース'], title: ['팀이 일하는 채널에서 대화하기', 'チームが働くチャンネルで会話'], body: ['채널에서 멘션하거나 DM을 보내면 에이전트가 첨부 파일을 읽고 스레드에 답합니다. 카드와 버튼으로 결과를 검토하고 다음 작업을 승인할 수 있습니다.', 'チャンネルでのメンションや DM に応じて、添付ファイルを読み取りスレッドに返答します。カードやボタンで結果を確認し、次の操作を承認できます。'], link: {label: ['Converse 살펴보기', 'Converse を見る'], href: '/php/ai/converse'}},
    {id: 'agent-kit-tools', label: ['도구', 'ツール'], title: ['업무에 필요한 도구 연결', '業務に必要なツールを接続'], cards: [
      {title: ['첨부 파일', '添付ファイル'], body: ['대화에 공유된 파일을 열어 내용을 조사합니다.', '会話で共有されたファイルを開いて内容を確認できます。']},
      {title: 'MCP', body: ['외부 MCP 서버의 도구를 에이전트에 연결합니다.', '外部 MCP サーバーのツールをエージェントに接続します。']},
      {title: ['승인', '承認'], body: ['이슈 생성 같은 작업은 실행 전에 사람의 확인을 받습니다.', 'チケット作成などの操作には実行前に人の確認を求められます。']},
    ]},
    {id: 'agent-kit-laravel', label: ['내부 구조', '内部の仕組み'], title: ['Laravel의 큐와 데이터베이스로 구동', 'Laravel のキューとデータベースで動作'], body: ['웹훅으로 메시지를 받아 큐 작업으로 처리하고 대화 기록과 도구 결과를 저장합니다. 익숙한 Laravel 도구로 에이전트의 실행을 추적할 수 있습니다.', 'Webhook で受信したメッセージをキュージョブで処理し、会話履歴やツールの実行結果を保存します。使い慣れた Laravel のツールで処理を追跡できます。']},
    {id: 'agent-kit-cloud', label: ['운영 배포', '本番運用'], title: ['로컬 터미널에서 Laravel Cloud까지', 'ローカルのターミナルから Laravel Cloud へ'], body: ['웹훅을 받을 앱과 데이터베이스, 큐 워커를 배포한 뒤 채널의 웹훅 URL을 연결합니다.', 'Webhook を受け取るアプリ、データベース、キューワーカーをデプロイし、チャンネルの Webhook URL を接続します。'], link: {label: ['Laravel Cloud에서 배포', 'Laravel Cloud でデプロイ'], href: 'https://laravel.com/cloud'}},
    {id: 'agent-kit-faq', label: 'FAQ', title: faq, questions: [
      {q: ["Slack 봇을 어떻게 연결하나요?", "Slack ボットを接続するには？"], a: ["키트에서 도구와 지침을 작성하고 Converse의 설정 명령으로 Slack 채널을 연결합니다.", "キットでツールと指示を実装し、Converse のセットアップコマンドで Slack を接続します。"]},
      {q: ["어떤 AI 모델을 사용할 수 있나요?", "どの AI モデルを使えますか？"], a: ["키트에 포함된 AI SDK에서 지원하는 공급자와 모델을 설정합니다.", "同梱の AI SDK で対応しているプロバイダーとモデルを設定します。"]},
      {q: ["웹 채팅 화면도 포함되나요?", "Web チャット画面は付属しますか？"], a: ["팀의 기존 채팅 채널을 위한 키트입니다. 웹 UI가 필요하면 Converse의 웹 드라이버와 프런트엔드 구성 요소를 추가할 수 있습니다.", "チームの既存のチャットチャンネル用のキットです。Web UI が必要な場合は Converse の Web ドライバーとフロントエンドのコンポーネントを組み込めます。"]},
      {q: ["오픈 소스인가요?", "オープンソースですか？"], a: ["스타터 키트와 포함된 Laravel 패키지의 소스는 공개되어 있습니다.", "スターターキットと同梱の Laravel パッケージはソースが公開されています。"]},
      {q: ['어떤 도구가 포함되나요?', 'どのツールが含まれていますか？'], a: ['AI SDK, Converse, MCP와 Boost가 미리 구성되어 있습니다.', 'AI SDK、Converse、MCP、Boost があらかじめ構成されています。']},
      {q: ['Laravel Cloud가 필요한가요?', 'Laravel Cloud が必要ですか？'], a: ['웹훅과 큐 워커를 운영할 수 있는 환경에서 직접 호스팅해도 됩니다.', 'Webhook とキューワーカーを動かせる環境でセルフホストできます。']},
      {q: ['Slack 없이 개발할 수 있나요?', 'Slack がなくても開発できますか？'], a: ['터미널 채팅에서 도구와 지침을 먼저 시험할 수 있습니다.', 'ターミナルのチャットでツールと指示を先に試せます。']},
    ]},
    {id: 'ai-products', label: agentStack, title: agentStack, related: ['sdk', 'converse', 'mcp']},
  ],
  startTitle: ['팀을 위한 에이전트를 만들어 보세요.', 'チームのためのエージェントを作りましょう。'], startId: 'agent-kit-start',
};
