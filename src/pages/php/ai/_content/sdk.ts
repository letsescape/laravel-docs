import {agentStack, faq, github, guide, type ProductPage} from '@site/src/components/AiLanding/content';

export const sdk: ProductPage = {
  id: 'sdk',
  topic: 'AI 에이전트와 검색 증강 생성(RAG) 구현하기',
  primaryLabel: guide,
  name: 'Laravel AI SDK',
  title: ['Laravel을 위한 공식 AI SDK', 'Laravel の公式 AI SDK'],
  description: ['에이전트, 검색 증강 생성(RAG), 이미지, 음성, 임베딩을 하나의 패키지로 구현하세요. 같은 PHP 코드에서 OpenAI, Anthropic, Gemini를 비롯한 여러 공급자를 선택할 수 있습니다.', 'エージェント、RAG、画像、音声、埋め込みをひとつのパッケージで構築。共通の PHP コードから OpenAI、Anthropic、Gemini などのプロバイダーを選べます。'],
  doc: 'ai-sdk', secondary: {label: github, href: 'https://github.com/laravel/ai'}, command: 'composer require laravel/ai',
  providers: 'OpenAI · Anthropic · Gemini · Mistral · xAI',
  sections: [
    {id: 'sdk-capabilities', label: ['주요 기능', '主な機能'], title: ['텍스트부터 음성과 이미지까지', 'テキストから音声、画像まで'], body: ['같은 PHP 인터페이스로 텍스트·이미지·음성을 생성하고 검색 결과의 순서를 조정합니다.', '共通の PHP インターフェイスでテキスト・画像・音声を生成し、検索結果を並べ替えます。']},
    {id: 'sdk-agents', label: ['에이전트', 'エージェント'], title: ['에이전트의 역할을 PHP 클래스로 정의하세요.', 'PHP クラスでエージェントの役割を定義'], body: ['지침과 도구를 한 클래스에서 관리합니다. 대화 기록과 구조화된 출력도 에이전트에 추가할 수 있습니다.', '指示とツールをひとつのクラスで管理します。会話履歴や構造化された出力も追加できます。'], examples: [{name: 'Terminal', code: 'php artisan make:agent SupportAgent'}]},
    {id: 'sdk-failover', label: ['장애 조치', 'フェイルオーバー'], title: ['다음 공급자로 자동 전환', '次のプロバイダーへ自動で切り替え'], body: ['호출 순서를 지정하면 공급자의 요청 제한이나 서비스 장애가 발생할 때 다음 공급자로 재시도합니다.', '呼び出す順序を指定すると、レート制限やサービス障害が発生したときに次のプロバイダーで再試行します。']},
    {id: 'sdk-video', label: ['영상', '動画'], title: ['AI SDK로 구현하는 과정을 확인하세요.', 'AI SDK を使った実装を見る'], link: {label: ['YouTube에서 영상 보기', 'YouTube で動画を見る'], href: 'https://www.youtube.com/watch?v=8MJ7r6niTus'}},
    {id: 'sdk-agents-code', label: ['에이전트 코드', 'エージェントのコード'], title: ['작은 클래스로 만드는 전용 에이전트', '小さなクラスで専用エージェントを作る']},
    {id: 'sdk-multimodal', label: ['멀티모달 API', 'マルチモーダル API'], title: ['입력과 출력에 맞게 API 선택하기', '入出力に合った API を選ぶ']},
    {id: 'sdk-faq', label: 'FAQ', title: faq, questions: [
      {q: ["Laravel AI SDK는 어떤 패키지인가요?", "Laravel AI SDK とは？"], a: ["모델 호출, 에이전트, 음성·이미지, 벡터 검색을 Laravel 프로젝트에 추가하는 공식 패키지입니다.", "モデルの呼び出し、エージェント、音声・画像、ベクトル検索を Laravel プロジェクトに追加する公式パッケージです。"]},
      {q: ["어떤 애플리케이션을 만들 수 있나요?", "どんなアプリを作れますか？"], a: ["문서 검색, 고객 지원 에이전트, 음성 전사, 이미지 생성처럼 여러 기능을 조합할 수 있습니다.", "文書検索、サポートエージェント、音声の文字起こし、画像生成などを組み合わせられます。"]},
      {q: ["공급자가 요청을 제한하면 어떻게 되나요?", "レート制限を受けたときは？"], a: ["다른 공급자를 순서대로 지정해 두면 지원하는 오류가 발생했을 때 다음 공급자로 전환합니다.", "代替プロバイダーを順番に指定しておくと、対象のエラーが起きたときに次のプロバイダーへ切り替えます。"]},
      {q: ["React, Vue, Svelte에서도 쓸 수 있나요?", "React、Vue、Svelte でも使えますか？"], a: ["Laravel 백엔드에서 에이전트를 실행하고 웹 프런트엔드에 응답을 스트리밍할 수 있습니다.", "Laravel のバックエンドでエージェントを実行し、Web フロントエンドに応答をストリーミングできます。"]},
      {q: ["Agent Kit, Model Gateway와 어떻게 연결되나요?", "Agent Kit や Model Gateway との関係は？"], a: ["Agent Kit에는 SDK가 포함됩니다. Model Gateway는 여러 모델을 하나의 Cloud 자격 증명으로 연결할 때 선택할 수 있습니다.", "Agent Kit には SDK が含まれています。複数のモデルにひとつの Cloud 認証情報で接続したい場合は Model Gateway を選べます。"]},
      {q: ["SDK 이용료가 있나요?", "SDK は有料ですか？"], a: ["SDK는 오픈 소스입니다. 사용하는 모델 공급자의 요금은 별도로 적용됩니다.", "SDK はオープンソースです。利用するモデルプロバイダーの料金は別途かかります。"]},
      {q: ["1.0에서 무엇이 추가됐나요?", "1.0 で何が追加されましたか？"], a: ["대화 저장, 응답 스트리밍, 도구 승인, 에이전트 미들웨어, 공급자 간 사용량 집계 기능이 추가됐습니다.", "会話の保存、応答ストリーミング、ツール承認、エージェントミドルウェア、共通の利用量レポートが追加されました。"]},
      {q: ['어떤 공급자를 지원하나요?', 'どのプロバイダーを利用できますか？'], a: ['OpenAI, Anthropic, Gemini 등 여러 공급자를 지원합니다. 사용할 기능이 해당 공급자에서 제공되는지 문서를 확인하세요.', 'OpenAI、Anthropic、Gemini などに対応します。利用する機能が各プロバイダーで提供されているかはドキュメントで確認できます。']},
      {q: ['모델을 실제로 호출하지 않고 테스트할 수 있나요?', '実際のモデルを呼び出さずにテストできますか？'], a: ['SDK의 테스트 대역으로 에이전트 응답을 지정하고 애플리케이션이 보낸 프롬프트를 검증할 수 있습니다.', 'SDK のフェイクでエージェントの応答を設定し、アプリケーションが送信したプロンプトを検証できます。']},
      {q: ['도구 실행 전에 승인을 받을 수 있나요?', 'ツールの実行前に承認を求められますか？'], a: ['승인이 필요한 도구를 지정해 사람이 확인한 뒤 작업을 이어가도록 할 수 있습니다.', '承認が必要なツールを指定し、人が確認してから処理を続行できます。']},
    ]},
    {id: 'ai-products', label: agentStack, title: agentStack, related: ['converse', 'agent-kit', 'mcp', 'boost']},
  ],
  startTitle: ['AI SDK로 시작하세요.', 'AI SDK で始めましょう。'], startId: 'sdk-start',
};
