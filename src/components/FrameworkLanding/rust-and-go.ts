import {resource, type Product, type Resource, type Section} from './types';

const featureLinks: Array<[string, string, string]> = [
  ['라우팅', 'ルーティング', 'routing'], ['유효성 검사', 'バリデーション', 'validation'], ['Inertia', 'Inertia', 'inertia'],
  ['모델', 'モデル', 'models'], ['마이그레이션', 'マイグレーション', 'migrations'], ['캐시', 'キャッシュ', 'cache'], ['파일 저장소', 'ファイルストレージ', 'filesystem'],
  ['인증', '認証', 'authentication'], ['인가', '認可', 'authorization'], ['소셜 로그인', 'ソーシャルログイン', 'social-login'], ['알림', '通知', 'notifications'],
  ['큐', 'キュー', 'queues'], ['워크플로', 'ワークフロー', 'workflows'], ['브로드캐스팅', 'ブロードキャスト', 'broadcasting'],
];

export function capabilities(id: 'go' | 'rust'): Resource[] {
  const links = [...featureLinks];
  links.splice(3, 0, id === 'rust' ? ['테스트', 'テスト', 'testing'] : ['미들웨어', 'ミドルウェア', 'middleware']);
  links.splice(12, 0, id === 'rust' ? ['스케줄링', 'スケジュール', 'scheduling'] : ['동시 작업', '並行タスク', 'tasks']);
  return links.map(([ko, ja, slug]) => resource(ko, ja, '/' + id + '/docs/' + slug));
}

function sections(id: 'go' | 'rust'): Section[] {
  const rust = id === 'rust';
  const doc = (ko: string, ja: string, slug: string) => resource(ko, ja, '/' + id + '/docs/' + slug);
  const concurrency: Section = {
    id: rust ? 'async' : 'concurrency',
    label: rust ? ['비동기', '非同期'] : ['동시성', '並行処理'],
    title: rust ? ['처음부터 끝까지 비동기로.', 'リクエスト全体を非同期に。'] : ['요청마다 독립된 고루틴.', 'リクエストごとに独立した goroutine。'],
    description: rust
      ? ['Tokio와 Axum 위에서 비동기 핸들러를 실행합니다. 서로 독립적인 쿼리를 함께 시작하고 결과를 모아 응답할 수 있습니다.', 'Tokio と Axum の上で非同期ハンドラーを実行。独立したクエリを並行して開始し、結果をまとめて返せます。']
      : ['각 요청은 고루틴에서 실행됩니다. 독립적인 작업을 병렬로 실행하거나 응답을 보낸 뒤 후속 작업을 처리하세요.', 'リクエストはそれぞれの goroutine で進行します。独立したタスクを並行実行し、レスポンス後の処理も登録できます。'],
    examples: [rust
      ? {file: 'src/http/handlers/dashboard.rs', code: 'let (users, orders) = task::try_join!(\n    db::table("users").count(),\n    db::table("orders").count(),\n)?;'}
      : {file: 'handlers/dashboard.go', code: 'group := task.NewGroup(r)\ngroup.Go(syncOrders)\ngroup.Go(syncContacts)\nif err := group.Wait(); err != nil {\n    return web.Fail(err)\n}'}, rust
      ? {file: 'src/http/handlers/orders.rs', code: "task::background(async move {\n    send_shipping_update(order_id).await?;\n    Ok(())\n})?;\n\nOk(Redirect::back())"}
      : {file: 'handlers/orders/orders.go', code: "r.Background(func(ctx context.Context) error {\n    return sendShippingUpdate(ctx, orderID)\n})\n\nreturn web.Back()"}],
    resources: [doc('태스크 문서', 'タスクの解説', 'tasks')],
  };
  const parts: Section[] = [
    {
      id: 'build', label: ['기본 구성', '基本構成'],
      title: ['첫 파일부터 익숙한 구조.', '最初のファイルから、見慣れた構成。'],
      description: rust
        ? ['라우트는 비동기 핸들러에 연결하고, 모델과 쿼리는 Rust 타입으로 표현합니다. 잘못된 타입은 빌드 단계에서 발견할 수 있습니다.', 'ルートを非同期ハンドラーに結び付け、モデルとクエリを Rust の型で表します。型の不一致はビルド時に検出できます。']
        : ['라우트는 일반 Go 함수에 연결합니다. 모델은 구조체로 표현하고 제네릭 쿼리 빌더로 데이터를 읽습니다.', '通常の Go 関数をルートのハンドラーに設定。構造体でモデルを表し、ジェネリックなクエリビルダーでデータを取得します。'],
      examples: [rust
        ? {file: 'src/routes/web.rs', code: 'use laravel::prelude::*;\n\npub fn routes(route: &mut Router) {\n    route.get("/greeting", async || "Hello, Rust");\n}'}
        : {file: 'routes/web.go', code: 'func Web(route *routing.Router, cfg *config.Config) {\n    route.Get("/greeting", func(r *web.Request) *web.Response {\n        return web.Text("Hello, Go")\n    })\n}'}, rust
      ? {file: 'src/http/handlers/posts.rs', code: "let posts = Post::query()\n    .filter(Post::published_at.is_not_null())\n    .order_by(Post::published_at.desc())\n    .get()\n    .await?;"}
      : {file: 'handlers/posts/posts.go', code: "posts, err := model.Query[models.Post]().\n    Where(\"votes\", \">\", 100).\n    Get(r)\nif err != nil {\n    return web.Fail(err)\n}"}],
      resources: [doc('라우팅', 'ルーティング', 'routing'), doc('모델', 'モデル', 'models')],
    },
    {
      id: 'inertia', label: ['Inertia', 'Inertia'],
      title: ['서버에서 프런트엔드 페이지를 반환하세요.', 'サーバーからフロントエンドのページを返す。'],
      description: ['Inertia를 통해 React·Vue·Svelte 페이지에 데이터를 전달합니다. 라우팅, 인증과 데이터 조회는 서버에 둡니다.', 'Inertia を通じて React、Vue、Svelte のページへデータを渡します。ルーティング、認証、データ取得はサーバーで管理します。'],
      examples: [rust
        ? {file: 'src/http/handlers/posts.rs', code: 'pub async fn show(post: Post) -> Page {\n    inertia::render("Posts/Show", props! { post })\n}'}
        : {file: 'handlers/posts/posts.go', code: 'post, err := model.FromRoute[models.Post](r, "post")\nif err != nil {\n    return web.Fail(err)\n}\nreturn inertia.Render("Posts/Show", inertia.Props{"post": post})'}],
      resources: [doc('페이지 렌더링', 'ページの描画', 'inertia'), resource('Inertia', 'Inertia', '/inertia')],
    },
    {
      id: 'background', label: ['큐와 워크플로', 'キューとワークフロー'],
      title: ['작업을 예약하고, 중단한 곳에서 재개하세요.', 'ジョブを登録し、中断したステップから再開。'],
      description: ['백그라운드 작업을 데이터베이스·Redis·Amazon SQS에 맡깁니다. 오래 실행되는 워크플로는 각 단계의 결과를 저장해 재시작이나 배포 후에도 이어갈 수 있습니다.', 'バックグラウンドジョブをデータベース、Redis、Amazon SQS に登録します。長時間のワークフローはステップの結果を保存し、再起動やデプロイのあとも処理を続けます。'],
      examples: [rust
        ? {file: 'src/jobs/process_podcast.rs', code: "#[job]\nimpl ProcessPodcast {\n    async fn handle(self, processor: Inject<AudioProcessor>) -> laravel::Result<()> {\n        let podcast = Podcast::find_or_fail(self.podcast_id).await?;\n        processor.process(&podcast).await?;\n        Ok(())\n    }\n}"}
        : {file: 'jobs/process_podcast.go', code: "func (j ProcessPodcast) Handle(ctx context.Context) error {\n    podcast, err := model.Find[models.Podcast](ctx, j.PodcastID)\n    if err != nil {\n        return err\n    }\n    return store.ProcessPodcast(ctx, podcast)\n}"}, rust
        ? {file: 'src/workflows/onboard_user.rs', code: "run.step(\"welcome\", self.welcome()).await?;\nrun.sleep(3.days()).await?;\nrun.step(\"send tips\", self.send_tips()).await?;"}
        : {file: 'workflows/onboard_user.go', code: "if err := run.Do(\"welcome\", o.welcome); err != nil {\n    return err\n}\nif err := run.Sleep(72 * time.Hour); err != nil {\n    return err\n}\nreturn run.Do(\"send tips\", o.sendTips)"}],
      resources: [doc('큐', 'キュー', 'queues'), doc('워크플로', 'ワークフロー', 'workflows')],
    },
    {
      id: 'realtime', label: ['실시간 업데이트', 'リアルタイム更新'],
      title: ['서버 이벤트를 브라우저까지.', 'サーバーのイベントをブラウザーへ。'],
      description: ['Reverb의 WebSocket 연결로 채널에 이벤트를 보냅니다. Inertia의 라이브 props와 연결하면 변경된 데이터를 브라우저에서 갱신합니다.', 'Reverb の WebSocket 接続でチャンネルへイベントを配信。Inertia のライブ props と組み合わせると、ブラウザーにデータの更新が反映されます。'],
      examples: [rust
        ? {file: 'src/events/order_shipped.rs', code: '#[derive(Event)]\n#[event(broadcast(private = "orders.{order_id}"))]\npub struct OrderShipped {\n    pub order_id: i64,\n}'}
        : {file: 'events/order_shipped.go', code: 'func (e OrderShipped) BroadcastOn() []broadcast.Channel {\n    return []broadcast.Channel{\n        broadcast.Private(fmt.Sprintf("orders.%d", e.OrderID)),\n    }\n}'}],
      resources: [doc('브로드캐스팅', 'ブロードキャスト', 'broadcasting'), doc('라이브 props', 'ライブ props', 'inertia#live-props')],
    },
    {
      id: rust ? 'checked' : 'auth', label: rust ? ['검증과 테스트', '検証とテスト'] : ['인증과 테스트', '認証とテスト'],
      title: rust ? ['요청을 검증하고 전체 경로를 테스트하세요.', '入力を検証し、リクエスト全体をテスト。'] : ['정책과 인증까지 함께 테스트하세요.', 'ポリシーと認証を含めてテスト。'],
      description: rust
        ? ['요청 데이터의 검증 규칙을 타입에 선언합니다. 테스트에서는 실제 라우트와 미들웨어를 통해 응답을 확인합니다.', '入力の検証ルールを型に宣言し、実際のルートやミドルウェアを通して応答をテストできます。']
        : ['세션 인증, 소셜 로그인과 타입이 있는 인가 정책을 제공합니다. go test로 실제 라우트를 호출하고 결과를 확인합니다.', 'セッション認証、ソーシャルログイン、型付きの認可ポリシーを利用できます。go test から実際のルートを呼び出して結果を検証します。'],
      examples: [rust
        ? {file: 'tests/feature.rs', code: '#[laravel::test]\nasync fn home_is_available(app: Application) {\n    app.get("/").await.assert_ok();\n}'}
        : {file: 'tests/home_test.go', code: 'func TestHome(t *testing.T) {\n    client := tests.New(t)\n    client.Get("/").AssertOK()\n}'}],
      resources: [rust ? doc('유효성 검사', 'バリデーション', 'validation') : doc('인가', '認可', 'authorization'), doc('테스트', 'テスト', 'testing')],
    },
    {
      id: 'agents', label: ['에이전트', 'エージェント'], title: ['프로젝트에 맞는 지침과 문서.', 'プロジェクトに合った指示とドキュメント。'],
      description: ['새 프로젝트에 에이전트용 지침과 스킬이 들어 있습니다. 모델, 라우트, 인증과 테스트를 구현할 때 사용 중인 프레임워크 버전의 문서를 참조할 수 있습니다.', '新規プロジェクトにはエージェント向けの指示とスキルが含まれます。モデル、ルート、認証、テストの実装時に、利用中のバージョンに対応するドキュメントを参照できます。'],
      examples: [{file: 'example-app/', code: 'AGENTS.md\nCLAUDE.md\n.agents/\n└── skills/'}],
      resources: [doc('개발 도구', '開発ツール', 'development#project-instructions-and-skills')],
    },
  ];
  parts.splice(rust ? 4 : 2, 0, concurrency);
  return parts;
}

export const rust: Product = {
  name: 'Laravel Rust', title: ['Rust로 다시 쓴 Laravel.', 'Rust で生まれ変わった Laravel。'],
  description: ['차세대 애플리케이션을 위한 풀스택 Rust 프레임워크입니다.\n타입을 갖춘 모델과 큐, 중단 후에도 재개되는 워크플로를 기본 제공합니다.\n컴파일 시점에 타입 안전성을 검사합니다. 완성된 앱은', '次世代のアプリケーション向けのフルスタック Rust フレームワーク。\n型付きモデル、キュー、中断後も再開できるワークフローを標準で提供します。\nコンパイル時に型の安全性を検査し、完成したアプリは'],
  introduction: ['필요한 기능을 하나의 프레임워크에.', '開発に必要な機能をひとつに。'],
  summary: ['라우팅, 모델, 큐, 인증과 Inertia를 Rust의 타입 시스템과 비동기 런타임 위에서 함께 사용하세요.', 'ルーティング、モデル、キュー、認証、Inertia を、Rust の型システムと非同期ランタイムで利用できます。'],
  sections: sections('rust'),
};

export const go: Product = {
  name: 'Laravel Go', title: ['Laravel, 이제 Go로.', 'Laravel を、Go で。'],
  description: ['차세대 애플리케이션을 위한 풀스택 Go 프레임워크입니다.\n높은 처리량과 빠른 컴파일, 간결하고 Go다운 문법을 갖췄습니다.\n타입이 있는 모델, 큐, 지속성 워크플로와 Inertia를 제공하며, 완성된 앱은', '次世代のアプリケーション向けのフルスタック Go フレームワーク。\n高い処理性能と高速なコンパイル、Go らしい簡潔な構文を備えています。\n型付きモデル、キュー、永続ワークフロー、Inertia を使い、完成したアプリは'],
  introduction: ['Go의 방식으로 쓰는 풀스택 프레임워크.', 'Go らしく書けるフルスタックフレームワーク。'],
  summary: ['표준 라이브러리를 기반으로 라우팅, 모델, 큐, 인증부터 프런트엔드까지 일관된 규칙을 제공합니다.', '標準ライブラリを基盤に、ルーティング、モデル、キュー、認証からフロントエンドまで一貫した規約で開発できます。'],
  sections: sections('go'),
};
