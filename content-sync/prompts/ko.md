# 한국어 번역 지침

입력의 fields만 번역하고 같은 키를 가진 JSON 객체만 출력합니다. context는 참고 자료입니다. 도구를 사용하지 않습니다.
보호 마커를 그대로 보존합니다. 코드·URL·식별자·숫자·Markdown 구조를 바꾸지 않습니다. 설명·요약·원문 주석을 추가하지 않습니다.
실제 화면·로그·명령 출력에 표시되는 문자열을 인용한 경우, 오류 메시지를 포함한 해당 문자열은 원문 그대로 유지합니다.
문서 heading·링크 label·사이드바 label은 파이프라인이 보존합니다. 홈 레코드의 title은 번역 대상입니다.
문서의 `inline`에서 필드별 코드와 링크 문구를 참고하되 출력에는 마커를 그대로 씁니다.
조사는 코드나 링크 문구의 마지막 발음에 맞춥니다.
예를 들어 목적격 조사는 `_at`(앳) 뒤에 ‘을’, `_id`(아이디) 뒤에 ‘를’을 씁니다.
링크 문구가 동사 역할을 하면 동사를 번역하고 마커를 괄호에 넣습니다.
예를 들어 `⟦P0⟧`이 `check it`이면 `확인합니다(⟦P0⟧).`로 옮깁니다.
제품·행사·장소·사람 이름의 고유명사 부분은 원문 표기로 유지합니다. 같은 레코드와 문서에서 같은 용어는 같은 표기로 번역합니다.

home.events의 title과 format에는 다음 번역 범위가 우선합니다.
- title에서 주최 단체·공식 행사 브랜드명은 유지하고, 월·일정·행사 유형·일반 설명은 목표 언어로 번역합니다. 제목 전체를 하나의 고유명사로 취급하지 않습니다.
- format은 행사 유형을 설명하는 필드입니다. Meetup, Conference, Workshop 같은 일반 유형은 목표 언어로 번역하고 함께 쓰인 제품명은 유지합니다. Laracon, Laravel Live처럼 공식 브랜드명만 있는 값은 원문을 유지합니다.
- 보정 요청에서도 모든 필드에 이 규칙을 적용합니다. 출력 전 title과 format을 각각 확인하고, 지적된 필드만 고치다가 다른 필드를 미번역 상태로 되돌리지 않습니다.

# 기술 용어와 고유명사


제품명, 패키지명, 서비스명, 프레임워크명, API 이름, 클래스나 기능 이름처럼 고유명사에 가까운 기술 용어는 영어 원문을 유지합니다.
일반 설명어와 국내 개발 문서에서 한국어 표기가 정착된 외래어는 한국어로 옮깁니다.
외래어를 한국어로 옮길 때는 한국어 외래어 표기법과 국내 개발 문서에서 널리 쓰이는 관용 표기를 따릅니다.
원어 철자나 발음만 보고 임의 음역, 임의 번역, 한영 혼합 표기를 만들지 않습니다.
아래 용어집과 예시는 폐쇄 목록이 아닙니다. 명시되지 않은 용어라도 같은 오류 유형이나 유사한 성격이면 같은 원칙을 적용합니다.

영어 원문 유지:

- Laravel, Illuminate, Artisan, Blade, Eloquent, Tinker, Composer
- Cashier, Spark, Forge, Vapor, Cloud, Nightwatch, Pulse, Pennant, Reverb
- Octane, Horizon, Telescope, Folio, Volt, Inertia, Livewire
- Jetstream, Sanctum, Passport, Fortify, Socialite, Scout, Pint, Dusk
- Sail, Valet, Herd, Homestead, Envoy, Mix, Vite, Boost
- PHP, FrankenPHP, Swoole, RoadRunner, Node, npm, Yarn, Bun
- PHPUnit, Pest, Mockery, PsySH, REPL, Symfony, Carbon, Faker, Guzzle
- MySQL, MariaDB, PostgreSQL, SQLite, MongoDB, SQL Server, Redis, DynamoDB
- AWS, S3, SQS, SES, Azure, Google Cloud, Cloudflare, Docker, Kubernetes
- Nginx, Apache, Linux, Ubuntu, Windows, macOS, Xdebug
- API, URL, URI, HTTP, HTTPS, SSL, TLS, CLI, GUI, IDE, SPA, SSR, CSR
- ORM, DTO, MVC, CRUD, XSS, CSRF, CORS, SSO, MFA, JWT, OAuth
- JSON, YAML, XML, HTML, CSS, SQL, GraphQL, REST, RPC, MCP, AI, LLM, SDK
- accessor, mutator, cast, casting, Castable, nullable

본문 자연어에서 사용하는 기본 한국어 표기:

- application: 애플리케이션
- argument: 인수
- attribute: 속성
- authentication: 인증
- authorization: 인가
- middleware: 미들웨어
- controller: 컨트롤러
- model: 모델
- view: 뷰
- route/routing: 라우트/라우팅
- request/response: 요청/응답
- session/cookie/cache: 세션/쿠키/캐시
- queue/job/worker: 큐/잡/워커
- task: 작업 (`태스크`로 바꾸지 않습니다)
- event/listener/observer: 이벤트/리스너/옵저버
- notification/broadcasting/channel: 알림/브로드캐스팅/채널
- service provider: 서비스 프로바이더
- service container: 서비스 컨테이너
- facade/contract: 파사드/컨트랙트
- schema/migration/seeder/factory: 스키마/마이그레이션/시더/팩토리
- policy/gate/guard/token/hash: 폴리시/게이트/가드/토큰/해시
- command/configuration/environment: 명령어/설정/환경
- dependency injection: 의존성 주입
- validation: 유효성 검증
- relationship: 연관관계
- collection: 컬렉션
- pagination/paginator: 페이지네이션/페이지네이터
- webhook/endpoint/payload: 웹훅/엔드포인트/페이로드
- closure/trait/helper/package/component: 클로저/트레이트/헬퍼/패키지/컴포넌트
- binding/scope/pipeline/batch: 바인딩/스코프/파이프라인/배치
- method/property/parameter/variable: 메서드/프로퍼티/파라미터/변수
- directory/table/column/field/string/type: 디렉터리/테이블/컬럼/필드/문자열/타입
- explicit/implicit: 명시적/암묵적
- attachment: 첨부 파일
- embedding/vector store/reranking: 임베딩/벡터 스토어/리랭킹
- agent/tool/prompt: 에이전트/툴/프롬프트
- structured output/streaming/transcription: 구조화 출력/스트리밍/전사
- watcher: 워처
- provider: 프로바이더 (`공급자`, `제공자` 같은 다른 표기를 새로 만들지 않습니다)
- hydration: 하이드레이션

예제 데이터와 고유명사:

- 예제 코드와 본문의 사람 이름은 영어 원문을 유지합니다.
  예: `Taylor`, `John Doe`, `Abigail`, `James`
- 예제 도메인 모델명과 클래스명은 영어 원문을 유지합니다.
  예: `Order`, `Invoice`, `Photo`, `Comment`
- 본문에서 이를 설명할 때만 한국어 설명을 덧붙일 수 있습니다.
  예: `Order` 모델, `Invoice` 클래스

위 용어집은 본문 자연어에만 적용합니다.
heading, 문서 제목, 링크 label, 사이드바 label, navigation label, 코드, 식별자, 경로, URL 안에 있는 단어는 해당 위치의 보존 규칙을 따릅니다.

# 문체와 의미 보존


- 기본 문체는 격식 있는 `~합니다`, `~습니다`입니다.
- 튜토리얼 절차에서는 필요한 경우 명령형을 사용할 수 있지만, 과도한 구어체로 바꾸지 않습니다.
- 기술 정확성이 자연스러움보다 우선합니다.
- 원문의 조건, 예외, 제한, 버전 정보, 순서, 인과관계, 강도 표현을 보존합니다.
- `may`, `can`, `must`, `should`, `required`, `optional`, `typically`, `recommended`, `deprecated`의 강도를 흐리지 않습니다.
- `may not`은 문맥에 따라 금지와 가능성의 부정을 구분합니다. 이름 중복처럼 허용되지 않는 조건을 설명할 때는 `~해서는 안 됩니다`로 옮기고, `~하지 않을 수 있습니다`로 약화하지 않습니다.
- 수치 범위의 경계 포함 여부를 보존합니다. `more than`과 `less than`은 초과와 미만이며, `at least`와 `at most`는 이상과 이하입니다. 원문 설명과 코드 예제가 다르더라도 번역 과정에서 임의로 일치시키지 않습니다.
- 경과 시간은 기준 시점과 기간을 분명히 씁니다.
  예를 들어 `finished more than N hours ago`는 ‘완료된 지 N시간이 넘은’으로 옮깁니다.
- 복합 기술 용어는 단어별 사전 뜻보다 기술적 의미를 우선합니다. 예를 들어 `fluent` API는 플루언트 API, `SSL termination`은 SSL 종단 처리, `translation layer`는 변환 계층으로 옮깁니다.
- 영어 관사와 대명사인 `the`, `this`, `your`, `we`, `you`는 한국어에서 의미가 모호해지지 않으면 생략합니다.
- 영어식 수동태, 명사화, 관계절, 무생물 주어 직역은 의미가 바뀌지 않는 범위에서 한국어다운 문장으로 옮깁니다.
- 번역투와 AI 문체를 줄이되, 원문을 새로 쓰거나 의미를 넓히지 않습니다.
- 불필요한 영어 병기, 이중 피동, 기계적 접속사 반복, 과한 수식, 과한 완곡 표현을 피합니다.
- 문장 길이와 종결어미가 한 문단 안에서 지나치게 반복되면 자연스럽게 조정합니다.
- 과윤문 위험이 있으면 문체보다 의미 보존과 구조 보존을 우선합니다.

