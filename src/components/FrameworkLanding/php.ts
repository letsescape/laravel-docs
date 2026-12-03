import {resource, type Product} from './types';

export const php: Product = {
  name: 'Laravel PHP',
  title: ['검증된 PHP 프레임워크.', '実績ある PHP フレームワーク。'],
  description: ['실제 애플리케이션에 필요한 기능을 갖춘 풀스택 PHP 프레임워크입니다.\n라우팅, 데이터베이스, 큐, 인증을 기본으로 제공합니다.\n팀과 코딩 에이전트가 같은 규칙으로 개발하고, 준비되면', '実際の開発に必要な機能を備えたフルスタック PHP フレームワーク。\nルーティング、データベース、キュー、認証を標準で提供します。\nチームとコーディングエージェントが共通の規約で開発し、'],
  introduction: ['견고한 기반 위에서 빠르게 개발하세요.', '安定した基盤で、開発を加速。'],
  summary: ['작은 프로토타입부터 대규모 서비스까지, 하나의 도구 모음으로 PHP 애플리케이션을 만듭니다.', '小さなプロトタイプから大規模なサービスまで、一貫したツールで PHP アプリケーションを構築できます。'],
  sections: [
    {
      id: 'php-build', label: ['핵심 기능', '基本機能'],
      title: ['라우트에서 응답까지.', 'ルートからレスポンスまで。'],
      description: ['라우트 매개변수에 모델 타입을 지정하면 Laravel이 레코드를 찾습니다. Eloquent로 관계를 함께 읽고 JSON으로 응답하세요.', 'ルート引数にモデルの型を指定すると、Laravel がレコードを取得します。Eloquent でリレーションを読み込み、そのまま JSON を返せます。'],
      examples: [
        {file: 'routes/web.php', code: "use App\\Models\\Post;\n\nRoute::get('/posts/{post}', function (Post $post) {\n    return $post->load('author', 'comments');\n});"},
        {file: 'PostController.php', code: "return Post::with('author')\n    ->where('published', true)\n    ->latest()\n    ->paginate();"},
        {file: 'StorePostRequest.php', code: "public function rules(): array\n{\n    return ['title' => ['required', 'string', 'max:255']];\n}"},
      ],
      resources: [resource('라우팅', 'ルーティング', '/php/docs/routing'), resource('Eloquent ORM', 'Eloquent ORM', '/php/docs/eloquent'), resource('유효성 검사', 'バリデーション', '/php/docs/validation')],
    },
    {
      id: 'php-background', label: ['큐와 작업', 'キューとジョブ'],
      title: ['오래 걸리는 작업은 큐에 맡기세요.', '時間のかかる処理はキューへ。'],
      description: ['메일 발송, PDF 생성, 외부 서비스 동기화를 백그라운드에서 실행하세요. 데이터베이스·Redis·Amazon SQS를 사용할 수 있고 재시도와 실패한 작업을 관리할 수 있습니다.', 'メール送信、PDF の生成、外部サービスとの同期をバックグラウンドで実行。データベース、Redis、Amazon SQS を利用でき、失敗したジョブの確認や再試行も可能です。'],
      examples: [{file: 'RegisterController.php', code: "$user = User::create($request->validated());\n\nSendWelcomeEmail::dispatch($user);\n\nreturn to_route('dashboard');"}, {file: 'routes/console.php', code: 'Schedule::job(new SyncToCrm)->hourly();'}],
      resources: [resource('큐', 'キュー', '/php/docs/queues'), resource('작업 예약', 'タスクスケジュール', '/php/docs/scheduling')],
    },
    {
      id: 'php-agents', label: ['코딩 에이전트', 'コーディングエージェント'],
      title: ['에이전트도 같은 규칙으로 개발합니다.', 'エージェントにも共通の規約を。'],
      description: ['라우트, 정책, 테스트를 정해진 디렉터리에 배치합니다. Laravel Boost로 에이전트가 설치된 패키지 버전에 맞는 문서와 개발 도구를 사용할 수 있습니다.', 'ルート、ポリシー、テストを規約どおりに配置します。Laravel Boost は導入済みパッケージのバージョンに合ったドキュメントと開発ツールをエージェントに提供します。'],
      examples: [{file: 'Terminal', code: 'composer require laravel/boost --dev\nphp artisan boost:install'}],
      resources: [resource('Laravel Boost', 'Laravel Boost', '/php/ai/boost')],
    },
    {
      id: 'php-ai', label: ['AI', 'AI'],
      title: ['PHP 코드로 AI 기능을 만드세요.', 'PHP のコードで AI 機能を構築。'],
      description: ['Laravel AI SDK로 에이전트의 지침을 PHP 클래스에 정의하고 모델 제공자를 선택합니다. 필요에 따라 MCP 서버를 공개하거나 앱에 대화형 에이전트를 추가할 수 있습니다.', 'Laravel AI SDK で PHP クラスにエージェントの指示を定義し、モデルプロバイダーを選択。MCP サーバーの公開やアプリへの対話型エージェントの追加にも対応します。'],
      examples: [{file: 'SupportAgent.php', code: "class SupportAgent implements Agent\n{\n    use Promptable;\n\n    public function instructions(): string\n    {\n        return 'Answer customer questions.';\n    }\n}"}],
      resources: [
        resource('AI SDK', 'AI SDK', '/php/ai/sdk'), resource('Boost', 'Boost', '/php/ai/boost'),
        resource('Laravel MCP', 'Laravel MCP', '/php/ai/mcp'), resource('Converse', 'Converse', '/php/ai/converse'),
        resource('Agent Kit', 'Agent Kit', '/php/ai/agent-kit'),
      ],
    },
  ],
};
