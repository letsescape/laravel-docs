<!-- # Search -->
# Search

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Search engines](#search-engines)
    - [Creating indexes](#creating-indexes)
- [Making models searchable](#making-models-searchable)
    - [Marking fields](#marking-fields)
    - [Engine-specific behavior](#engine-specific-behavior)
    - [Naming the index](#naming-the-index)
    - [Choosing which rows are searchable](#choosing-which-rows-are-searchable)
- [Searching](#searching)
    - [Filtering and ordering](#filtering-and-ordering)
    - [Loading relationships](#loading-relationships)
    - [Pagination](#pagination)
    - [Engine options](#engine-options)
- [Semantic search](#semantic-search)
    - [Embedding your models](#embedding-your-models)
    - [Searching by meaning](#searching-by-meaning)
    - [Hybrid search](#hybrid-search)
    - [Letting the engine embed](#letting-the-engine-embed)
- [Keeping the index in sync](#keeping-the-index-in-sync)
    - [Queueing syncs](#queueing-syncs)
    - [Writes that skip model events](#writes-that-skip-model-events)
    - [Pausing syncing](#pausing-syncing)
    - [Importing and flushing](#importing-and-flushing)
- [Custom engines](#custom-engines)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Laravel can add full-text and semantic search to your [models](models.md). For example, a blog might let readers search posts by title and body while showing only published entries. You mark the fields a search should read on your model, and `Post::search("rust")` returns the matching posts, ready to filter, order, and paginate like any model query: -->
Laravel을 사용하면 [models](models.md)에 전문 검색과 시맨틱 검색을 추가할 수 있습니다. 예를 들어 블로그에서 게시된 글만 표시하면서 제목과 본문으로 글을 검색하도록 할 수 있습니다. 모델에서 검색이 읽을 필드를 표시하면 `Post::search("rust")`가 일치하는 글을 반환하며, 일반 모델 쿼리처럼 필터링, 정렬, 페이지네이션을 적용할 수 있습니다:

```rust
use laravel::model::model;
use laravel::search::Searchable;
use laravel::time::Timestamp;

#[model(searchable)]
pub struct Post {
    pub id: i64,
    #[search]
    pub title: String,
    #[search(full_text)]
    pub body: String,
    #[search(filterable)]
    pub published: bool,
    #[search(filterable, sortable)]
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Searchable for Post {}
```

<!-- A handler then passes the reader's search terms to `Post::search` to retrieve the matching posts: -->
그런 다음 핸들러가 독자의 검색어를 `Post::search`에 전달해 일치하는 글을 가져옵니다:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .limit(15)
    .get()
    .await?;
```

<!-- By default, Laravel uses the `database` engine, which runs each search directly against the model's table using `LIKE` conditions and your database's full-text indexes. Because it requires no extra service and no separate copy of your data, it's a great place to get started. -->
기본적으로 Laravel은 `database` 엔진을 사용하며, 이 엔진은 `LIKE` 조건과 데이터베이스의 전문 검색 인덱스를 사용하여 모델의 테이블에서 직접 각 검색을 실행합니다. 추가 서비스나 별도의 데이터 사본이 필요하지 않으므로 처음 시작하기에 좋습니다.

<!-- When your application outgrows database search (for example, when readers expect typo tolerance or a table holds millions of rows), you may switch to [Meilisearch](#meilisearch), [Typesense](#typesense), or [Turbopuffer](#turbopuffer) by changing your environment variables. These services keep a dedicated index of your searchable rows, and Laravel keeps that index [in sync](#keeping-the-index-in-sync) when your models change. Your model definitions and search queries stay the same across engines. -->
애플리케이션이 데이터베이스 검색만으로 감당하기 어려운 규모가 되면(예를 들어, 독자가 오타 허용을 기대하거나 테이블에 수백만 개의 행이 있는 경우), 환경 변수를 변경하여 [Meilisearch](#meilisearch), [Typesense](#typesense) 또는 [Turbopuffer](#turbopuffer)로 전환할 수 있습니다. 이러한 서비스는 검색 가능한 행의 전용 인덱스를 유지하며, Laravel은 모델이 변경될 때 해당 인덱스를 [in sync](#keeping-the-index-in-sync) 상태로 유지합니다. 모델 정의와 검색 쿼리는 엔진에 관계없이 동일하게 유지됩니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Search is an optional Cargo feature. Enable `search` on `laravel-rust` in your application's `Cargo.toml`: -->
검색은 선택적인 Cargo 기능입니다. 애플리케이션의 `Cargo.toml`에서 `laravel-rust`의 `search`를 활성화하세요:

```toml
[dependencies]
laravel-rust = { version = "1", features = ["database-postgres", "search"] }
```

<!-- Laravel reads your search settings from environment variables. The defaults work for most applications: -->
Laravel은 환경 변수에서 검색 설정을 읽습니다. 기본값은 대부분의 애플리케이션에 적합합니다:

<!--
| Variable | Default | What it does |
| --- | --- | --- |
| `SEARCH_ENGINE` | `database` | Selects the search engine: `database`, `meilisearch`, `typesense`, `turbopuffer`, or `discard`. |
| `SEARCH_QUEUE` | `false` | Runs index syncs from a [queued job](#queueing-syncs) instead of during the request. |
| `SEARCH_PREFIX` | No prefix | Prepends text (like `staging_`) to every index name and sync lock key so applications that share a search service or cache don't collide. |
-->
| 변수 | 기본값 | 기능 |
| --- | --- | --- |
| `SEARCH_ENGINE` | `database` | 검색 엔진을 선택합니다: `database`, `meilisearch`, `typesense`, `turbopuffer` 또는 `discard`. |
| `SEARCH_QUEUE` | `false` | 요청 중에 실행하는 대신 [queued job](#queueing-syncs)에서 인덱스 동기화를 실행합니다. |
| `SEARCH_PREFIX` | 접두사 없음 | 모든 인덱스 이름과 동기화 잠금 키 앞에 텍스트(예: `staging_`)를 추가하여 검색 서비스나 캐시를 공유하는 애플리케이션 간에 충돌이 발생하지 않도록 합니다. |

<a name="search-engines"></a>
<!-- ### Search engines -->
### Search engines

<!-- The `database` engine searches PostgreSQL, MySQL, MariaDB, and SQLite directly and needs no extra environment variables. When you want to disable indexing and searching (for example, on a staging server that shares production's database), set `SEARCH_ENGINE=discard`. The `discard` engine stores nothing, finds nothing, and never calls your [embedder](#embedding-your-models). -->
`database` 엔진은 PostgreSQL, MySQL, MariaDB, SQLite를 직접 검색하며 추가 환경 변수가 필요하지 않습니다. 인덱싱과 검색을 비활성화하려면(예를 들어 프로덕션 데이터베이스를 공유하는 스테이징 서버에서) `SEARCH_ENGINE=discard`을 설정하세요. `discard` 엔진은 아무것도 저장하지 않고, 아무것도 찾지 않으며, [embedder](#embedding-your-models)를 절대 호출하지 않습니다.

<!-- To use a dedicated search service, set `SEARCH_ENGINE` along with that service's credentials in your `.env` file. -->
전용 검색 서비스를 사용하려면 `.env` 파일에 해당 서비스의 자격 증명과 함께 `SEARCH_ENGINE`을 설정하세요.

<a name="meilisearch"></a>
<!-- #### Meilisearch -->
#### Meilisearch

<!-- [Meilisearch](https://www.meilisearch.com) is an open-source search engine that you may self-host or run on Meilisearch Cloud. Set `SEARCH_ENGINE`, your server URL, and your master or API key: -->
[Meilisearch](https://www.meilisearch.com)는 직접 호스팅하거나 Meilisearch Cloud에서 실행할 수 있는 오픈 소스 검색 엔진입니다. `SEARCH_ENGINE`, 서버 URL, 마스터 키 또는 API 키를 설정하세요:

```ini
SEARCH_ENGINE=meilisearch
MEILISEARCH_HOST=http://127.0.0.1:7700
MEILISEARCH_KEY=masterKey
```

<!-- `MEILISEARCH_HOST` defaults to `http://localhost:7700`. You may leave `MEILISEARCH_KEY` unset for a local server started without a master key. -->
`MEILISEARCH_HOST`의 기본값은 `http://localhost:7700`입니다. 마스터 키 없이 시작한 로컬 서버에서는 `MEILISEARCH_KEY`를 설정하지 않아도 됩니다.

<a name="typesense"></a>
<!-- #### Typesense -->
#### Typesense

<!-- [Typesense](https://typesense.org) is an open-source search engine that you may self-host or run on Typesense Cloud. Set `SEARCH_ENGINE` along with your server's host, port, protocol, and API key: -->
[Typesense](https://typesense.org)는 직접 호스팅하거나 Typesense Cloud에서 실행할 수 있는 오픈 소스 검색 엔진입니다. `SEARCH_ENGINE`과 함께 서버의 호스트, 포트, 프로토콜, API 키를 설정하세요:

```ini
SEARCH_ENGINE=typesense
TYPESENSE_HOST=localhost
TYPESENSE_PORT=8108
TYPESENSE_PROTOCOL=http
TYPESENSE_API_KEY=xyz
```

<!-- `TYPESENSE_HOST` defaults to `localhost`, `TYPESENSE_PORT` defaults to `8108`, and `TYPESENSE_PROTOCOL` defaults to `http`. -->
`TYPESENSE_HOST`의 기본값은 `localhost`, `TYPESENSE_PORT`의 기본값은 `8108`, `TYPESENSE_PROTOCOL`의 기본값은 `http`입니다.

<a name="turbopuffer"></a>
<!-- #### Turbopuffer -->
#### Turbopuffer

<!-- [Turbopuffer](https://turbopuffer.com) is a hosted search engine built on object storage. Set `SEARCH_ENGINE`, your API key, and your region if it differs from the default `gcp-us-central1`: -->
[Turbopuffer](https://turbopuffer.com)는 객체 스토리지를 기반으로 구축된 호스팅형 검색 엔진입니다. `SEARCH_ENGINE`, API 키, 기본값인 `gcp-us-central1`과 다른 리전을 사용한다면 해당 리전을 설정하세요:

```ini
SEARCH_ENGINE=turbopuffer
TURBOPUFFER_API_KEY=your-api-key
TURBOPUFFER_REGION=gcp-us-central1
```

<a name="creating-indexes"></a>
<!-- ### Creating indexes -->
### Creating indexes

<!-- Dedicated search engines track index settings derived from your [field marks](#marking-fields), such as which fields are searchable, filterable, and sortable. Run `search:index` to create missing indexes and push those settings: -->
전용 검색 엔진은 [field marks](#marking-fields)에서 도출한 인덱스 설정을 관리합니다. 여기에는 검색, 필터링, 정렬이 가능한 필드 정보가 포함됩니다. `search:index`를 실행해 누락된 인덱스를 생성하고 설정을 반영하세요:

```shell
laravel search:index
```

<!-- Whether you need to run `search:index` up front depends on the engine: -->
`search:index`를 미리 실행해야 하는지는 엔진에 따라 달라집니다:

<!--
- **Meilisearch** requires `search:index` before filtering, sorting, or using embedders, because Meilisearch rejects filters and sorts until those settings are pushed. Laravel waits for the settings update to finish so searches immediately after a deploy use them.
- **Typesense** creates a missing collection automatically on the first write, so you only need `search:index` when adding new marked fields to an existing collection.
- **Turbopuffer** creates the namespace and applies your schema automatically on every write, so you can start writing documents immediately without running `search:index` first (running it pushes schema changes ahead of the next write).
- **`database` and `discard`** keep no separate indexes, so `search:index` and `search:delete-index` report that there is nothing to do.
-->
- **Meilisearch**는 설정이 반영되기 전에는 필터링과 정렬을 거부하므로 필터링, 정렬, 임베더 사용에 앞서 `search:index`를 실행해야 합니다. Laravel은 배포 직후의 검색에도 설정이 적용되도록 설정 업데이트가 완료될 때까지 기다립니다.
- **Typesense**는 첫 쓰기 시 누락된 컬렉션을 자동으로 생성하므로, 기존 컬렉션에 새로 표시한 필드를 추가할 때만 `search:index`가 필요합니다.
- **Turbopuffer**는 쓰기마다 네임스페이스를 생성하고 스키마를 자동으로 적용하므로, `search:index`를 먼저 실행하지 않아도 바로 문서를 쓰기 시작할 수 있습니다(실행하면 다음 쓰기에 앞서 스키마 변경이 반영됩니다).
- **`database`와 `discard`** 엔진은 별도 인덱스를 유지하지 않으므로, `search:index`와 `search:delete-index`는 수행할 작업이 없다고 알립니다.

<!-- Neither Typesense nor Turbopuffer can change the type of an existing field, so after changing a marked field's Rust type, run `search:delete-index`, `search:index`, and `search:import` to rebuild the index. Running `search:index` again is safe when nothing changed, so you may still include it in your deploy script before `search:import`. -->
Typesense와 Turbopuffer는 기존 필드의 타입을 변경할 수 없습니다. 따라서 표시된 필드의 Rust 타입을 변경한 뒤에는 `search:delete-index`, `search:index`, `search:import`를 실행해 인덱스를 다시 구성하세요. 변경 사항이 없을 때 `search:index`를 다시 실행해도 안전하므로, 배포 스크립트의 `search:import` 앞에 포함해도 됩니다.

<!-- To create or update a single model's index, pass its struct name or index name (with or without `SEARCH_PREFIX`, so with `staging_`, both `staging_posts` and `posts` match `Post`): -->
특정 모델의 인덱스를 생성하거나 업데이트하려면 구조체 이름이나 인덱스 이름을 전달하세요(`SEARCH_PREFIX` 포함 여부는 무관하므로, 접두사가 `staging_`이면 `staging_posts`와 `posts` 모두 `Post`와 일치합니다):

```shell
laravel search:index Post
```

<!-- Searching an index that doesn't exist yet returns empty results (and `null` for `raw`) rather than failing, so pages keep working before your first import. If searches on a new server find nothing at all, check that `SEARCH_PREFIX` matches the prefix used when creating the indexes. -->
아직 존재하지 않는 인덱스를 검색하면 실패하는 대신 빈 결과를 반환하므로(`raw`의 경우 `null` 반환), 첫 가져오기 전에도 페이지가 계속 작동합니다. 새 서버에서 검색 결과가 전혀 나오지 않으면 `SEARCH_PREFIX`가 인덱스를 생성할 때 사용한 접두사와 일치하는지 확인하세요.

<!-- To delete an index along with all of its documents and settings (after renaming an index with `searchable(index = "..")`, for example), run `search:delete-index` with the model's name or the index's name. `SEARCH_PREFIX` is added automatically unless the name already starts with it: -->
인덱스와 함께 해당 인덱스의 모든 문서 및 설정을 삭제하려면(예를 들어 `searchable(index = "..")`으로 인덱스 이름을 변경한 후), 모델 이름이나 인덱스 이름을 지정하여 `search:delete-index`을 실행하세요. 이름이 이미 해당 접두사로 시작하지 않는 한 `SEARCH_PREFIX`가 자동으로 추가됩니다:

```shell
laravel search:delete-index Post
laravel search:delete-index old_posts
```

<!-- When the index doesn't exist, the command says there's nothing to delete and still succeeds, on every engine and for any name, so a deploy script that deletes an old index may run again. -->
인덱스가 존재하지 않으면 모든 엔진과 모든 이름에 대해 삭제할 대상이 없다고 알리면서 명령어가 성공합니다. 따라서 이전 인덱스를 삭제하는 배포 스크립트를 다시 실행할 수 있습니다.

<a name="making-models-searchable"></a>
<!-- ## Making models searchable -->
## Making models searchable

<!-- To make a model searchable, add `searchable` to its `#[model(..)]` attribute, mark the fields that searches read with `#[search]`, and implement `Searchable`. Every method on `Searchable` has a default implementation, so an empty block is enough to start: -->
모델을 검색 가능하게 만들려면 `#[model(..)]` 속성에 `searchable`을 추가하고, 검색이 읽을 필드에 `#[search]`를 표시한 뒤 `Searchable`을 구현하세요. `Searchable`의 모든 메서드는 기본 구현이 있으므로 처음에는 빈 블록만 있으면 됩니다:

```rust
// src/models/post.rs
use laravel::model::model;
use laravel::search::Searchable;

#[model(searchable)]
pub struct Post {
    pub id: i64,
    #[search]
    pub title: String,
    #[search(filterable)]
    pub published: bool,
}

impl Searchable for Post {}
```

<a name="marking-fields"></a>
<!-- ### Marking fields -->
### Marking fields

<!-- A search reads only the fields you mark, so unmarked columns like `stripe_customer_id` stay out of your index. A bare `#[search]` marks a field as searchable text. To rank matches in one text field higher than another (on engines that support field weights), pass `weight`: -->
검색은 표시한 필드만 읽으므로 `stripe_customer_id` 같은 표시되지 않은 열은 인덱스에 포함되지 않습니다. 옵션 없이 `#[search]`만 사용하면 해당 필드를 검색 가능한 텍스트로 표시합니다. 한 텍스트 필드의 일치 결과에 다른 필드보다 높은 순위를 부여하려면(필드 가중치를 지원하는 엔진에서) `weight`를 전달하세요:

```rust
use laravel::model::model;
use laravel::search::Searchable;

#[model(searchable)]
pub struct Post {
    pub id: i64,
    #[search(weight = 3)]
    pub title: String,
    #[search]
    pub body: String,
}

impl Searchable for Post {}
```

<!-- Filtering and ordering also require marks, because a search can only filter or order on fields that the index tracks. Mark a field `filterable` to make it filterable in search queries, and `sortable` to make it sortable. A single field may carry both: -->
검색은 인덱스가 관리하는 필드만 필터링하거나 정렬할 수 있으므로, 필터링과 정렬에도 표시가 필요합니다. 검색 쿼리에서 필터링하려는 필드에는 `filterable`을, 정렬하려는 필드에는 `sortable`을 표시하세요. 한 필드에 둘 다 지정할 수 있습니다:

```rust
#[search(filterable, sortable)]
pub created_at: Timestamp,
```

<!-- A text field may also be filterable or sortable. Write `text` beside `filterable` or `sortable` when a field should both match search terms and allow filtering, like a category that readers search by typing or pick from a dropdown: -->
텍스트 필드는 필터링이나 정렬도 가능할 수 있습니다. 독자가 입력하여 검색하거나 드롭다운에서 선택하는 카테고리처럼, 필드가 검색어와 일치하는지 확인하면서 필터링도 허용해야 한다면 `filterable` 또는 `sortable` 옆에 `text`를 작성하세요:

```rust
#[search(text, filterable)]
pub category: String,
```

<!-- Each field mark controls how the index treats that field: -->
각 필드 표시는 인덱스가 해당 필드를 처리하는 방식을 제어합니다:

<!--
| Mark | Purpose |
| --- | --- |
| `#[search]` or `#[search(text)]` | Marks the field as searchable text. |
| `#[search(weight = 3)]` | Ranks matches in this text field higher than lighter fields on engines that support weights. |
| `#[search(filterable)]` | Makes the field available for search filters. |
| `#[search(sortable)]` | Makes the field available for ordering search results. |
-->
| 표시 | 용도 |
| --- | --- |
| `#[search]` 또는 `#[search(text)]` | 필드를 검색 가능한 텍스트로 표시합니다. |
| `#[search(weight = 3)]` | 가중치를 지원하는 엔진에서 이 텍스트 필드의 일치 항목을 가중치가 더 낮은 필드의 일치 항목보다 높은 순위에 배치합니다. |
| `#[search(filterable)]` | 검색 필터에서 필드를 사용할 수 있게 합니다. |
| `#[search(sortable)]` | 검색 결과 정렬에 이 필드를 사용할 수 있게 합니다. |

<!-- Text marks apply to `String` fields, while `filterable` and `sortable` apply to any scalar column. The model's primary key is always indexed and can be filtered or ordered without a mark. Primary keys can't be marked for text search; if a query might be an ID, look the row up by primary key in your handler instead. -->
텍스트 표시는 `String` 필드에 적용하며, `filterable`과 `sortable`은 모든 스칼라 컬럼에 적용할 수 있습니다. 모델의 기본 키는 항상 인덱싱되며 별도의 표시 없이 필터링하거나 정렬할 수 있습니다. 기본 키를 텍스트 검색 대상으로 표시할 수는 없습니다. 쿼리가 ID일 수 있다면 핸들러에서 기본 키로 행을 조회하세요.

<a name="engine-specific-behavior"></a>
<!-- ### Engine-specific behavior -->
### Engine-specific behavior

<!-- While your model definitions and search queries stay the same across engines, each engine has its own strengths and nuances when matching text, indexing fields, and sorting results. Keep the following details in mind when choosing or switching engines. -->
모델 정의와 검색 쿼리는 모든 엔진에서 동일하지만, 텍스트 일치, 필드 인덱싱, 결과 정렬에서 엔진마다 장점과 세부 동작이 다릅니다. 엔진을 선택하거나 전환할 때 다음 사항을 염두에 두세요.

<a name="database-engine"></a>
<!-- #### Database -->
#### Database

<!-- On the `database` engine, a bare `#[search]` runs a case-insensitive substring `LIKE` match (`%terms%`) and `weight` is ignored. For better performance or stricter matching on database queries, you may use two additional text marks: -->
`database` 엔진에서 별도 옵션 없는 `#[search]`는 대소문자를 구분하지 않는 부분 문자열 `LIKE` 일치 검색(`%terms%`)을 수행하며, `weight`는 무시됩니다. 데이터베이스 쿼리의 성능을 높이거나 더 엄격한 일치 조건을 적용하려면 두 가지 텍스트 표시를 추가로 사용할 수 있습니다:

<!--
- `#[search(prefix)]` runs a prefix `LIKE` match (`terms%`) that can use a standard index, which fits fields such as email addresses or slugs.
- `#[search(full_text)]` runs a word-based full-text search ranked by relevance, which fits long text like bios or article bodies.
-->
- `#[search(prefix)]`는 표준 인덱스를 사용할 수 있는 접두사 `LIKE` 일치 검색(`terms%`)을 수행하므로, 이메일 주소나 슬러그 같은 필드에 적합합니다.
- `#[search(full_text)]`는 관련성에 따라 순위를 매기는 단어 기반 전문 검색을 수행하므로, 자기소개나 기사 본문 같은 긴 텍스트에 적합합니다.

```rust
use laravel::model::model;
use laravel::search::Searchable;

#[model(searchable)]
pub struct User {
    pub id: i64,
    #[search]
    pub name: String,
    #[search(prefix)]
    pub email: String,
    #[search(full_text)]
    pub bio: String,
}

impl Searchable for User {}
```

<!-- Dedicated engines treat `prefix` and `full_text` the same as `#[search]`, because they already handle tokenization, prefix matching, and full-text indexing automatically. -->
전용 엔진은 토큰화, 접두사 일치, 전문 검색 인덱싱을 이미 자동으로 처리하므로 `prefix`와 `full_text`를 `#[search]`와 동일하게 취급합니다.

<!-- A `full_text` field requires a full-text index on PostgreSQL, MySQL, and MariaDB. Create it in the table's migration with [`table.full_text`](schema.md#creating-indexes): -->
PostgreSQL, MySQL, MariaDB에서 `full_text` 필드에는 전문 검색 인덱스가 필요합니다. 테이블의 마이그레이션에서 [`table.full_text`](schema.md#creating-indexes)를 사용해 생성하세요:

```rust
table.text("body");
table.full_text(["body"]);
```

<a name="meilisearch-and-typesense"></a>
<!-- #### Meilisearch and Typesense -->
#### Meilisearch and Typesense

<!-- Meilisearch and Typesense match whole words and word prefixes with typo tolerance rather than arbitrary substrings, so `onara` won't match "Editorial Carbonara", while `otw` matches "Taylor Otwell". -->
Meilisearch와 Typesense는 임의의 부분 문자열 대신 오타를 허용하면서 전체 단어와 단어 접두사를 일치시킵니다. 따라서 `onara`는 "Editorial Carbonara"와 일치하지 않지만, `otw`는 "Taylor Otwell"과 일치합니다.

<!-- On Typesense, primary keys are stored as text, so searches can't sort by the primary key or filter it with `lt`, `le`, `gt`, or `ge` (only `eq`, `ne`, `is_in`, and `is_not_in`). -->
Typesense에서는 기본 키를 텍스트로 저장하므로, 검색에서 기본 키를 기준으로 정렬하거나 `lt`, `le`, `gt`, `ge`로 필터링할 수 없습니다(`eq`, `ne`, `is_in`, `is_not_in`만 가능합니다).

<a name="turbopuffer-engine"></a>
<!-- #### Turbopuffer -->
#### Turbopuffer

<!-- Turbopuffer matches whole words and treats the last word of the search terms as a prefix. Turbopuffer does not support sorting queries that have search terms, so `order_by`, `latest`, and `oldest` fail there unless the search terms are blank. -->
Turbopuffer는 전체 단어를 일치시키고 검색어의 마지막 단어를 접두사로 취급합니다. 검색어가 있는 쿼리의 정렬은 지원하지 않으므로, 검색어가 비어 있지 않으면 `order_by`, `latest`, `oldest`는 실패합니다.

<a name="naming-the-index"></a>
<!-- ### Naming the index -->
### Naming the index

<!-- By default, each searchable model's index is named after its table, with `SEARCH_PREFIX` in front. On the `database` engine, the index is the table itself. If you'd like a different index name (for example, when two models share one table), pass `index` to `searchable`: -->
기본적으로 검색 가능한 각 모델의 인덱스 이름은 테이블 이름 앞에 `SEARCH_PREFIX`를 붙인 형태입니다. `database` 엔진에서는 테이블 자체가 인덱스입니다. 다른 인덱스 이름을 사용하려면(예를 들어 두 모델이 하나의 테이블을 공유하는 경우) `searchable`에 `index`를 전달하세요:

```rust
#[model(searchable(index = "articles"))]
pub struct Post {
    // ...
}
```

<a name="choosing-which-rows-are-searchable"></a>
<!-- ### Choosing which rows are searchable -->
### Choosing which rows are searchable

<!-- By default, every row in the model's table is searchable. When only some rows should appear in search results (published posts and never drafts, for example), implement `indexed` on `Searchable`. It receives the model's query and narrows it. Every search, sync, and import starts from the query it returns: -->
기본적으로 모델 테이블의 모든 행을 검색할 수 있습니다. 일부 행만 검색 결과에 표시되어야 하는 경우(예를 들어 게시된 글만 표시하고 초안은 절대 표시하지 않는 경우), `Searchable`에 `indexed`를 구현하세요. 이 메서드는 모델의 쿼리를 받아 범위를 좁힙니다. 모든 검색, 동기화, 가져오기는 이 메서드가 반환하는 쿼리에서 시작합니다:

```rust
use laravel::db::Builder;
use laravel::search::Searchable;

impl Searchable for Post {
    fn indexed(query: Builder<Self>) -> Builder<Self> {
        query.filter(Post::published.eq(true))
    }
}
```

<!-- Because `indexed` uses an ordinary model query, it supports any condition, including relationship conditions and eager loading with `with`. For example, a forum might only make threads with at least one reply searchable. A relationship's `exists` condition comes from the `Relation` trait, so import it in the model's file: -->
`indexed`는 일반 모델 쿼리를 사용하므로 연관관계 조건과 `with`를 통한 즉시 로딩을 비롯한 모든 조건을 지원합니다. 예를 들어 포럼에서 답글이 하나 이상 있는 스레드만 검색 대상으로 삼을 수 있습니다. 연관관계의 `exists` 조건은 `Relation` 트레이트에서 제공하므로 모델 파일에 임포트하세요:

```rust
use laravel::db::Builder;
use laravel::model::Relation;
use laravel::search::Searchable;

impl Searchable for Post {
    fn indexed(query: Builder<Self>) -> Builder<Self> {
        query.filter(Post::comments.exists())
    }
}
```

<a name="searching"></a>
<!-- ## Searching -->
## Searching

<!-- Adding `searchable` to your model's `#[model(searchable)]` attribute gives the model a `search` method. Pass the search terms to `Post::search` and call `get` to retrieve the matching models, ranked by relevance by default. For example, this handler reads the `q` query parameter using a [`#[laravel::query]`](requests.md#query-string-input) struct and returns the matching posts as JSON: -->
모델의 `#[model(searchable)]` 속성에 `searchable`을 추가하면 모델에 `search` 메서드가 생깁니다. `Post::search`에 검색어를 전달하고 `get`을 호출하면 일치하는 모델을 가져오며, 기본적으로 관련도순으로 정렬됩니다. 예를 들어 다음 핸들러는 [`#[laravel::query]`](requests.md#query-string-input) 구조체로 `q` 쿼리 파라미터를 읽고 일치하는 글을 JSON으로 반환합니다:

```rust
use laravel::prelude::*;

use crate::models::Post;

#[laravel::query]
pub struct PostSearch {
    #[default]
    q: String,
}

pub async fn index(
    Query(search): Query<PostSearch>,
) -> laravel::Result<Json<Vec<Post>>> {
    let posts = Post::search(&search.q).get().await?;

    Ok(Json(posts))
}
```

<!-- Besides `get`, you may fetch only the best match, cap the number of results, or retrieve only the matching primary keys without loading the models: -->
`get` 외에도 가장 잘 일치하는 결과 하나만 가져오거나, 결과 수를 제한하거나, 모델을 로드하지 않고 일치하는 기본 키만 가져올 수 있습니다:

```rust
let post = Post::search("rust").first().await?;

let posts = Post::search("rust").limit(5).get().await?;

let ids = Post::search("rust").keys().await?;
```

<!-- `first` returns `Option<Post>`, which is `None` when no row matches. -->
`first`는 `Option<Post>`를 반환하며, 일치하는 행이 없으면 `None`입니다.

<!-- `Post::search` returns a `laravel::search::Query<Post>`. If several handlers add the same filters to their searches (like a public search page and an admin page that both search only published posts), you may write a function that takes and returns that type: -->
`Post::search`는 `laravel::search::Query<Post>`를 반환합니다. 여러 핸들러가 검색에 동일한 필터를 추가한다면(예를 들어 공개 검색 페이지와 관리자 페이지가 모두 게시된 글만 검색하는 경우), 해당 타입을 받아 반환하는 함수를 작성할 수 있습니다:

```rust
use laravel::search::Query;

use crate::models::Post;

fn published(search: Query<Post>) -> Query<Post> {
    search.filter(Post::published.eq(true))
}
```

<a name="filtering-and-ordering"></a>
<!-- ### Filtering and ordering -->
### Filtering and ordering

<!-- A search accepts the same filter conditions as a model query. For example, a blog's search box might restrict results to published posts: -->
검색에는 모델 쿼리와 동일한 필터 조건을 사용할 수 있습니다. 예를 들어 블로그 검색창의 결과를 게시된 글로 제한할 수 있습니다:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .get()
    .await?;
```

<!-- By default, results are ranked by relevance. If your search page lets users override relevance ranking (for example, sorting matching posts newest first or sorting products by price), call `order_by`, `latest`, or `oldest`: -->
기본적으로 결과는 관련도순으로 정렬됩니다. 일치하는 글을 최신순으로 정렬하거나 제품을 가격순으로 정렬하는 것처럼 사용자가 검색 페이지에서 관련도 정렬을 바꿀 수 있게 하려면 `order_by`, `latest`, `oldest`를 호출하세요:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .latest(Post::created_at)
    .get()
    .await?;
```

<!-- Some filters apply only when the reader asks for them, like a category picked from a dropdown beside the search box. Instead of building the search in several steps, pass the optional value to `when_some`. Laravel applies the filter only when the value is `Some`, and passes it the value inside. If `Post` has a `category` field marked `#[search(filterable)]`, a handler might filter on the `category` query parameter only when the request has one: -->
검색창 옆 드롭다운에서 선택하는 카테고리처럼, 일부 필터는 독자가 요청할 때만 적용됩니다. 검색을 여러 단계에 걸쳐 구성하는 대신, 선택적 값을 `when_some`에 전달하세요. Laravel은 값이 `Some`일 때만 필터를 적용하고, 그 안의 값을 필터에 전달합니다. `Post`에 `#[search(filterable)]`로 표시된 `category` 필드가 있다면, 핸들러는 요청에 `category` 쿼리 매개변수가 있을 때만 해당 매개변수로 필터링할 수 있습니다:

```rust
use laravel::prelude::*;

use crate::models::Post;

#[laravel::query]
pub struct PostSearch {
    #[default]
    q: String,
    category: Option<String>,
}

pub async fn index(
    Query(search): Query<PostSearch>,
) -> laravel::Result<Json<Vec<Post>>> {
    let posts = Post::search(&search.q)
        .when_some(search.category, |query, category| {
            query.filter(Post::category.eq(category))
        })
        .get()
        .await?;

    Ok(Json(posts))
}
```

<!-- `when` does the same for a `bool`: `.when(only_published, |search| search.filter(Post::published.eq(true)))`. -->
`when`는 `bool`에 대해 같은 작업을 수행합니다: `.when(only_published, |search| search.filter(Post::published.eq(true)))`.

<!-- Each `filter` compares one field with a value, using `eq`, `ne`, `lt`, `le`, `gt`, or `ge`, or with a list of values, using `is_in` or `is_not_in`. Every match must pass each filter you add. To match any of several values of one field (for example, posts in either of two categories), use `is_in`: -->
각 `filter`는 `eq`, `ne`, `lt`, `le`, `gt` 또는 `ge`를 사용하여 하나의 필드를 값과 비교하거나, `is_in` 또는 `is_not_in`를 사용하여 값 목록과 비교합니다. 모든 일치 항목은 추가한 각 필터를 통과해야 합니다. 한 필드의 여러 값 중 하나와 일치하는 항목을 찾으려면(예: 두 카테고리 중 어느 하나에 속한 게시물) `is_in`를 사용하세요:

```rust
let posts = Post::search(terms)
    .filter(Post::published.eq(true))
    .filter(Post::category.is_in(["go", "rust"]))
    .get()
    .await?;
```

<!-- Filters must target a field marked `filterable` or the model's primary key, and ordering must target a field marked `sortable` or the primary key. -->
필터는 `filterable`로 표시한 필드나 모델의 기본 키를 대상으로 해야 하며, 정렬은 `sortable`로 표시한 필드나 기본 키를 대상으로 해야 합니다.

<!-- Compound conditions (`&`, `|`, `!`) and SQL-only conditions (`like`, relationship `has`, `db::raw!`) aren't supported on search queries. Put SQL-only constraints in [`indexed`](#choosing-which-rows-are-searchable) instead. -->
검색 쿼리는 복합 조건(`&`, `|`, `!`)과 SQL 전용 조건(`like`, 연관관계의 `has`, `db::raw!`)을 지원하지 않습니다. SQL 전용 제약은 [`indexed`](#choosing-which-rows-are-searchable)에 넣으세요.

<a name="loading-relationships"></a>
<!-- ### Loading relationships -->
### Loading relationships

<!-- When your results need related models, like each post's author, call `with`. It [eager-loads the relationships](model-relationships.md#eager-loading) onto the returned models as a model query's `with` does: -->
결과에 각 게시물의 작성자와 같은 관련 모델이 필요하면 `with`를 호출하세요. 모델 쿼리의 `with`와 마찬가지로 반환된 모델에 [eager-loads the relationships](model-relationships.md#eager-loading):

```rust
let posts = Post::search(terms)
    .with(Post::author)
    .get()
    .await?;
```

<!-- To eager-load a relationship on every search of the model, call `with` inside [`indexed`](#choosing-which-rows-are-searchable). -->
모델을 검색할 때마다 연관관계를 즉시 로딩하려면 [`indexed`](#choosing-which-rows-are-searchable) 안에서 `with`를 호출하세요.

<a name="pagination"></a>
<!-- ### Pagination -->
### Pagination

<!-- To paginate search results, call `paginate` or `simple_paginate`. Both return the same [paginators](pagination.md) as a model query, and their page links keep the request's entire query string, so page 2 of `/posts?q=rust` links to `/posts?q=rust&page=2`: -->
검색 결과에 페이지네이션을 적용하려면 `paginate`나 `simple_paginate`를 호출하세요. 둘 다 모델 쿼리와 같은 [paginators](pagination.md)를 반환하며, 페이지 링크는 요청의 전체 쿼리 문자열을 유지합니다. 따라서 `/posts?q=rust`의 2페이지는 `/posts?q=rust&page=2`로 연결됩니다:

```rust
use laravel::pagination::Paginator;
use laravel::prelude::*;

use crate::models::Post;

#[laravel::query]
pub struct PostSearch {
    #[default]
    q: String,
}

pub async fn index(
    Query(search): Query<PostSearch>,
) -> laravel::Result<Json<Paginator<Post>>> {
    let posts = Post::search(&search.q)
        .filter(Post::published.eq(true))
        .paginate(15)
        .await?;

    Ok(Json(posts))
}
```

<!-- `paginate` counts every matching row so it can display the total number of pages. If you only need previous and next links, call `simple_paginate` to skip the count. -->
`paginate`는 일치하는 모든 행을 세어 전체 페이지 수를 표시할 수 있습니다. 이전·다음 링크만 필요하다면 `simple_paginate`를 호출해 행 개수 계산을 건너뛰세요.

<a name="engine-options"></a>
<!-- ### Engine options -->
### Engine options

<!-- Each search service offers settings that Laravel doesn't wrap, such as Meilisearch's `matchingStrategy` or Typesense's `num_typos`. Pass them to `options` as JSON, and Laravel merges them into the outgoing request. The `database` engine sends no request, so a search with `options` or `raw` fails there: -->
각 검색 서비스에는 Meilisearch의 `matchingStrategy`, Typesense의 `num_typos`처럼 Laravel이 감싸서 제공하지 않는 설정이 있습니다. 이 설정을 JSON으로 `options`에 전달하면 Laravel이 전송할 요청에 병합합니다. `database` 엔진은 요청을 전송하지 않으므로 `options`나 `raw`를 사용하는 검색은 실패합니다:

```rust
use serde_json::json;

let posts = Post::search(terms)
    .options(json!({ "matchingStrategy": "all" }))
    .get()
    .await?;
```

<!-- When you need more of the engine's response than the loaded models (like Meilisearch's highlighted snippets), call `raw` instead of `get`. It returns the engine's full JSON response as a `serde_json::Value`. By default, Laravel asks Meilisearch and Typesense only for each document's primary key, so pass `attributesToRetrieve` on Meilisearch (or `include_fields` on Typesense) when you want additional fields in the raw response: -->
로드된 모델 외에 엔진 응답의 다른 정보(예: Meilisearch의 강조 표시된 스니펫)가 필요하면 `get` 대신 `raw`를 호출하세요. 이 메서드는 엔진의 전체 JSON 응답을 `serde_json::Value`로 반환합니다. 기본적으로 Laravel은 Meilisearch와 Typesense에 각 문서의 기본 키만 요청하므로, 원시 응답에 추가 필드를 포함하려면 Meilisearch에서는 `attributesToRetrieve`를, Typesense에서는 `include_fields`를 전달하세요:

```rust
use serde_json::json;

let response = Post::search(terms)
    .options(json!({
        "attributesToRetrieve": ["id", "title"],
        "attributesToHighlight": ["title"],
    }))
    .raw()
    .await?;

if let Some(hits) = response["hits"].as_array() {
    for hit in hits {
        let id = hit["id"].as_i64();
        let highlighted = hit["_formatted"]["title"].as_str();
        // ...
    }
}
```

<!-- Any option with the same name as a parameter Laravel sends replaces Laravel's value. For example, passing Meilisearch's `filter` replaces Laravel's generated filters, and passing `limit` overrides Laravel's pagination size. -->
Laravel이 전송하는 매개변수와 이름이 같은 옵션은 Laravel의 값을 대체합니다. 예를 들어 Meilisearch의 `filter`를 전달하면 Laravel이 생성한 필터가 대체되고, `limit`를 전달하면 Laravel의 페이지네이션 크기를 재정의합니다.

<!-- Passing a native filter option is also how you express `OR` conditions across different fields. Because it replaces every filter Laravel builds (including tenant filters like `team_id`), include all required conditions in the expression. For example, on Meilisearch, with `team_id`, `shared`, and `user_id` marked `filterable`: -->
네이티브 필터 옵션을 전달하면 서로 다른 필드에 걸친 `OR` 조건도 표현할 수 있습니다. 이 옵션은 Laravel이 구성하는 모든 필터(`team_id`와 같은 테넌트 필터 포함)를 대체하므로, 표현식에 필요한 모든 조건을 포함하세요. 예를 들어 Meilisearch에서 `team_id`, `shared`, `user_id`가 `filterable`로 표시되어 있다면:

```rust
let filter = format!(
    "team_id = {} AND (shared = true OR user_id = {})",
    user.team_id, user.id
);

let posts = Post::search(terms)
    .options(json!({ "filter": filter }))
    .get()
    .await?;
```

<a name="semantic-search"></a>
<!-- ## Semantic search -->
## Semantic search

<!-- A text search finds posts that contain the reader's words, but readers often describe what they want in different words. Someone typing "pasta recipes" wants your post titled "How I make carbonara" even though it never uses the word "pasta". -->
텍스트 검색은 독자가 입력한 단어가 포함된 글을 찾지만, 독자는 원하는 내용을 다른 단어로 표현하는 경우가 많습니다. "파스타 레시피"를 입력한 사람은 "파스타"라는 단어가 한 번도 등장하지 않더라도 "내가 카르보나라를 만드는 방법"이라는 제목의 글을 찾고 싶어 합니다.

<!-- Semantic search matches posts by meaning. An embedding model converts each post's text into an embedding, a list of numbers that places texts with similar meanings close together, and each search compares the reader's terms against the stored embeddings. -->
시맨틱 검색은 의미를 기준으로 글을 일치시킵니다. 임베딩 모델은 각 글의 텍스트를 의미가 비슷한 텍스트끼리 가까이 배치하는 숫자 목록인 임베딩으로 변환하며, 각 검색은 독자의 검색어와 저장된 임베딩을 비교합니다.

<a name="embedding-your-models"></a>
<!-- ### Embedding your models -->
### Embedding your models

<!-- To make a model searchable by meaning, declare its embeddings in `#[model(..)]` with the number of dimensions your embedding model produces, such as 1,536 for OpenAI's `text-embedding-3-small`: -->
모델을 의미로 검색할 수 있게 하려면 `#[model(..)]`에 임베딩을 선언하고, OpenAI의 `text-embedding-3-small`에 해당하는 1,536처럼 임베딩 모델이 생성하는 차원 수를 지정하세요:

```rust
use laravel::model::model;
use laravel::search::Searchable;

#[model(searchable(embedding(dimensions = 1536)))]
pub struct Post {
    pub id: i64,
    #[search(weight = 3)]
    pub title: String,
    #[search(full_text)]
    pub body: String,
}

impl Searchable for Post {}
```

<!-- How Laravel stores those vectors depends on your search engine: -->
Laravel이 이 벡터를 저장하는 방식은 검색 엔진에 따라 달라집니다:

<!--
- **Meilisearch, Typesense, and Turbopuffer** store each model's embedding directly in the search index alongside its other fields, so your database table needs no `embedding` column. After adding `embedding(...)`, run `search:index` (on Meilisearch and Typesense) so the index includes the vector field, then run [`search:import`](#importing-and-flushing) to embed existing rows.
- **`database`** stores each model's embedding in a vector column named `embedding` on the model's table (supported on PostgreSQL with pgvector and MariaDB 11.7+).
-->
- **Meilisearch, Typesense, Turbopuffer**는 각 모델의 임베딩을 다른 필드와 함께 검색 인덱스에 직접 저장하므로, 데이터베이스 테이블에 `embedding` 컬럼이 필요하지 않습니다. `embedding(...)`을 추가한 뒤에는 Meilisearch와 Typesense에서 `search:index`를 실행해 인덱스에 벡터 필드를 포함하고, [`search:import`](#importing-and-flushing)를 실행해 기존 행을 임베딩하세요.
- **`database`** 엔진은 각 모델의 임베딩을 모델 테이블의 `embedding`이라는 벡터 컬럼에 저장합니다(pgvector가 있는 PostgreSQL과 MariaDB 11.7+에서 지원).

<a name="storing-embeddings-in-your-database"></a>
<!-- #### Storing embeddings in your database -->
#### Storing embeddings in your database

<!-- If you're using the `database` engine, add a nullable `embedding` vector column with the same number of dimensions in a migration. Your model struct doesn't need a field for it: -->
`database` 엔진을 사용한다면 마이그레이션에서 차원 수가 같은 nullable `embedding` 벡터 컬럼을 추가하세요. 모델 구조체에 해당 필드를 추가할 필요는 없습니다:

```rust
table.vector("embedding", 1536).nullable();
```

<!-- On PostgreSQL, you may chain `.index()` to add an HNSW vector index for faster semantic searches on large tables. To learn more, check out the [schema builder guide's section on vector columns](schema.md#vector-columns): -->
PostgreSQL에서는 `.index()`를 체이닝해 HNSW 벡터 인덱스를 추가하면 대형 테이블에서 시맨틱 검색을 더 빠르게 실행할 수 있습니다. 자세한 내용은 [schema builder guide's section on vector columns](schema.md#vector-columns)를 참고하세요:

```rust
table.vector("embedding", 1536).nullable().index();
```

<a name="registering-an-embedder"></a>
<!-- #### Registering an embedder -->
#### Registering an embedder

<!-- When the [AI SDK](ai.md#embeddings) (`ai` feature) is enabled, Laravel generates embeddings automatically using your configured `AI_EMBEDDINGS_PROVIDER` and the dimensions declared on your model, with document and query hints and caching handled for you. No extra setup in `src/app.rs` is needed. -->
[AI SDK](ai.md#embeddings)(`ai` 기능)가 활성화되면 Laravel은 설정된 `AI_EMBEDDINGS_PROVIDER`와 모델에 선언된 차원을 사용해 임베딩을 자동으로 생성하며, 문서 및 쿼리 힌트와 캐싱도 처리합니다. `src/app.rs`에서 별도로 설정할 필요는 없습니다.

<!-- If you aren't using the `ai` feature, or you want to override the embedder used by search (for example, to target a different provider or model), register an embedder function with `app.search().embed_with` in `src/app.rs`. Your embedder receives a `Vec<String>` and returns one `laravel::db::Vector` per input text in the same order: -->
`ai` 기능을 사용하지 않거나 검색에 사용되는 임베더를 재정의하려면(예를 들어 다른 프로바이더나 모델을 대상으로 지정하려면) `src/app.rs`에서 `app.search().embed_with`로 임베더 함수를 등록합니다. 임베더는 `Vec<String>`을 받아 각 입력 텍스트에 대해 `laravel::db::Vector`를 하나씩 같은 순서로 반환합니다:

```rust
// src/app.rs
use laravel::ai;
use laravel::db::Vector;

Application::configure()
    .with_services(|app| {
        app.search().embed_with(|texts: Vec<String>| async move {
            let response = ai::embeddings(texts)
                .provider("openai")
                .dimensions(1536)
                .await?;

            Ok(response.embeddings.into_iter().map(Vector::from).collect())
        });
    })
    // ...
```

<!-- Laravel embeds a model whenever it [syncs](#keeping-the-index-in-sync) (up to 100 rows per call). On the `database` engine, Laravel still embeds models after `create!` and after updates to marked fields, saving the vector to the `embedding` column without triggering another sync. To embed rows that already exist, run [`search:import`](#importing-and-flushing). -->
Laravel은 모델을 동기화할 때마다([syncs](#keeping-the-index-in-sync)) 임베딩을 생성합니다(호출당 최대 100개 행). `database` 엔진에서도 Laravel은 `create!` 이후와 표시된 필드가 업데이트된 이후에 모델을 임베딩하고, 다른 동기화를 트리거하지 않고 벡터를 `embedding` 컬럼에 저장합니다. 이미 존재하는 행을 임베딩하려면 [`search:import`](#importing-and-flushing)를 실행합니다.

<a name="customizing-the-embedded-text"></a>
<!-- #### Customizing the embedded text -->
#### Customizing the embedded text

<!-- By default, Laravel embeds all non-empty text fields marked for search (`#[search]`, `prefix`, `full_text`, or `weight`), joined with blank lines. Unmarked columns are never embedded or sent to the index. -->
기본적으로 Laravel은 검색 대상으로 표시된(`#[search]`, `prefix`, `full_text`, `weight`) 비어 있지 않은 모든 텍스트 필드를 빈 줄로 연결해 임베딩합니다. 표시하지 않은 컬럼은 임베딩하거나 인덱스로 전송하지 않습니다.

<!-- To customize the text that gets embedded (for example, embedding only the title when bodies exceed your model's token limit), implement `embedding_input`. Because Laravel can't tell which columns `embedding_input` reads, returning `Some` syncs on every update unless you also override [`needs_reindex`](#keeping-the-index-in-sync): -->
본문이 모델의 토큰 제한을 초과할 때 제목만 임베딩하는 등 임베딩할 텍스트를 바꾸려면 `embedding_input`을 구현하세요. Laravel은 `embedding_input`이 읽는 컬럼을 알 수 없으므로, `Some`을 반환하면 [`needs_reindex`](#keeping-the-index-in-sync)도 재정의하지 않는 한 업데이트마다 동기화합니다:

```rust
use laravel::search::Searchable;

impl Searchable for Post {
    fn embedding_input(&self) -> Option<String> {
        Some(self.title.clone())
    }
}
```

<!-- When the text to embed is blank, Laravel skips calling your embedder and clears the model's stored embedding. -->
임베딩할 텍스트가 비어 있으면 Laravel은 임베더 호출을 건너뛰고 모델에 저장된 임베딩을 지웁니다.

<a name="searching-by-meaning"></a>
<!-- ### Searching by meaning -->
### Searching by meaning

<!-- Call `semantic` to rank posts by how close their stored embedding is to the embedding of the reader's terms, most similar first. Laravel embeds the terms when the search runs and doesn't match the post's text directly, so "pasta recipes" finds the carbonara post: -->
`semantic`을 호출하면 저장된 임베딩이 독자의 검색어 임베딩과 얼마나 가까운지에 따라 가장 유사한 글부터 정렬합니다. Laravel은 검색 실행 시 검색어를 임베딩하며 글의 텍스트를 직접 일치시키지 않으므로, "pasta recipes"로 카르보나라 글을 찾을 수 있습니다:

```rust
let posts = Post::search("pasta recipes")
    .semantic()
    .limit(10)
    .get()
    .await?;
```

<!-- Closeness is measured by cosine similarity, where 1 represents identical meaning and values fall toward 0 for unrelated text. On the `database` engine, a semantic search keeps posts whose similarity is at least `0.4` by default. Meilisearch, Typesense, and Turbopuffer rank every post by similarity, with no cutoff. Pass `min_similarity` to set the cutoff yourself: -->
가까운 정도는 코사인 유사도로 측정합니다. 1은 의미가 같음을 나타내며, 관련 없는 텍스트일수록 값이 0에 가까워집니다. `database` 엔진의 시맨틱 검색은 기본적으로 유사도가 `0.4` 이상인 글을 남깁니다. Meilisearch, Typesense, Turbopuffer는 임계값 없이 모든 글을 유사도순으로 정렬합니다. 임계값을 직접 정하려면 `min_similarity`를 전달하세요:

```rust
let posts = Post::search(terms)
    .semantic()
    .min_similarity(0.5)
    .paginate(15)
    .await?;
```

<!-- On Meilisearch, `min_similarity` is a threshold on Meilisearch's ranking score rather than on cosine similarity, and a post with an unrelated meaning scores about 0.5 there. Turbopuffer has no similarity cutoff, so `min_similarity` fails there. -->
Meilisearch의 `min_similarity`는 코사인 유사도가 아닌 Meilisearch 순위 점수의 임계값이며, 의미가 관련 없는 글의 점수는 약 0.5입니다. Turbopuffer는 유사도 임계값을 지원하지 않으므로 `min_similarity`가 실패합니다.

<!-- Because each embedding model distributes cosine similarity scores differently, you may need to tune `min_similarity` against your own data by testing a few sample queries and raising the threshold where irrelevant results begin. -->
임베딩 모델마다 코사인 유사도 점수의 분포가 다르므로, 몇 가지 예제 쿼리를 테스트하고 무관한 결과가 나타나기 시작하는 지점의 임계값을 높여 실제 데이터에 맞게 `min_similarity`를 조정해야 할 수 있습니다.

<!-- Filters, `with`, `limit`, and pagination work as they do in a text search. Because similarity determines the order, a semantic search with `order_by`, `latest`, or `oldest` fails with an error naming the conflict. A semantic or hybrid search with blank terms also fails, because there is no meaning to compare, so fall back to text search when the search box is empty. -->
필터, `with`, `limit`, 페이지네이션은 텍스트 검색에서와 동일하게 작동합니다. 유사도가 순서를 결정하므로, 시맨틱 검색에 `order_by`, `latest`, `oldest`를 사용하면 충돌 내용을 알리는 오류와 함께 실패합니다. 검색어가 비어 있는 시맨틱 검색이나 하이브리드 검색도 비교할 의미가 없으므로 실패합니다. 따라서 검색창이 비어 있으면 텍스트 검색으로 전환하세요.

<a name="hybrid-search"></a>
<!-- ### Hybrid search -->
### Hybrid search

<!-- A semantic search can miss a post that contains an exact keyword or product code, while a text search misses posts that express the same idea in different words. Calling `hybrid` combines both, merging the text ranking and the semantic ranking so posts that score well in both appear first: -->
시맨틱 검색은 정확한 키워드나 제품 코드가 포함된 글을 놓칠 수 있고, 텍스트 검색은 같은 생각을 다른 단어로 표현한 글을 놓칠 수 있습니다. `hybrid`를 호출하면 텍스트 순위와 시맨틱 순위를 결합해 양쪽에서 높은 점수를 받은 글이 먼저 나타납니다:

```rust
let posts = Post::search(terms).hybrid().paginate(15).await?;
```

<!-- Text and semantic rankings carry equal weight by default (`1.0` and `1.0`). To emphasize one over the other, call `weights` with the text weight followed by the semantic weight. The numbers are relative: passing `1.0` and `2.0` gives semantic meaning twice as much influence as text matching, which works well in a help center where readers rarely guess your exact terminology: -->
텍스트 순위와 시맨틱 순위의 기본 가중치는 같습니다(`1.0`, `1.0`). 한쪽에 더 큰 비중을 두려면 텍스트 가중치와 시맨틱 가중치를 차례로 전달해 `weights`를 호출하세요. 숫자는 상대적인 값입니다. `1.0`과 `2.0`을 전달하면 의미가 텍스트 일치보다 두 배의 영향을 줍니다. 독자가 정확한 용어를 추측하기 어려운 고객센터에 적합합니다:

```rust
let posts = Post::search(terms)
    .hybrid()
    .weights(1.0, 2.0)
    .paginate(15)
    .await?;
```

<!-- `min_similarity` sets the minimum similarity for the semantic half of a hybrid search, so a post that matches neither the reader's words nor their meaning never appears. -->
`min_similarity`는 하이브리드 검색에서 시맨틱 검색 부분의 최소 유사도를 설정하므로, 독자의 단어와 의미 어느 쪽에도 일치하지 않는 글은 나타나지 않습니다.

<!-- Each engine merges the two rankings its own way, so the same search may order posts differently on each. -->
각 엔진은 고유한 방식으로 두 순위를 결합하므로 같은 검색에서도 엔진마다 글의 순서가 다를 수 있습니다.

<a name="letting-the-engine-embed"></a>
<!-- ### Letting the engine embed -->
### Letting the engine embed

<!-- If you prefer not to call an embedding provider from your application, Meilisearch, Typesense, and Turbopuffer can generate embeddings for your documents and search terms themselves. Your model only needs the standard `#[model(searchable)]` attribute and text marks, with no `embedding(...)` declaration and no `embed_with` callback: -->
애플리케이션에서 임베딩 프로바이더를 호출하고 싶지 않다면, Meilisearch, Typesense, Turbopuffer가 문서와 검색어의 임베딩을 직접 생성할 수 있습니다. 모델에는 일반 `#[model(searchable)]` 속성과 텍스트 표시만 필요하며, `embedding(...)` 선언이나 `embed_with` 콜백은 필요하지 않습니다:

```rust
use laravel::model::model;
use laravel::search::Searchable;

#[model(searchable)]
pub struct Post {
    pub id: i64,
    #[search(weight = 3)]
    pub title: String,
    #[search]
    pub body: String,
}

impl Searchable for Post {}
```

<!-- Once you configure the embedding environment variable for your chosen engine using one of the examples below, `semantic()` and `hybrid()` will work automatically. -->
아래 예제 중 하나를 사용해 선택한 엔진의 임베딩 환경 변수를 설정하면 `semantic()`과 `hybrid()`가 자동으로 작동합니다.

<a name="typesense-embeddings"></a>
<!-- #### Typesense -->
#### Typesense

<!-- Set `TYPESENSE_EMBEDDING_MODEL` to a model Typesense supports (like its built-in `ts/all-MiniLM-L12-v2`), then run `laravel search:index`. The command adds an `embedding` field that Typesense computes from your model's text fields: -->
`TYPESENSE_EMBEDDING_MODEL`를 Typesense가 지원하는 모델(예: 내장 모델인 `ts/all-MiniLM-L12-v2`)로 설정한 다음 `laravel search:index`를 실행하세요. 이 명령은 Typesense가 모델의 텍스트 필드에서 계산하는 `embedding` 필드를 추가합니다:

```ini
TYPESENSE_EMBEDDING_MODEL=ts/all-MiniLM-L12-v2
```

<!-- An OpenAI model also requires `TYPESENSE_EMBEDDING_API_KEY`, which Typesense uses to embed your documents and search terms: -->
OpenAI 모델에는 `TYPESENSE_EMBEDDING_API_KEY`도 필요하며, Typesense는 이를 사용해 문서와 검색어를 임베딩합니다:

```ini
TYPESENSE_EMBEDDING_MODEL=openai/text-embedding-3-small
TYPESENSE_EMBEDDING_API_KEY=sk-...
```

<!-- After changing `TYPESENSE_EMBEDDING_API_KEY`, rebuild the collection with `search:delete-index`, `search:index`, and `search:import`, which embeds every document again. -->
`TYPESENSE_EMBEDDING_API_KEY`를 변경한 후 `search:delete-index`, `search:index`, `search:import`로 컬렉션을 다시 빌드하면 모든 문서가 다시 임베딩됩니다.

<a name="turbopuffer-embeddings"></a>
<!-- #### Turbopuffer -->
#### Turbopuffer

<!-- Set `TURBOPUFFER_EMBEDDING_MODEL` to one of [Turbopuffer's embedding models](https://turbopuffer.com/docs/embedding) available in your region. Laravel writes each post's text fields, joined with blank lines, to an `embedding_input` attribute that Turbopuffer embeds: -->
`TURBOPUFFER_EMBEDDING_MODEL`을 사용 중인 리전에서 제공하는 [Turbopuffer's embedding models](https://turbopuffer.com/docs/embedding) 중 하나로 설정하세요. Laravel은 각 글의 텍스트 필드를 빈 줄로 연결해 Turbopuffer가 임베딩할 `embedding_input` 속성에 씁니다:

```ini
TURBOPUFFER_EMBEDDING_MODEL=openai/text-embedding-3-small
```

<!-- Because Turbopuffer bills per embedded token, run `laravel search:import` once to embed existing rows rather than on every deploy. If the namespace already holds documents from before you set `TURBOPUFFER_EMBEDDING_MODEL`, rebuild the namespace with `search:delete-index`, `search:index`, and `search:import`. -->
Turbopuffer는 임베딩한 토큰마다 요금을 부과하므로, 배포할 때마다 실행하지 말고 `laravel search:import`를 한 번 실행해 기존 행을 임베딩하세요. `TURBOPUFFER_EMBEDDING_MODEL`을 설정하기 전의 문서가 네임스페이스에 이미 있다면 `search:delete-index`, `search:index`, `search:import`로 네임스페이스를 다시 구성하세요.

<a name="meilisearch-embeddings"></a>
<!-- #### Meilisearch -->
#### Meilisearch

<!-- Set `MEILISEARCH_EMBEDDING_SOURCE` to `huggingFace` for a model that Meilisearch runs itself, or to `openAi`, and name the model in `MEILISEARCH_EMBEDDING_MODEL`. An OpenAI model also requires `MEILISEARCH_EMBEDDING_API_KEY`: -->
Meilisearch가 직접 실행하는 모델이라면 `MEILISEARCH_EMBEDDING_SOURCE`를 `huggingFace`로, 또는 `openAi`로 설정하고 `MEILISEARCH_EMBEDDING_MODEL`에 모델 이름을 지정하세요. OpenAI 모델에는 `MEILISEARCH_EMBEDDING_API_KEY`도 필요합니다:

```ini
MEILISEARCH_EMBEDDING_SOURCE=huggingFace
MEILISEARCH_EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
```

```ini
MEILISEARCH_EMBEDDING_SOURCE=openAi
MEILISEARCH_EMBEDDING_MODEL=text-embedding-3-small
MEILISEARCH_EMBEDDING_API_KEY=sk-...
```

<!-- Because Meilisearch stores embedder configuration in each index's settings, run `laravel search:index` (even on a new application with no data yet) to register the embedder on your searchable indexes. Meilisearch embeds the first 400 bytes of each model's marked text fields, joined with blank lines. -->
Meilisearch는 각 인덱스의 설정에 임베더 구성을 저장하므로, 아직 데이터가 없는 새 애플리케이션이라도 `laravel search:index`를 실행해 검색 가능한 인덱스에 임베더를 등록하세요. Meilisearch는 각 모델에서 표시한 텍스트 필드를 빈 줄로 연결한 내용의 처음 400바이트를 임베딩합니다.

<!-- If you later change the source, model, or marked text fields (or unset `MEILISEARCH_EMBEDDING_SOURCE`), run `laravel search:index` again to update or remove the embedder. -->
나중에 소스, 모델 또는 표시된 텍스트 필드를 변경하거나 `MEILISEARCH_EMBEDDING_SOURCE` 설정을 해제하면, `laravel search:index`를 다시 실행하여 임베더를 업데이트하거나 제거하세요.

<!-- If you'd rather configure an embedder in each index's settings yourself (for example, one with a custom `documentTemplate`, as [Meilisearch's AI-powered search guide](https://www.meilisearch.com/docs/capabilities/hybrid_search/getting_started) describes), set `MEILISEARCH_EMBEDDER` to its name instead. Laravel then searches with that embedder without modifying its settings: -->
각 인덱스의 설정에서 임베더를 직접 구성하려면(예: [Meilisearch's AI-powered search guide](https://www.meilisearch.com/docs/capabilities/hybrid_search/getting_started)의 설명처럼 사용자 지정 `documentTemplate`를 사용하는 임베더), 대신 `MEILISEARCH_EMBEDDER`를 해당 임베더의 이름으로 설정하세요. 그러면 Laravel은 해당 임베더의 설정을 수정하지 않고 이를 사용하여 검색합니다:

```ini
MEILISEARCH_EMBEDDER=posts
```

<a name="keeping-the-index-in-sync"></a>
<!-- ## Keeping the index in sync -->
## Keeping the index in sync

<!-- Whenever your application calls `create!`, `update!`, `delete`, or `destroy` on a searchable model, Laravel syncs the row after the write's [database transaction](database.md#transactions) commits. If a transaction rolls back, nothing syncs. -->
애플리케이션이 검색 가능한 모델에 `create!`, `update!`, `delete`, `destroy`를 호출할 때마다 Laravel은 쓰기 작업의 [database transaction](database.md#transactions)이 커밋된 후 해당 행을 동기화합니다. 트랜잭션이 롤백되면 아무것도 동기화하지 않습니다.

<!-- Typesense and Turbopuffer reflect a synced write as soon as it returns. Meilisearch applies writes asynchronously in the background, so a new or updated post may take a moment to appear in search results after the write completes. -->
Typesense와 Turbopuffer는 동기화된 쓰기가 반환되는 즉시 이를 반영합니다. Meilisearch는 백그라운드에서 쓰기를 비동기적으로 적용하므로, 쓰기가 완료된 후 새 게시물이나 수정된 게시물이 검색 결과에 나타나기까지 잠시 걸릴 수 있습니다.

<!-- Each sync re-reads the row through [`indexed`](#choosing-which-rows-are-searchable). If `indexed` still returns the row, Laravel sends its marked fields to the index. If it doesn't (for example, when a post is unpublished or deleted), Laravel removes the row from the index. -->
각 동기화는 [`indexed`](#choosing-which-rows-are-searchable)을 통해 행을 다시 읽습니다. `indexed`이 여전히 해당 행을 반환하면 Laravel은 표시된 필드를 인덱스로 보냅니다. 그렇지 않으면(예를 들어 게시물이 비공개로 전환되거나 삭제된 경우) Laravel은 인덱스에서 해당 행을 제거합니다.

<!-- An update syncs only when it changes a marked field or the primary key, so updating an unmarked column like a view count skips syncing. A model that defines `indexed` or `embedding_input` syncs on every update because Laravel can't tell which columns those methods inspect. To control which column changes trigger a sync instead, override `needs_reindex`: -->
업데이트는 표시된 필드나 기본 키를 변경할 때만 동기화되므로, 조회 수처럼 표시되지 않은 열을 업데이트하면 동기화를 건너뜁니다. `indexed` 또는 `embedding_input`을 정의한 모델은 Laravel이 해당 메서드에서 어떤 열을 확인하는지 알 수 없으므로 업데이트할 때마다 동기화됩니다. 대신 어떤 열의 변경이 동기화를 트리거할지 제어하려면 `needs_reindex`를 재정의하세요:

```rust
use laravel::model::Changes;
use laravel::search::Searchable;

impl Searchable for Post {
    fn needs_reindex(&self, changes: &Changes<Self>) -> bool {
        changes.has(Post::title) || changes.has(Post::author_id)
    }
}
```

<!-- If the search engine fails during a sync (for example, when the search service is unreachable), the database write still succeeds because the row is already saved. Instead of failing the write, Laravel [reports](errors.md#reporting-errors) the sync error with the model name and key, and `create!`, `update!`, `delete`, or the surrounding transaction returns as usual. For automatic retries during brief outages, enable [queued syncs](#queueing-syncs). Once the service recovers, pass the affected rows to `search::sync` or run `search:import` to resync the table. Because you call `search::sync` directly, it returns sync errors to the caller. -->
동기화 중 검색 엔진에 오류가 발생해도(예를 들어 검색 서비스에 연결할 수 없는 경우) 행이 이미 저장되었으므로 데이터베이스 쓰기는 성공합니다. Laravel은 쓰기를 실패 처리하는 대신 모델 이름 및 키와 함께 동기화 오류를 [reports](errors.md#reporting-errors)하며, `create!`, `update!`, `delete` 또는 이를 감싸는 트랜잭션은 평소처럼 반환됩니다. 일시적인 장애 중에 자동으로 재시도하려면 [queued syncs](#queueing-syncs)를 활성화하세요. 서비스가 복구되면 영향을 받은 행을 `search::sync`에 전달하거나 `search:import`을 실행하여 테이블을 다시 동기화하세요. `search::sync`은 직접 호출하므로 동기화 오류를 호출자에게 반환합니다.

<!-- The `database` engine queries the table directly and has no separate index to sync, except for the embeddings of a model that [declares them](#embedding-your-models). -->
`database` 엔진은 테이블을 직접 쿼리하며, 임베딩을 선언한([declares them](#embedding-your-models)) 모델의 임베딩을 제외하면 동기화할 별도 인덱스가 없습니다.

<a name="queueing-syncs"></a>
<!-- ### Queueing syncs -->
### Queueing syncs

<!-- By default, Laravel syncs the index before the model write returns. In production, set `SEARCH_QUEUE=true` so syncs run on your [queue](queues.md) and a slow search service never delays web requests: -->
기본적으로 Laravel은 모델 쓰기가 반환되기 전에 인덱스를 동기화합니다. 운영 환경에서는 `SEARCH_QUEUE=true`로 설정해 [queue](queues.md)에서 동기화를 실행하고, 느린 검색 서비스가 웹 요청을 지연시키지 않게 하세요:

```ini
SEARCH_QUEUE=true
```

<!-- When an editor saves a post several times in a minute, the index only needs the final version. Laravel [debounces](queues.md#debounced-jobs) single-row syncs so the job waits 5 seconds for further edits (up to 1 minute maximum) before running. If the search service is temporarily unavailable, queued syncs retry up to 10 times with a 1, 5, and 30 second backoff before moving to the failed jobs table with an error naming the model and keys (for example, ``syncing `Post` 42: ...``). -->
편집자가 1분 동안 게시물을 여러 번 저장하더라도 인덱스에는 최종 버전만 필요합니다. Laravel은 단일 행 동기화에 [debounces](queues.md#debounced-jobs)를 적용하여 작업이 실행되기 전에 추가 수정을 기다리도록 5초 동안(최대 1분까지) 대기하게 합니다. 검색 서비스를 일시적으로 사용할 수 없는 경우, 큐에 등록된 동기화는 1초, 5초, 30초의 백오프 간격으로 최대 10번 재시도한 후 모델과 키를 명시하는 오류(예: ``syncing `Post` 42: ...``)와 함께 실패한 작업 테이블로 이동합니다.

<!-- Each single-row sync also acquires a lock on that row in your default [cache](cache.md) store so an older, slower sync can't overwrite a newer one. If a queued sync finds the row locked, it releases back onto the queue for a second, which counts as one of its 10 tries. Because both debouncing and row locks live in your cache, use a shared cache store such as `database` or `redis` in production. -->
각 단일 행 동기화는 기본 [cache](cache.md) 저장소에서 해당 행의 잠금도 획득하여, 이전의 느린 동기화가 최신 동기화를 덮어쓰지 못하게 합니다. 큐에 등록된 동기화가 행이 잠겨 있음을 확인하면 1초 후에 다시 시도하도록 큐로 반환되며, 이는 10번의 시도 중 한 번으로 계산됩니다. 디바운싱과 행 잠금 모두 캐시에 저장되므로 프로덕션에서는 `database` 또는 `redis` 같은 공유 캐시 저장소를 사용하세요.

<!-- To adjust the debounce windows, create a `src/config/search.rs` [configuration file](configuration.md#config-files) and register it in `src/config/mod.rs`: -->
디바운스 대기 시간을 조정하려면 `src/config/search.rs` [configuration file](configuration.md#config-files)을 생성하고 `src/config/mod.rs`에 등록하세요:

```rust
// src/config/search.rs
use laravel::config::search::Search;
use laravel::config::{self, Env};
use laravel::time::ToSpan;

#[config::section]
fn search(env: &Env) -> Search {
    Search {
        debounce_for: 10.seconds().into(),
        max_wait: 2.minutes().into(),
        ..Search::from_env(env)
    }
}
```

<a name="writes-that-skip-model-events"></a>
<!-- ### Writes that skip model events -->
### Writes that skip model events

<!-- Bulk query operations such as `Post::query().filter(..).update()`, `insert`, and `upsert` don't dispatch [model events](models.md#events), so Laravel doesn't sync them automatically. After running a bulk write, pass the same query to `search::sync`: -->
`Post::query().filter(..).update()`, `insert`, `upsert` 같은 일괄 쿼리 작업은 [model events](models.md#events)를 발생시키지 않으므로 Laravel이 자동으로 동기화하지 않습니다. 일괄 쓰기를 실행한 후 같은 쿼리를 `search::sync`에 전달하세요:

```rust
use laravel::search;

Post::query()
    .filter(Post::author_id.eq(author.id))
    .update()
    .published(false)
    .await?;

search::sync(Post::query().filter(Post::author_id.eq(author.id))).await?;
```

<!-- `search::sync` accepts a model query, a single model (`&post`), or a list of models. It extracts their primary keys, re-queries the database through [`indexed`](#choosing-which-rows-are-searchable) in chunks of 500, upserts the rows that still match, and removes any keys that no longer exist or no longer match `indexed`. When `SEARCH_QUEUE=true`, it dispatches one queued job per 500 rows without debouncing. -->
`search::sync`은 모델 쿼리, 단일 모델(`&post`) 또는 모델 목록을 받습니다. 이들의 기본 키를 추출하고, [`indexed`](#choosing-which-rows-are-searchable)를 통해 500개씩 데이터베이스를 다시 조회하며, 여전히 일치하는 행을 업서트하고, 더 이상 존재하지 않거나 `indexed`에 더 이상 일치하지 않는 키를 제거합니다. `SEARCH_QUEUE=true`이면 디바운싱 없이 500개 행마다 큐 작업 하나를 디스패치합니다.

<!-- When you already have the IDs of records to remove, `Post::destroy(ids).await?` deletes them and syncs the index automatically. For a query-based bulk delete, `search::sync` can't see rows that were already deleted, so load the posts first, run the delete, and pass them to `search::sync` to remove them from the index: -->
제거할 레코드의 ID를 이미 가지고 있다면 `Post::destroy(ids).await?`이 해당 레코드를 삭제하고 인덱스를 자동으로 동기화합니다. 쿼리 기반 일괄 삭제의 경우 `search::sync`은 이미 삭제된 행을 볼 수 없으므로, 먼저 게시물을 로드하고 삭제를 실행한 다음 이를 `search::sync`에 전달하여 인덱스에서 제거하세요:

```rust
use laravel::search;

let posts = Post::query().filter(Post::author_id.eq(author.id));
let deleted = posts.get().await?;

posts.delete().await?;

search::sync(&deleted).await?;
```

<a name="pausing-syncing"></a>
<!-- ### Pausing syncing -->
### Pausing syncing

<!-- When you need to write many rows without syncing each one individually (like inside a seeder that imports the whole table afterward), wrap the writes in `search::without_syncing`: -->
각 행을 개별적으로 동기화하지 않고 여러 행을 써야 할 때는(예: 나중에 테이블 전체를 가져오는 시더 내부에서) 쓰기 작업을 `search::without_syncing`로 감싸세요:

```rust
use laravel::search;

search::without_syncing(async || {
    // Create the posts...
    Ok(())
})
.await?;
```

<!-- Other model event listeners continue to run inside `without_syncing`. Calling `search::sync` explicitly inside the closure still syncs the rows you pass to it. Writes performed inside a [database transaction](database.md#transactions) do not sync even after the transaction commits, whether `without_syncing` wraps the transaction or runs inside it. -->
다른 모델 이벤트 리스너는 `without_syncing` 안에서도 계속 실행됩니다. 클로저 안에서 `search::sync`를 명시적으로 호출하면 전달한 행은 여전히 동기화됩니다. `without_syncing`이 트랜잭션을 감싸거나 그 안에서 실행되든, [database transaction](database.md#transactions) 내부에서 수행한 쓰기는 트랜잭션이 커밋된 후에도 동기화되지 않습니다.

<!-- After a seeder that pauses syncing, or one that inserts rows with a bulk `insert`, run `search:import` so the index holds the new posts: -->
동기화를 일시 중지하는 시더나 일괄 `insert`로 행을 추가하는 시더를 실행한 뒤에는 `search:import`를 실행해 새 글을 인덱스에 반영하세요:

```shell
laravel db:seed
laravel search:import Post
```

<a name="importing-and-flushing"></a>
<!-- ### Importing and flushing -->
### Importing and flushing

<!-- When you make an existing model searchable or change its marks, run `search:import` to upsert every row returned by `indexed` in chunks of 500, updating existing documents in place. When `SEARCH_QUEUE=true`, Laravel queues one job per 500 rows instead. Pass the model's struct name or index name (with or without `SEARCH_PREFIX`): -->
기존 모델을 검색 가능하게 만들거나 필드 표시를 변경하면 `search:import`를 실행하세요. `indexed`가 반환하는 모든 행을 500개씩 upsert하며 기존 문서는 그 자리에서 업데이트합니다. `SEARCH_QUEUE=true`이면 대신 500개 행마다 하나의 잡을 큐에 등록합니다. 모델의 구조체 이름이나 인덱스 이름을 전달하세요(`SEARCH_PREFIX` 포함 여부 무관):

```shell
laravel search:import Post
```

<!-- To clear the index before importing (for example, to remove stale documents that no longer match `indexed`), pass `--fresh`. To remove every document from a model's index without re-importing, run `search:flush`: -->
가져오기 전에 인덱스를 비우려면(예를 들어 `indexed`와 더 이상 일치하지 않는 오래된 문서를 제거하려면) `--fresh`를 전달하세요. 다시 가져오지 않고 모델 인덱스의 모든 문서만 제거하려면 `search:flush`를 실행하세요:

```shell
laravel search:import Post --fresh
laravel search:flush Post
```

<!-- For a model that [declares embeddings](#embedding-your-models), `search:import` also regenerates embeddings for every row (including on the `database` engine, where it populates the `embedding` column). Run it after switching embedding models or changing the text a model embeds. Because Laravel calls your embedding provider in batches of 100 rows, importing a large table may take a while. -->
임베딩을 선언하는([declares embeddings](#embedding-your-models)) 모델에서는 `search:import`가 모든 행의 임베딩도 다시 생성합니다(`database` 엔진에서도 `embedding` 컬럼을 채웁니다). 임베딩 모델을 바꾸거나 모델이 임베딩할 텍스트를 변경한 후 실행하세요. Laravel은 임베딩 프로바이더를 100개 행씩 묶어 호출하므로 큰 테이블을 가져오는 데 시간이 걸릴 수 있습니다.

<a name="custom-engines"></a>
<!-- ## Custom engines -->
## Custom engines

<!-- If you want to use a search service that Laravel doesn't ship with, such as Algolia, implement `search::Engine` for your own type. An engine stores the documents Laravel sends and answers searches with the keys of matching rows. Laravel validates filters and orders against your marks before calling the engine, then loads the models for the returned keys: -->
Algolia처럼 Laravel에 기본 제공되지 않는 검색 서비스를 사용하려면 자체 타입에 `search::Engine`을 구현하세요. 엔진은 Laravel이 보내는 문서를 저장하고 검색에 일치하는 행의 키로 응답합니다. Laravel은 엔진을 호출하기 전에 표시된 필드를 기준으로 필터와 정렬의 유효성을 검증한 뒤, 반환된 키의 모델을 로드합니다:

```rust
use laravel::search::{Document, Engine, Hits, Index, Search};
use serde_json::Value;

pub struct Algolia {
    pub app_id: String,
}

impl Engine for Algolia {
    async fn upsert(
        &self,
        index: &Index,
        documents: &[Document],
    ) -> laravel::Result<()> {
        // Send the documents to Algolia...
        todo!()
    }

    async fn delete(&self, index: &Index, keys: &[Value]) -> laravel::Result<()> {
        // Remove the documents with these keys...
        todo!()
    }

    async fn search(&self, index: &Index, search: &Search) -> laravel::Result<Hits> {
        // Search Algolia and return the keys it finds...
        todo!()
    }

    async fn flush(&self, index: &Index) -> laravel::Result<()> {
        // Remove every document...
        todo!()
    }

    async fn sync_index(&self, index: &Index) -> laravel::Result<()> {
        // Create the index when it's missing, and send its settings...
        todo!()
    }

    async fn delete_index(&self, name: &str) -> laravel::Result<bool> {
        // Delete the index, returning whether it existed...
        todo!()
    }
}
```

<!-- Next, select the engine in `src/config/search.rs` using `EngineConfig::custom` and attach your settings struct: -->
다음으로 `src/config/search.rs`에서 `EngineConfig::custom`으로 엔진을 선택하고 설정 구조체를 연결하세요:

```rust
// src/config/search.rs
use laravel::config::search::{EngineConfig, Search};
use laravel::config::{self, Env};

#[derive(Debug)]
pub struct AlgoliaSettings {
    pub app_id: String,
}

#[config::section]
fn search(env: &Env) -> Search {
    let settings = AlgoliaSettings {
        app_id: env.get("ALGOLIA_APP_ID").unwrap_or_default(),
    };

    Search {
        engine: EngineConfig::custom("algolia").settings(settings).into(),
        ..Search::from_env(env)
    }
}
```

<!-- Finally, register the engine factory under the same name in `src/app.rs`. Laravel invokes the factory on the first search or sync and passes your settings through `definition.settings`: -->
마지막으로 `src/app.rs`에 같은 이름으로 엔진 팩토리를 등록하세요. Laravel은 첫 검색이나 동기화 시 팩토리를 호출하고 `definition.settings`로 설정을 전달합니다:

```rust
// src/app.rs
Application::configure()
    .with_services(|app| {
        app.search().extend("algolia", async |_app, definition| {
            let settings = definition.settings::<AlgoliaSettings>()?;

            Ok(Algolia {
                app_id: settings.app_id.clone(),
            })
        });
    })
```

<!-- A package may register a custom engine inside its [service provider's](packages.md#service-providers) `register` method instead. If `SEARCH_ENGINE` names an engine that no code registered, the application fails to start with an error naming it. -->
패키지는 대신 [service provider's](packages.md#service-providers) `register` 메서드 안에서 사용자 지정 엔진을 등록할 수 있습니다. `SEARCH_ENGINE`에 어떤 코드에서도 등록하지 않은 엔진 이름이 지정돼 있으면, 해당 이름을 알리는 오류와 함께 애플리케이션 시작이 실패합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Most tests of searchable models should run on the `database` engine. New applications pin `SEARCH_ENGINE=database` in `src/testing.rs`, so your tests use it even when your `.env` selects Meilisearch for development. The `database` engine searches your test database directly, so a test that creates a post and searches for it needs no search service and no setup beyond your usual [test database](testing.md#refreshing-the-database): -->
검색 가능한 모델의 테스트는 대부분 `database` 엔진에서 실행하는 것이 좋습니다. 새 애플리케이션은 `src/testing.rs`에서 `SEARCH_ENGINE=database`로 고정하므로, 개발용 `.env`에서 Meilisearch를 선택하더라도 테스트는 `database` 엔진을 사용합니다. 이 엔진은 테스트 데이터베이스를 직접 검색하므로, 글을 만들고 검색하는 테스트에는 검색 서비스가 필요하지 않으며 일반적인 [test database](testing.md#refreshing-the-database) 설정 외에 추가 설정도 필요하지 않습니다:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn the_search_page_finds_published_posts(
    app: Application,
) -> laravel::Result<()> {
    create!(Post { title: "Rust tips", published: true }).await?;
    create!(Post { title: "Rust drafts", published: false }).await?;

    app.get("/posts?q=rust")
        .await
        .assert_ok()
        .assert_json(json!({ "data": [{ "title": "Rust tips" }] }));

    Ok(())
}
```

<!-- A model that [declares its embeddings](#embedding-your-models) calls your embedder each time it syncs, even on the `database` engine, so these tests would call your embedding provider. When a test doesn't care about search (for example, a test of a post's edit form), run it on the `discard` engine instead. The `discard` engine indexes nothing, finds nothing, and never calls your embedder. To use it for every test, change the `SEARCH_ENGINE` override in `src/testing.rs`: -->
[declares its embeddings](#embedding-your-models)하는 모델은 `database` 엔진에서도 동기화할 때마다 임베더를 호출하므로, 이러한 테스트는 임베딩 프로바이더를 호출하게 됩니다. 검색과 관련 없는 테스트(예: 게시물 수정 폼 테스트)는 대신 `discard` 엔진에서 실행하세요. `discard` 엔진은 아무것도 인덱싱하지 않고, 아무것도 찾지 않으며, 임베더를 호출하지도 않습니다. 모든 테스트에서 이 엔진을 사용하려면 `src/testing.rs`의 `SEARCH_ENGINE` 재정의 값을 변경하세요:

```rust
// src/testing.rs
.with_envs([
    // ...
    ("SEARCH_ENGINE", "discard"),
])
```

<a name="testing-against-a-dedicated-engine"></a>
<!-- #### Testing against a dedicated engine -->
#### Testing against a dedicated engine

<!-- Engine-specific behavior (like Typesense's typo tolerance) only shows up against the real service. Keep those tests in a separate file like `tests/search_engines.rs` and mark them `#[ignore]`. Override `SEARCH_ENGINE` with `with_envs` and set a dedicated `SEARCH_PREFIX` (`test_blog_`, for example) so deleting the test index never touches your development indexes: -->
엔진별 동작(예: Typesense의 오타 허용)은 실제 서비스를 사용할 때만 나타납니다. 이러한 테스트는 `tests/search_engines.rs` 같은 별도 파일에 두고 `#[ignore]`로 표시하세요. `SEARCH_ENGINE`를 `with_envs`로 재정의하고 전용 `SEARCH_PREFIX`(예: `test_blog_`)를 설정하여 테스트 인덱스를 삭제해도 개발용 인덱스에 영향을 주지 않도록 하세요:

```rust
// tests/search_engines.rs
use laravel::model::create;
use laravel::testing::prelude::*;

fn app_on_typesense() -> Application {
    app::testing::configure()
        .with_envs([
            ("SEARCH_ENGINE", "typesense"),
            ("SEARCH_PREFIX", "test_blog_"),
        ])
        .create()
}

#[laravel::test(app = app_on_typesense)]
#[ignore = "needs Typesense"]
async fn typesense_tolerates_typos(app: Application) -> laravel::Result<()> {
    app.command("search:index Post").await.assert_successful();
    let post = create!(Post { title: "Carbonara at home" }).await?;

    let found = Post::search("carbonra").keys().await;
    app.command("search:delete-index Post").await.assert_successful();

    assert_eq!(found?, [post.id]);

    Ok(())
}
```

<!-- To run only this group, pass `--ignored`, and add `--test search_engines` to run only the tests in that file: -->
이 그룹만 실행하려면 `--ignored`를 전달하고, 해당 파일의 테스트만 실행하려면 `--test search_engines`를 추가하세요:

```shell
cargo test -- --ignored

cargo test --test search_engines -- --ignored
```

<!--
> [!NOTE]
> On MySQL and MariaDB, a full-text search can't see rows written inside an uncommitted transaction. Because tests using [`refresh_database`](testing.md#refreshing-the-database) roll back without committing, a test on MySQL or MariaDB doesn't find `full_text` matches. Test them on PostgreSQL.
-->
> [!NOTE]
> MySQL과 MariaDB에서는 전문 검색으로 커밋되지 않은 트랜잭션 내에서 작성된 행을 볼 수 없습니다. [`refresh_database`](testing.md#refreshing-the-database)를 사용하는 테스트는 커밋하지 않고 롤백하므로, MySQL이나 MariaDB에서 실행하는 테스트는 `full_text` 일치 항목을 찾지 못합니다. 이러한 항목은 PostgreSQL에서 테스트하세요.
