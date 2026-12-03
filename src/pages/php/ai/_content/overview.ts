import {agentStack, start, type ProductPage} from '@site/src/components/AiLanding/content';

export const overview: ProductPage = {
  id: 'overview',
  topic: 'PHP 애플리케이션을 위한 AI 개발 도구',
  primaryLabel: start,
  name: 'Laravel AI',
  title: ['Laravel 애플리케이션에 AI를 더하세요.', 'Laravel アプリケーションに AI を。'],
  description: ['PHP용 공식 도구로 에이전트를 만들고 Laravel Cloud에서 배포하고 확장하세요.', 'PHP の公式ツールでエージェントを開発し、Laravel Cloud でデプロイとスケーリングまで進められます。'],
  doc: 'ai-getting-started',
  secondary: {label: ['Laravel Agent Kit 살펴보기', 'Laravel Agent Kit を見る'], href: '/php/ai/agent-kit'},
  sections: [
    {id: 'agent-stack', label: agentStack, title: ['에이전트가 할 일에 집중하세요.', 'エージェントの役割に集中できます。'], body: ['모델 호출, 대화 기록, 채팅 채널, API 키 관리를 Laravel 도구로 연결할 수 있습니다.', 'モデルの呼び出し、会話履歴、チャットチャンネル、API キーの管理を Laravel のツールでつなげられます。']},
    {id: 'agent-stack-sdk', label: 'AI SDK', title: ['여러 모델을 하나의 PHP API로', '複数のモデルをひとつの PHP API で'], body: ['에이전트에 도구와 메모리를 연결하고, 텍스트와 이미지·음성을 생성하거나 문서를 벡터로 검색할 수 있습니다.', 'エージェントにツールとメモリを接続し、文章・画像・音声の生成や文書のベクトル検索を組み込めます。'], examples: [{name: 'SupportAgent.php', code: "public function instructions(): string\n{\n    return 'Help customers find their orders.';\n}"}], link: {label: ['AI SDK 살펴보기', 'AI SDK を見る'], href: '/php/ai/sdk'}},
    {id: 'agent-stack-open-source', label: ['오픈 소스', 'オープンソース'], title: ['애플리케이션과 같은 곳에서 관리하는 코드', 'アプリケーションと一緒に管理できるコード'], body: ['공개된 패키지를 조합해 직접 호스팅할 수 있습니다. 사용하는 모델과 배포 환경도 선택할 수 있습니다.', '公開されているパッケージを組み合わせて自分の環境で運用できます。利用するモデルとデプロイ先も選べます。'], link: {label: ['GitHub 저장소', 'GitHub リポジトリ'], href: 'https://github.com/laravel/ai'}},
    {id: 'agent-stack-converse', label: 'Converse', title: ['여러 채널에서 만나는 하나의 에이전트', '同じエージェントを複数のチャンネルで'], body: ['Slack, Telegram, GitHub와 앱의 채팅 UI에 같은 에이전트를 연결합니다. 대화 내용은 스레드별로 관리합니다.', 'Slack、Telegram、GitHub、アプリのチャット UI に同じエージェントを接続し、会話履歴をスレッドごとに管理します。'], link: {label: ['Converse 살펴보기', 'Converse を見る'], href: '/php/ai/converse'}},
    {id: 'agent-stack-agent-kit', label: 'Agent Kit', title: ['실행 가능한 에이전트로 시작하기', '動くエージェントから始める'], body: ['AI SDK, Converse, MCP, Boost를 갖춘 스타터 키트입니다. 팀에 필요한 도구와 지침부터 작성하세요.', 'AI SDK、Converse、MCP、Boost を備えたスターターキットです。チームに必要なツールと指示の実装から始められます。'], examples: [{name: 'Terminal', code: 'composer create-project laravel/agent-kit my-agent'}], link: {label: ['Agent Kit 살펴보기', 'Agent Kit を見る'], href: '/php/ai/agent-kit'}},
    {id: 'agent-stack-gateway', label: 'Model Gateway', title: ['하나의 키로 모델 연결하기', 'ひとつのキーでモデルに接続'], body: ['Laravel Cloud의 Model Gateway를 통해 여러 모델을 사용하고 호출과 비용을 확인합니다.', 'Laravel Cloud の Model Gateway から複数のモデルを利用し、呼び出しとコストを確認できます。'], link: {label: ['Model Gateway 살펴보기', 'Model Gateway を見る'], href: 'https://laravel.com/cloud/model-gateway'}},
    {id: 'ideas', label: ['활용 예', '活用例'], title: ['어떤 에이전트를 만들까요?', 'どんなエージェントを作りますか？'], cards: [
      {title: ['고객 지원', 'カスタマーサポート'], body: ['주문을 확인하고 대화 기록에 맞게 답변합니다.', '注文を照会し、会話履歴に沿って返答します。']},
      {title: ['팀 업무 자동화', 'チーム業務の自動化'], body: ['채널에서 요청을 받고, 승인을 거쳐 작업을 처리합니다.', 'チャンネルで依頼を受け、承認を経て処理を進めます。']},
      {title: ['문서 검색', '文書検索'], body: ['팀의 문서에서 질문과 관련된 내용을 찾아 응답에 활용합니다.', 'チームの文書から質問に関連する箇所を探し、回答に活用します。']},
    ]},
    {id: 'ai-products', label: ['AI 제품', 'AI 製品'], title: ['Laravel AI 도구 모음', 'Laravel の AI ツール'], related: ['sdk', 'converse', 'agent-kit', 'mcp', 'boost']},
  ],
  startTitle: ['첫 Laravel 에이전트를 만들어 보세요.', '最初の Laravel エージェントを作りましょう。'], startId: 'ai-start',
};
