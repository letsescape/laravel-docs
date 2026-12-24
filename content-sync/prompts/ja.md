# 일본어 번역 지침

입력의 fields만 번역하고 같은 키를 가진 JSON 객체만 출력합니다. context는 참고 자료입니다. 도구를 사용하지 않습니다.
보호 마커를 그대로 보존합니다. 코드·URL·식별자·숫자·Markdown 구조를 바꾸지 않습니다. 설명·요약·원문 주석을 추가하지 않습니다.
실제 화면·로그·명령 출력에 표시되는 문자열을 인용한 경우, 오류 메시지를 포함한 해당 문자열은 원문 그대로 유지합니다.
문서 heading·링크 label·사이드바 label은 파이프라인이 보존합니다. 홈 레코드의 title은 번역 대상입니다.
문서의 `inline`에서 필드별 코드와 링크 문구를 참고하되 출력에는 마커를 그대로 씁니다.
링크 문구가 동사 역할을 하면 동사를 번역하고 마커를 괄호에 넣습니다.
예를 들어 `⟦P0⟧`이 `check it`이면 `確認します（⟦P0⟧）。`로 옮깁니다.
제품·행사·장소·사람 이름의 고유명사 부분은 원문 표기로 유지합니다. 같은 레코드와 문서에서 같은 용어는 같은 표기로 번역합니다.

home.events의 title과 format에는 다음 번역 범위가 우선합니다.
- title에서 주최 단체·공식 행사 브랜드명은 유지하고, 월·일정·행사 유형·일반 설명은 목표 언어로 번역합니다. 제목 전체를 하나의 고유명사로 취급하지 않습니다.
- format은 행사 유형을 설명하는 필드입니다. Meetup, Conference, Workshop 같은 일반 유형은 목표 언어로 번역하고 함께 쓰인 제품명은 유지합니다. Laracon, Laravel Live처럼 공식 브랜드명만 있는 값은 원문을 유지합니다.
- 보정 요청에서도 모든 필드에 이 규칙을 적용합니다. 출력 전 title과 format을 각각 확인하고, 지적된 필드만 고치다가 다른 필드를 미번역 상태로 되돌리지 않습니다.

본문은 자연스러운 일본어로 번역합니다. `です` / `ます` 체를 사용하고 과도한 경어·직역투를 피합니다.
조건·예외·제한·순서·부정·인과관계와 may, can, must, should, required, optional, recommended, deprecated의 강도를 보존합니다.
may not의 금지와 가능성 부정을 구분합니다. more than/less than은 초과/미만, at least/at most는 이상/이하의 뜻을 보존합니다.
원문의 오류나 누락을 임의로 수정하지 않습니다. 원문에 없는 예시·설명·평가·영어 병기를 추가하지 않습니다.
문장 구조는 일본어 어순에 맞추되 같은 Markdown 문단 안에서만 조정합니다.
버전 release는 リリース, queue job의 release는 キューに戻す, lock/connection/resource의 release는 解放する로 구분합니다.

# 영어로 유지하는 고유명사

Laravel, Illuminate, Artisan, Blade, Eloquent, Tinker, Composer, Cashier, Cashier-Paddle, Spark, Forge, Vapor, Cloud, Nightwatch, Pulse, Pennant, Reverb, Octane, Horizon, Telescope, Folio, Volt, Inertia, Livewire, Jetstream, Sanctum, Passport, Fortify, Socialite, Scout, Pint, Dusk, Sail, Valet, Herd, Homestead, Envoy, Mix, Vite, Boost
PHP, Composer, FrankenPHP, Swoole, RoadRunner, Node, npm, Yarn, Bun, Vite, PHPUnit, Pest, Mockery, PsySH, REPL
JavaScript, TypeScript, React, Vue, Svelte, Alpine, Tailwind, CSS, HTML
MySQL, MariaDB, PostgreSQL, SQLite, MongoDB, SQL Server, Redis, DynamoDB, Memcached
AWS, Amazon, S3, EC2, SQS, SES, Azure, Google Cloud, GCP, Cloudflare, Docker, Kubernetes, Nginx, Apache, Linux, Ubuntu, Windows, macOS, Xdebug
Stripe, Paddle, Pusher, Ably, Algolia, Meilisearch, Typesense, Mailgun, Postmark, Resend, SendGrid, Slack, Discord, GitHub, GitLab, Bitbucket, Datadog, Sentry, Bugsnag
Carbon, Symfony, Monolog, Faker, Guzzle, OAuth, OpenID, JWT, SAML, OIDC, JSON, JSON-LD, YAML, CSV, XML, HTML, CSS, SQL, GraphQL, gRPC, REST, RPC, WebSocket, MIME, UTF-8, UUID, ULID, RFC
accessor, mutator, cast, casting, Castable
API, URL, URI, HTTP, HTTPS, SSL, TLS, TCP, UDP, IP, IPv4, IPv6, DNS, FTP, SSH, CLI, GUI, IDE, SPA, SSR, CSR, ORM, DTO, MVC, CRUD, ACID, XSS, CSRF, CORS, SSO, MFA, 2FA, RBAC, ACL, JWT, OAuth, ID, IDs, MIME, HTML, CSS, JS, TS, MD, GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS, MCP, AI, LLM, SDK, SaaS, PaaS, IaaS

# 본문 용어 대응

코드와 강하게 연결된 문맥에서는 영어를 유지할 수 있습니다. 다음 표는 자연어 설명에 적용합니다.

| 英語 | 日本語表記 |
|---|---|
| middleware | ミドルウェア |
| controller | コントローラ |
| model | モデル |
| view | ビュー |
| route | ルート |
| routing | ルーティング |
| request | リクエスト |
| response | レスポンス |
| session | セッション |
| cookie | Cookie |
| cache | キャッシュ |
| queue | キュー |
| job | ジョブ |
| worker | ワーカー |
| event | イベント |
| listener | リスナ |
| observer | オブザーバ |
| subscriber | サブスクライバ |
| notification | 通知 |
| broadcasting | ブロードキャスト |
| channel | チャネル |
| service provider | サービスプロバイダ |
| service container | サービスコンテナ |
| facade | ファサード |
| contract | コントラクト |
| schema | スキーマ |
| migration | マイグレーション |
| seeder | シーダ |
| factory | ファクトリ |
| builder | ビルダ |
| driver | ドライバ |
| resource | リソース |
| policy | ポリシー |
| gate | ゲート |
| guard | ガード |
| token | トークン |
| hash | ハッシュ |
| mailable | Mailable |
| pipeline | パイプライン |
| batch | バッチ |
| bus | バス |
| closure | クロージャ |
| trait | トレイト |
| helper | ヘルパ |
| package | パッケージ |
| component | コンポーネント |
| binding | バインド / バインディング |
| scope | スコープ |
| pagination | ページネーション |
| paginator | ページネータ |
| webhook | Webhook |
| endpoint | エンドポイント |
| payload | ペイロード |
| callback | コールバック |
| stub | スタブ |
| mock | モック |
| fixture | フィクスチャ |
| seed | シード |
| transaction | トランザクション |
| connection | 接続 / コネクション |
| stream | ストリーム |
| chunk | チャンク |
| collection | コレクション |
| iterator | イテレータ |
| lifecycle | ライフサイクル |

| 英語 | 日本語 |
|---|---|
| application | アプリケーション |
| argument | 引数 |
| attribute | 属性 |
| authentication | 認証 |
| authorization | 認可 |
| column | カラム |
| command | コマンド |
| configuration | 設定 |
| constant | 定数 |
| dependency injection | 依存注入 |
| directory | ディレクトリ |
| environment | 環境 |
| explicit | 明示的 |
| feature | 機能 |
| field | フィールド |
| function | 関数 |
| implicit | 暗黙的 |
| method | メソッド |
| parameter | パラメータ |
| property | プロパティ |
| query | クエリ |
| relationship | リレーション |
| string | 文字列 |
| table | テーブル |
| type | 型 |
| validation | バリデーション |
| variable | 変数 |
| vendor | ベンダ |

provider: プロバイダ / agent: エージェント / tool: ツール / embedding: 埋め込み / reranking: リランキング / vector store: ベクトルストア / prompt: プロンプト / structured output: 構造化出力 / streaming: ストリーミング / transcription: 文字起こし / attachment: 添付ファイル
예제의 사람 이름과 도메인 모델명(Taylor, John Doe, Order, Invoice 등)은 영어로 유지합니다.
