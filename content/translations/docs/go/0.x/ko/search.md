<!-- # Search -->
# Search

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Search engines](#search-engines)
    - [Creating indexes](#creating-indexes)
- [Making models searchable](#making-models-searchable)
    - [Search tags](#search-tags)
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

<!-- The `search` package can add full-text and semantic search to your [models](models.md). For example, a blog might let readers search posts by title and body while showing only published entries. You tag the fields a search should read on your model, and `search.Query` returns the matching models, ready to filter, order, and paginate like any model query: -->
`search` 패키지는 [models](models.md)에 전문 검색과 시맨틱 검색을 추가할 수 있습니다. 예를 들어 블로그에서 게시된 글만 보여주면서 독자가 제목과 본문으로 글을 검색하도록 할 수 있습니다. 검색이 읽어야 하는 모델 필드에 태그를 지정하면 `search.Query`가 일치하는 모델을 반환합니다. 다른 모델 쿼리처럼 필터링, 정렬, 페이지네이션을 적용할 수 있습니다.

```go
// models/post.go
package models

import "time"

type Post struct {
	ID        int64     `json:"id"`
	UserID    int64     `json:"user_id" search:"filterable"`
	Title     string    `json:"title" search:"text,weight=3"`
	Body      string    `json:"body" search:"fulltext"`
	Category  string    `json:"category" search:"filterable"`
	Published bool      `json:"published" search:"filterable"`
	CreatedAt time.Time `json:"created_at" search:"filterable,sortable"`
	UpdatedAt time.Time `json:"updated_at"`
}
```

<!-- A handler then passes the reader's search terms to `search.Query` to retrieve the matching posts: -->
그다음 핸들러가 독자의 검색어를 `search.Query`에 전달하여 일치하는 글을 조회합니다.

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	Limit(15).
	Get(r)
```

<!-- By default, Laravel uses the `database` engine, which runs each search directly against the model's table using `like` conditions and your database's full-text indexes on PostgreSQL, MySQL, and MariaDB. Because it requires no extra service and no separate copy of your data, it's a great place to get started. -->
기본적으로 Laravel은 `database` 엔진을 사용합니다. 이 엔진은 `like` 조건과 PostgreSQL, MySQL, MariaDB의 전문 인덱스를 사용해 모델 테이블에서 직접 검색을 실행합니다. 추가 서비스나 데이터의 별도 사본이 필요하지 않으므로 처음 시작하기에 적합합니다.

<!-- When your application outgrows database search, such as when readers expect typo tolerance or a table holds millions of rows, you may switch to [Meilisearch](#meilisearch), [Typesense](#typesense), or [Turbopuffer](#turbopuffer) by changing your environment variables. These services keep a dedicated index of your searchable rows, and Laravel keeps that index [in sync](#keeping-the-index-in-sync) when your models change. Your model definitions and search queries stay the same across engines. -->
독자가 오타 허용 기능을 기대하거나 테이블에 수백만 개의 행이 쌓이는 등 데이터베이스 검색만으로 애플리케이션의 요구를 충족하기 어려워지면 환경 변수를 변경해 [Meilisearch](#meilisearch), [Typesense](#typesense), [Turbopuffer](#turbopuffer)로 전환할 수 있습니다. 이 서비스들은 검색 가능한 행의 전용 인덱스를 유지하며, Laravel은 모델이 변경될 때 인덱스를 동기화합니다([in sync](#keeping-the-index-in-sync)). 모델 정의와 검색 쿼리는 엔진에 관계없이 동일하게 유지됩니다.

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- List a zero value of each searchable model in `Searchable` inside `bootstrap/app.go`: -->
`bootstrap/app.go`의 `Searchable`에 검색 가능한 각 모델의 제로값을 나열하세요.

```go
// bootstrap/app.go
Searchable: []any{models.Post{}},
```

<!-- Laravel validates each listed model's search tags when the application starts and returns an error if a model has no search tags or uses an unknown tag. -->
Laravel은 애플리케이션이 시작할 때 목록에 있는 각 모델의 검색 태그에 대한 유효성 검증을 수행하며, 검색 태그가 없거나 알 수 없는 태그를 사용한 모델이 있으면 오류를 반환합니다.

<!-- Laravel reads your search settings from environment variables. The defaults work for most applications: -->
Laravel은 환경 변수에서 검색 설정을 읽습니다. 기본값은 대부분의 애플리케이션에 적합합니다:

<!--
| Variable | Default | What it does |
| --- | --- | --- |
| `SEARCH_ENGINE` | `database` | Selects the search engine: `database`, `meilisearch`, `typesense`, `turbopuffer`, or `discard`. |
| `SEARCH_QUEUE` | `false` | Runs index syncs from a [queued job](#queueing-syncs) instead of during the request. |
| `SEARCH_PREFIX` | No prefix | Prepends text (`staging_`, for example) to every index name and sync lock key so applications that share a search service or cache don't collide. |
-->
| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `SEARCH_ENGINE` | `database` | 검색 엔진을 선택합니다: `database`, `meilisearch`, `typesense`, `turbopuffer` 또는 `discard`. |
| `SEARCH_QUEUE` | `false` | 요청 처리 중이 아니라 [queued job](#queueing-syncs)에서 인덱스 동기화를 실행합니다. |
| `SEARCH_PREFIX` | 접두사 없음 | 모든 인덱스 이름과 동기화 잠금 키 앞에 텍스트(예: `staging_`)를 붙여 검색 서비스나 캐시를 공유하는 애플리케이션 간에 충돌이 발생하지 않도록 합니다. |

<a name="search-engines"></a>
<!-- ### Search engines -->
### Search engines

<!-- The `database` engine searches PostgreSQL, MySQL, MariaDB, and SQLite directly and needs no extra environment variables. When you want to disable indexing and searching (for example, on a staging server that shares production's database), set `SEARCH_ENGINE=discard`. The `discard` engine stores nothing, finds nothing, and embeds nothing, so it never calls your [embedder](#embedding-your-models). -->
`database` 엔진은 PostgreSQL, MySQL, MariaDB, SQLite를 직접 검색하며 추가 환경 변수가 필요하지 않습니다. 인덱싱과 검색을 비활성화하려면(예: 프로덕션 데이터베이스를 공유하는 스테이징 서버에서) `SEARCH_ENGINE=discard`를 설정하세요. `discard` 엔진은 아무것도 저장하거나 찾거나 임베딩하지 않으므로 [embedder](#embedding-your-models)를 호출하지 않습니다.

<!-- To use a dedicated search service, set `SEARCH_ENGINE` along with that service's credentials in your `.env` file. -->
전용 검색 서비스를 사용하려면 `.env` 파일에 해당 서비스의 인증 정보와 함께 `SEARCH_ENGINE`를 설정하세요.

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
TYPESENSE_HOST=127.0.0.1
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
TURBOPUFFER_API_KEY=tpuf_your_key
TURBOPUFFER_REGION=gcp-us-central1
```

<a name="creating-indexes"></a>
<!-- ### Creating indexes -->
### Creating indexes

<!-- Dedicated search engines track index settings derived from your [search tags](#search-tags), including which fields are searchable, filterable, and sortable. Run `search:index` to create missing indexes and push those settings: -->
전용 검색 엔진은 검색, 필터링, 정렬이 가능한 필드 등 [search tags](#search-tags)에서 파생된 인덱스 설정을 추적합니다. `search:index`를 실행하여 누락된 인덱스를 생성하고 해당 설정을 전송하세요:

```shell
laravel search:index
```

<!-- Whether you need to run `search:index` up front depends on the engine: -->
`search:index`를 미리 실행해야 하는지는 엔진에 따라 달라집니다:

<!--
- **Meilisearch** requires `search:index` before filtering, sorting, or using embedders, because Meilisearch rejects filters and sorts until those settings are pushed. Laravel waits for the settings update to finish so searches immediately after a deploy use them.
- **Typesense** creates a missing collection automatically on the first write, so you only need `search:index` when adding new tagged fields to an existing collection.
- **Turbopuffer** creates the namespace and applies your schema automatically on every write, so you can start writing documents immediately without running `search:index` first (running it pushes schema changes ahead of the next write).
- **`database` and `discard`** keep no separate indexes, so `search:index` and `search:delete-index` report that there is nothing to do.
-->
- **Meilisearch**는 설정이 반영되기 전에는 필터링과 정렬을 거부하므로 필터링, 정렬, 임베더 사용에 앞서 `search:index`를 실행해야 합니다. Laravel은 배포 직후의 검색에도 설정이 적용되도록 설정 업데이트가 완료될 때까지 기다립니다.
- **Typesense**는 첫 쓰기 시 없는 컬렉션을 자동으로 생성하므로 기존 컬렉션에 새 태그 필드를 추가할 때만 `search:index`가 필요합니다.
- **Turbopuffer**는 쓰기마다 네임스페이스를 생성하고 스키마를 자동으로 적용하므로, `search:index`를 먼저 실행하지 않아도 바로 문서를 쓰기 시작할 수 있습니다(실행하면 다음 쓰기에 앞서 스키마 변경이 반영됩니다).
- **`database`와 `discard`** 엔진은 별도 인덱스를 유지하지 않으므로, `search:index`와 `search:delete-index`는 수행할 작업이 없다고 알립니다.

<!-- Neither Typesense nor Turbopuffer can change the type of an existing field, so after changing a tagged field's Go type, run `search:delete-index`, `search:index`, and `search:import` to rebuild the index. Running `search:index` again is safe when nothing changed, so you may still include it in your deploy script before `search:import`. -->
Typesense와 Turbopuffer는 기존 필드의 타입을 변경할 수 없으므로 태그가 있는 필드의 Go 타입을 바꾼 뒤에는 `search:delete-index`, `search:index`, `search:import`를 실행하여 인덱스를 다시 만드세요. 변경 사항이 없어도 `search:index`를 다시 실행하는 것은 안전하므로 배포 스크립트에서 `search:import` 앞에 계속 포함해도 됩니다.

<!-- To create or update indexes for specific models, pass their names: -->
특정 모델의 인덱스를 생성하거나 갱신하려면 해당 이름을 전달하세요.

```shell
laravel search:index Post
```

<!-- Searching an index that doesn't exist yet returns empty results rather than failing, so pages keep working before your first import. If searches on a new server find nothing at all, check that `SEARCH_PREFIX` matches the prefix used when creating the indexes. -->
아직 존재하지 않는 인덱스를 검색하면 오류가 발생하는 대신 빈 결과가 반환되므로 처음으로 데이터를 가져오기 전에도 페이지가 계속 작동합니다. 새 서버에서 검색 결과가 전혀 나오지 않으면 `SEARCH_PREFIX`가 인덱스를 생성할 때 사용한 접두사와 일치하는지 확인하세요.

<!-- To delete an index along with all of its documents and settings (for example, after renaming an index with `SearchIndex`), run `search:delete-index` with the model's name or the index's name. `SEARCH_PREFIX` is added automatically unless the name already starts with it: -->
인덱스와 그 안의 모든 문서 및 설정을 삭제하려면(예: `SearchIndex`로 인덱스 이름을 변경한 후) 모델 이름이나 인덱스 이름을 지정하여 `search:delete-index`를 실행하세요. 이름이 이미 `SEARCH_PREFIX`로 시작하지 않는 한 해당 접두사가 자동으로 추가됩니다:

```shell
laravel search:delete-index Post
laravel search:delete-index old_posts
```

<!-- When the index doesn't exist, the command says there's nothing to delete and still succeeds, so deploy scripts that clean up old indexes can run safely more than once. -->
인덱스가 없으면 명령어는 삭제할 것이 없다고 알리고 성공으로 끝납니다. 따라서 오래된 인덱스를 정리하는 배포 스크립트를 안전하게 여러 번 실행할 수 있습니다.

<a name="making-models-searchable"></a>
<!-- ## Making models searchable -->
## Making models searchable

<!-- To make a model searchable, add `search` struct tags to the fields that searches read and list a zero value of the model in `Searchable` in `bootstrap/app.go`: -->
모델을 검색 가능하게 하려면 검색이 읽는 필드에 `search` 구조체 태그를 추가하고 `bootstrap/app.go`의 `Searchable`에 모델의 제로값을 나열하세요.

```go
// models/post.go
package models

type Post struct {
	ID        int64  `json:"id"`
	Title     string `json:"title" search:"text"`
	Published bool   `json:"published" search:"filterable"`
}
```

<a name="search-tags"></a>
<!-- ### Search tags -->
### Search tags

<!-- A search reads only the fields you tag, so untagged columns such as `stripe_customer_id` stay out of your index. Tagging a field `text` marks it as searchable text. To rank matches in one text field higher than another (on engines that support field weights), add `weight=N`: -->
검색은 태그를 지정한 필드만 읽으므로 `stripe_customer_id`처럼 태그가 없는 컬럼은 인덱스에 포함되지 않습니다. 필드에 `text` 태그를 지정하면 검색 가능한 텍스트로 표시됩니다. 필드 가중치를 지원하는 엔진에서 한 텍스트 필드의 일치 결과를 다른 필드보다 높게 평가하려면 `weight=N`을 추가하세요.

```go
// models/post.go
package models

type Post struct {
	ID    int64  `json:"id"`
	Title string `json:"title" search:"text,weight=3"`
	Body  string `json:"body" search:"text"`
}
```

<!-- Filtering and ordering also require tags, because a search can only filter or sort on fields that the index tracks. Tag a field `filterable` to make it filterable in search queries, and `sortable` to make it sortable. Combine tags with commas (`search:"filterable,sortable"` or `search:"text,filterable"`). -->
검색에서는 인덱스가 추적하는 필드만 필터링하거나 정렬할 수 있으므로 필터링과 정렬에도 태그가 필요합니다. 검색 쿼리에서 필드를 필터링할 수 있게 하려면 `filterable` 태그를, 정렬할 수 있게 하려면 `sortable` 태그를 지정하세요. 태그는 쉼표로 조합하세요(`search:"filterable,sortable"` 또는 `search:"text,filterable"`).

<!-- Each search tag controls how the index treats that field: -->
각 검색 태그는 인덱스가 해당 필드를 처리하는 방식을 제어합니다:

<!--
| Tag | Purpose |
| --- | --- |
| `text` | Marks the field as searchable text. |
| `weight=N` | Ranks matches in this text field higher than lighter fields on engines that support weights. |
| `filterable` | Makes the field available for search filters. |
| `sortable` | Makes the field available for sorting search results. |
-->
| 태그 | 용도 |
| --- | --- |
| `text` | 필드를 검색 가능한 텍스트로 표시합니다. |
| `weight=N` | 가중치를 지원하는 엔진에서 이 텍스트 필드의 일치 항목에 가중치가 더 낮은 필드의 일치 항목보다 높은 순위를 부여합니다. |
| `filterable` | 검색 필터에서 필드를 사용할 수 있게 합니다. |
| `sortable` | 검색 결과를 정렬하는 데 해당 필드를 사용할 수 있게 합니다. |

<!-- Text tags apply to string fields, and every searchable model needs at least one. `filterable` and `sortable` apply to strings, numbers, booleans, `time.Time` fields, and types that marshal to text (like `uuid.UUID`). The model's primary key is always indexed and can be filtered or sorted without a tag. Primary keys can't be tagged for text search; if a query might be an ID, look the row up by primary key in your handler instead. -->
텍스트 태그는 문자열 필드에 적용되며, 검색 가능한 모든 모델에는 이 태그가 지정된 필드가 하나 이상 필요합니다. `filterable` 및 `sortable`은 문자열, 숫자, 불리언, `time.Time` 필드와 텍스트로 마샬링되는 타입(예: `uuid.UUID`)에 적용됩니다. 모델의 기본 키는 항상 인덱싱되며 태그 없이도 필터링하거나 정렬할 수 있습니다. 기본 키에는 텍스트 검색용 태그를 지정할 수 없습니다. 검색어가 ID일 가능성이 있다면 대신 핸들러에서 기본 키로 행을 조회하세요.

<a name="engine-specific-behavior"></a>
<!-- ### Engine-specific behavior -->
### Engine-specific behavior

<!-- While your model definitions and search queries stay the same across engines, each engine has its own strengths and nuances when matching text, indexing fields, and sorting results. Keep the following details in mind when choosing or switching engines. -->
모델 정의와 검색 쿼리는 모든 엔진에서 동일하지만, 텍스트 일치, 필드 인덱싱, 결과 정렬에서 엔진마다 장점과 세부 동작이 다릅니다. 엔진을 선택하거나 전환할 때 다음 사항을 염두에 두세요.

<a name="database-engine"></a>
<!-- #### Database -->
#### Database

<!-- On the `database` engine, `text` runs a case-insensitive substring `like` match (`%terms%`) and `weight=N` is ignored. For better performance or stricter matching on database queries, you may use two additional text tags: -->
`database` 엔진에서 `text`는 대소문자를 구분하지 않는 부분 문자열 `like` 일치 검색(`%terms%`)을 수행하며, `weight=N`는 무시됩니다. 데이터베이스 쿼리의 성능을 높이거나 더 엄격한 일치 조건을 적용하려면 두 가지 텍스트 태그를 추가로 사용할 수 있습니다:

<!--
- `prefix` runs a prefix `like` match (`terms%`) that can use a standard index, which fits fields like email addresses or slugs.
- `fulltext` runs a word-based full-text search ranked by relevance, which fits long text like bios or article bodies.
-->
- `prefix`는 표준 인덱스를 사용할 수 있는 접두사 `like` 일치 검색(`terms%`)을 수행하며, 이메일 주소나 슬러그 같은 필드에 적합합니다.
- `fulltext`는 관련도순으로 순위를 매기는 단어 기반 전문 검색을 수행하며, 약력이나 기사 본문 같은 긴 텍스트에 적합합니다.

```go
// models/user.go
package models

type User struct {
	ID    int64  `json:"id"`
	Name  string `json:"name" search:"text"`
	Email string `json:"email" search:"prefix"`
	Bio   string `json:"bio" search:"fulltext"`
}
```

<!-- Dedicated engines treat `prefix` and `fulltext` the same as `text`, because they already handle tokenization, prefix matching, and full-text indexing automatically. -->
전용 엔진은 이미 토큰화, 접두사 일치, 전문 인덱싱을 자동으로 처리하므로 `prefix`와 `fulltext`를 `text`와 동일하게 취급합니다.

<!-- A `fulltext` field requires a full-text index on PostgreSQL, MySQL, and MariaDB. Create it in a migration with [`table.FullText`](schema.md#creating-indexes): -->
PostgreSQL, MySQL, MariaDB의 `fulltext` 필드에는 전문 인덱스가 필요합니다. 마이그레이션에서 [`table.FullText`](schema.md#creating-indexes)로 생성하세요.

```go
table.Text("body")
table.FullText("body")
```

<a name="meilisearch-and-typesense"></a>
<!-- #### Meilisearch and Typesense -->
#### Meilisearch and Typesense

<!-- Meilisearch and Typesense match whole words and word prefixes with typo tolerance rather than arbitrary substrings, so `onara` won't match "Editorial Carbonara", while `otw` matches "Taylor Otwell". -->
Meilisearch와 Typesense는 임의의 부분 문자열 대신 오타를 허용하면서 전체 단어와 단어 접두사를 일치시킵니다. 따라서 `onara`는 "Editorial Carbonara"와 일치하지 않지만, `otw`는 "Taylor Otwell"과 일치합니다.

<!-- On Typesense, primary keys are stored as text, so searches can't sort by the primary key or filter it with `WhereLt`, `WhereLe`, `WhereGt`, or `WhereGe` (only `WhereEq`, `WhereNe`, `WhereIn`, and `WhereNotIn`). -->
Typesense에서 기본 키는 텍스트로 저장되므로 검색 시 기본 키로 정렬하거나 `WhereLt`, `WhereLe`, `WhereGt`, `WhereGe`로 필터링할 수 없습니다. `WhereEq`, `WhereNe`, `WhereIn`, `WhereNotIn`만 사용할 수 있습니다.

<a name="turbopuffer-engine"></a>
<!-- #### Turbopuffer -->
#### Turbopuffer

<!-- Turbopuffer matches whole words and treats the last word of the search terms as a prefix. Turbopuffer does not support sorting queries that have search terms, so `OrderBy`, `Latest`, and `Oldest` return an error there unless the search terms are blank. -->
Turbopuffer는 전체 단어를 일치시키며 검색어의 마지막 단어는 접두사로 취급합니다. Turbopuffer는 검색어가 있는 쿼리의 정렬을 지원하지 않으므로 검색어가 비어 있지 않으면 `OrderBy`, `Latest`, `Oldest`가 오류를 반환합니다.

<a name="naming-the-index"></a>
<!-- ### Naming the index -->
### Naming the index

<!-- By default, each searchable model's index is named after its table, with `SEARCH_PREFIX` in front. On the `database` engine, the index is the table itself. If you'd like a different index name (for example, when two models share one table), define a `SearchIndex` method on the model: -->
기본적으로 검색 가능한 각 모델의 인덱스 이름은 테이블 이름 앞에 `SEARCH_PREFIX`를 붙인 형태입니다. `database` 엔진에서는 테이블 자체가 인덱스입니다. 다른 인덱스 이름을 사용하려면(예: 두 모델이 하나의 테이블을 공유하는 경우) 모델에 `SearchIndex` 메서드를 정의하세요:

```go
func (Post) SearchIndex() string {
	return "articles"
}
```

<a name="choosing-which-rows-are-searchable"></a>
<!-- ### Choosing which rows are searchable -->
### Choosing which rows are searchable

<!-- By default, every row in the model's table is searchable. When only some rows should appear in search results (like published posts and never drafts), define a `SearchIndexed` method on the model. It receives the model's query and narrows it. Every search, sync, and import starts from the query it returns, so drafts never appear even without `WhereEq("published", true)`: -->
기본적으로 모델 테이블의 모든 행을 검색할 수 있습니다. 일부 행만 검색 결과에 표시해야 한다면(예: 게시된 글만 표시하고 초안은 절대 표시하지 않는 경우) 모델에 `SearchIndexed` 메서드를 정의하세요. 이 메서드는 모델의 쿼리를 받아 범위를 좁힙니다. 모든 검색, 동기화 및 가져오기는 이 메서드가 반환하는 쿼리에서 시작하므로, `WhereEq("published", true)`가 없어도 초안은 절대 표시되지 않습니다:

```go
func (Post) SearchIndexed(q *model.Builder[Post]) *model.Builder[Post] {
	return q.WhereEq("published", true)
}
```

<!-- Because `SearchIndexed` uses an ordinary model query, it supports any condition as well as eager loading with `With`. -->
`SearchIndexed`는 일반 모델 쿼리를 사용하므로 모든 조건과 `With`를 통한 즉시 로딩을 지원합니다.

<a name="searching"></a>
<!-- ## Searching -->
## Searching

<!-- Call `search.Query` with the model type and the terms to look for, then run it with a terminal method such as `Get`, `First`, `Keys`, `Paginate`, or `SimplePaginate`. By default, results are ranked by relevance. For example, this handler reads the `q` query parameter using [`r.Query`](requests.md#query-string-input) and returns the matching posts as JSON: -->
모델 타입과 검색어로 `search.Query`를 호출하고 `Get`, `First`, `Keys`, `Paginate`, `SimplePaginate` 같은 종료 메서드로 실행하세요. 기본적으로 결과는 관련도순으로 정렬됩니다. 예를 들어 다음 핸들러는 [`r.Query`](requests.md#query-string-input)로 `q` 쿼리 파라미터를 읽고 일치하는 글을 JSON으로 반환합니다.

```go
// handlers/posts/index.go
package posts

import (
	"go.laravel.com/search"
	"go.laravel.com/web"

	"app/models"
)

type PostSearch struct {
	Q string `json:"q"`
}

func Index(r *web.Request) *web.Response {
	params, err := r.Query[PostSearch]()
	if err != nil {
		return web.Fail(err)
	}

	posts, err := search.Query[models.Post](params.Q).Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}
```

<!-- Besides `Get`, you may fetch only the best match, cap the number of results, or retrieve only the matching primary keys without loading the models: -->
`Get` 외에도 가장 잘 일치하는 결과 하나만 가져오거나 결과 수를 제한하거나 모델을 로드하지 않고 일치하는 기본 키만 조회할 수 있습니다.

```go
post, err := search.Query[models.Post]("carbonara").First(r)

posts, err := search.Query[models.Post]("carbonara").Limit(5).Get(r)

ids, err := search.Query[models.Post]("carbonara").Keys(r)
```

<!-- `First` returns a `*db.NotFoundError` (which responds with a `404`) when nothing matches. To paginate results, call `Paginate` or `SimplePaginate`, as covered in [Pagination](#pagination). -->
일치하는 결과가 없으면 `First`는 `404`로 응답하는 `*db.NotFoundError`를 반환합니다. 결과에 페이지네이션을 적용하려면 [Pagination](#pagination)에서 설명하는 `Paginate` 또는 `SimplePaginate`를 호출하세요.

<a name="filtering-and-ordering"></a>
<!-- ### Filtering and ordering -->
### Filtering and ordering

<!-- A search accepts the same filter conditions as a model query. Use `WhereEq`, `WhereNe`, `WhereLt`, `WhereLe`, `WhereGt`, and `WhereGe` to compare a column with a value, and `WhereIn` or `WhereNotIn` to compare against a slice of values: -->
검색은 모델 쿼리와 동일한 필터 조건을 받습니다. 컬럼과 값을 비교하려면 `WhereEq`, `WhereNe`, `WhereLt`, `WhereLe`, `WhereGt`, `WhereGe`를 사용하고, 값의 슬라이스와 비교하려면 `WhereIn`이나 `WhereNotIn`을 사용하세요.

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	WhereNe("user_id", user.ID).
	WhereGe("created_at", time.Now().AddDate(0, 0, -30)).
	Limit(20).
	Get(r)
```

<!-- By default, results are ranked by relevance. To sort by a different field, call `OrderBy` or `OrderByDesc`. `Latest()` and `Oldest()` sort by `created_at` unless you pass another column, as in `Latest("published_at")`. Tag the column you use with `search:"sortable"`: -->
기본적으로 결과는 관련도순으로 정렬됩니다. 다른 필드를 기준으로 정렬하려면 `OrderBy` 또는 `OrderByDesc`을 호출합니다. `Latest()`와 `Oldest()`는 `Latest("published_at")`처럼 다른 컬럼을 전달하지 않으면 `created_at`를 기준으로 정렬합니다. 사용할 컬럼에 `search:"sortable"` 태그를 지정합니다:

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	Latest().
	Get(r)
```

<!-- Foreign keys are among the most common filters (for example, scoping documents to the current team in a multi-tenant application). Tag the foreign key `search:"filterable"` and filter by it on every search: -->
외래 키는 가장 흔히 사용하는 필터 중 하나입니다(예: 멀티테넌트 애플리케이션에서 문서 범위를 현재 팀으로 제한하는 경우). 외래 키에 `search:"filterable"` 태그를 지정하고 모든 검색에서 이 키로 필터링하세요:

```go
type Document struct {
	ID     int64  `json:"id"`
	TeamID int64  `json:"team_id" search:"filterable"`
	Title  string `json:"title" search:"text"`
}

documents, err := search.Query[models.Document](terms).
	WhereEq("team_id", team.ID).
	Paginate(r, r.Page(15))
```

<!-- If a reader can pick a category beside the search box, use `WhereEqIf` to filter by category only when they choose one. The first argument decides whether Laravel adds the filter, so you can also filter by values like `0` or `false`: -->
검색창 옆에서 독자가 카테고리를 선택할 수 있다면, `WhereEqIf`을 사용하여 카테고리를 선택한 경우에만 필터링합니다. 첫 번째 인수에 따라 Laravel이 필터를 추가할지 결정되므로, `0` 또는 `false`와 같은 값으로도 필터링할 수 있습니다:

```go
type PostSearch struct {
	Q        string `json:"q"`
	Category string `json:"category"`
}

params, err := r.Query[PostSearch]()
if err != nil {
	return web.Fail(err)
}

posts, err := search.Query[models.Post](params.Q).
	WhereEq("published", true).
	WhereEqIf(params.Category != "", "category", params.Category).
	Paginate(r, r.Page(15))
```

<!-- When several clauses depend on the same condition, pass a callback to `When`. For example, if a signed-in author checks "Only my posts", you may limit the search to their posts and show the newest ones first: -->
여러 절이 같은 조건에 따라 적용되는 경우 `When`에 콜백을 전달합니다. 예를 들어 로그인한 작성자가 "Only my posts"를 선택하면 검색을 해당 작성자의 게시물로 제한하고 최신 게시물부터 표시할 수 있습니다:

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	When(onlyMine, func(q *search.Builder[models.Post]) *search.Builder[models.Post] {
		return q.WhereEq("user_id", user.ID).Latest()
	}).
	Get(r)
```

<!-- Pass each filter a value of the field's type, such as an integer for `team_id`, a `bool` for `published`, or a `time.Time` for `created_at`. Laravel sends the value to the engine as you pass it, converting a `time.Time` to the Unix seconds the index holds, so parse a date or a number read from the query string before you filter by it. -->
각 필터에 필드 타입에 맞는 값을 전달하세요. 예를 들어 `team_id`에는 정수를, `published`에는 `bool`를, `created_at`에는 `time.Time`를 전달합니다. Laravel은 전달받은 값을 그대로 엔진에 보내며, `time.Time`는 인덱스에 저장된 Unix 시간(초)으로 변환합니다. 따라서 쿼리 문자열에서 읽은 날짜나 숫자는 필터링에 사용하기 전에 파싱하세요.

<!-- Each `Where` method adds a condition that every match must pass. To match any of several values of one field (like posts in either of two categories), use `WhereIn`: -->
각 `Where` 메서드는 모든 검색 결과가 충족해야 하는 조건을 추가합니다. 한 필드의 여러 값 중 하나와 일치하는 항목(예: 두 카테고리 중 어느 하나에 속하는 게시물)을 찾으려면 `WhereIn`을 사용하세요:

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	WhereIn("category", []string{"go", "rust"}).
	Get(r)
```

<!-- A search may filter only by the primary key or fields tagged `filterable`, and sort only by the primary key or fields tagged `sortable`. -->
검색은 기본 키나 `filterable` 태그가 있는 필드로만 필터링할 수 있고, 기본 키나 `sortable` 태그가 있는 필드로만 정렬할 수 있습니다.

<a name="loading-relationships"></a>
<!-- ### Loading relationships -->
### Loading relationships

<!-- Because a search returns ordinary models, you may eager-load their [relationships](model-relationships.md) with `With`, as you would on a model query: -->
검색은 일반 모델을 반환하므로 모델 쿼리에서처럼 `With`로 [relationships](model-relationships.md)를 즉시 로딩할 수 있습니다.

```go
posts, err := search.Query[models.Post](terms).
	With("user").
	Paginate(r, r.Page(15))
```

<!-- To eager-load a relationship on every search of the model, call `With` inside [`SearchIndexed`](#choosing-which-rows-are-searchable). -->
모델을 검색할 때마다 연관관계를 즉시 로딩하려면 [`SearchIndexed`](#choosing-which-rows-are-searchable) 안에서 `With`를 호출하세요.

<a name="pagination"></a>
<!-- ### Pagination -->
### Pagination

<!-- To paginate search results, call `Paginate` or `SimplePaginate`. Both return the same `*pagination.Paginator` and `*pagination.SimplePaginator` types described in the [pagination guide](pagination.md). Their page links keep the request's entire query string, so page 2 of `/posts?q=carbonara&sort=new` links to `/posts?q=carbonara&sort=new&page=2`: -->
검색 결과에 페이지네이션을 적용하려면 `Paginate` 또는 `SimplePaginate`를 호출하세요. 각각 [pagination guide](pagination.md)에서 설명한 것과 동일한 `*pagination.Paginator`와 `*pagination.SimplePaginator` 타입을 반환합니다. 페이지 링크는 요청의 전체 쿼리 문자열을 유지하므로 `/posts?q=carbonara&sort=new`의 2페이지는 `/posts?q=carbonara&sort=new&page=2`로 연결됩니다.

```go
posts, err := search.Query[models.Post](terms).
	WhereEq("published", true).
	Paginate(r, r.Page(15))
```

<!-- `Paginate` counts every matching row so it can display the total number of pages. If you only need previous and next links, call `SimplePaginate` to skip the count. -->
`Paginate`는 총 페이지 수를 표시할 수 있도록 일치하는 모든 행의 수를 셉니다. 이전 및 다음 링크만 필요하다면 `SimplePaginate`를 호출하여 집계를 건너뛰세요.

<a name="engine-options"></a>
<!-- ### Engine options -->
### Engine options

<!-- Each search service offers features that Laravel doesn't wrap, such as Meilisearch's facets for counting matches per field value. Pass the service's own parameters with `Options`, which merges them into the outgoing request, and call `Raw` when you need the service's full JSON response as a `map[string]any`. The `database` engine sends no request, so a search with `Options` or `Raw` returns an error there. In this example, a handler counts matching posts by author: -->
각 검색 서비스에는 필드 값별 일치 결과 수를 세는 Meilisearch의 패싯처럼 Laravel이 감싸지 않는 기능이 있습니다. 서비스 고유의 파라미터를 `Options`에 전달하면 발신 요청에 병합됩니다. 서비스의 전체 JSON 응답이 `map[string]any`로 필요하면 `Raw`를 호출하세요. `database` 엔진은 요청을 보내지 않으므로 `Options`나 `Raw`가 있는 검색은 오류를 반환합니다. 다음 예제의 핸들러는 작성자별로 일치하는 글 수를 셉니다.

```go
results, err := search.Query[models.Post](terms).
	Options(map[string]any{"facets": []string{"user_id"}}).
	Raw(r)
if err != nil {
	return web.Fail(err)
}

return web.JSON(results["facetDistribution"])
```

<!-- Any option with the same name as a parameter Laravel sends replaces Laravel's value. For example, passing Meilisearch's `filter` or Typesense's `filter_by` replaces Laravel's generated filters, and passing a paging option like `per_page` overrides `Limit` and `Paginate`. -->
Laravel이 보내는 매개변수와 이름이 같은 옵션은 Laravel의 값을 대체합니다. 예를 들어 Meilisearch의 `filter` 또는 Typesense의 `filter_by`을 전달하면 Laravel이 생성한 필터가 대체되고, `per_page` 같은 페이지 처리 옵션을 전달하면 `Limit` 및 `Paginate`보다 우선 적용됩니다.

<!-- Passing a native filter option is also how you express `OR` conditions across different fields. Because it replaces every filter Laravel builds (including tenant filters like `team_id`), include all required conditions in the expression. For example, on Meilisearch, with `team_id`, `shared`, and `owner_id` tagged `filterable`: -->
네이티브 필터 옵션을 전달하면 서로 다른 필드에 걸친 `OR` 조건도 표현할 수 있습니다. 이 옵션은 Laravel이 구성하는 모든 필터(`team_id` 같은 테넌트 필터 포함)를 대체하므로, 필요한 모든 조건을 표현식에 포함하세요. 예를 들어 Meilisearch에서 `team_id`, `shared`, `owner_id`에 `filterable` 태그가 지정되어 있다면:

```go
filter := fmt.Sprintf(
	"team_id = %d AND (shared = true OR owner_id = %d)",
	team.ID,
	user.ID,
)

documents, err := search.Query[models.Document](terms).
	Options(map[string]any{"filter": filter}).
	Get(r)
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

<!-- To make a model searchable by meaning, define `SearchEmbeddingDimensions` on it, returning the number of dimensions your embedding model produces (1,536 for OpenAI's `text-embedding-3-small`, for example): -->
모델을 의미로 검색할 수 있게 하려면 모델에 `SearchEmbeddingDimensions`을 정의하고, 임베딩 모델이 생성하는 차원 수(예: OpenAI의 `text-embedding-3-small`는 1,536)를 반환하도록 하세요:

```go
// models/post.go
func (Post) SearchEmbeddingDimensions() int {
	return 1536
}
```

<!-- How Laravel stores those vectors depends on your search engine: -->
Laravel이 이 벡터를 저장하는 방식은 검색 엔진에 따라 달라집니다:

<!--
- **Meilisearch, Typesense, and Turbopuffer** store each model's embedding directly in the search index alongside its other fields, so your database table needs no `embedding` column. After adding `SearchEmbeddingDimensions`, run `search:index` (on Meilisearch and Typesense) so the index includes the vector field, then run [`search:import`](#importing-and-flushing) to embed existing rows.
- **`database`** stores each model's embedding in a vector column named `embedding` on the model's table (supported on PostgreSQL with pgvector and MariaDB 11.7+).
-->
- **Meilisearch, Typesense, and Turbopuffer**는 각 모델의 임베딩을 다른 필드와 함께 검색 인덱스에 직접 저장하므로 데이터베이스 테이블에 `embedding` 컬럼이 필요하지 않습니다. `SearchEmbeddingDimensions`를 추가한 뒤 Meilisearch와 Typesense에서는 `search:index`를 실행하여 인덱스에 벡터 필드를 포함하고, [`search:import`](#importing-and-flushing)를 실행하여 기존 행을 임베딩하세요.
- **`database`** 엔진은 각 모델의 임베딩을 모델 테이블의 `embedding`이라는 벡터 컬럼에 저장합니다(pgvector가 있는 PostgreSQL과 MariaDB 11.7+에서 지원).

<a name="storing-embeddings-in-your-database"></a>
<!-- #### Storing embeddings in your database -->
#### Storing embeddings in your database

<!-- If you're using the `database` engine, add a nullable `embedding` vector column with the same number of dimensions in a migration. Your model struct doesn't need a field for it. On PostgreSQL, call `schema.EnsureVectorExtension` first to install pgvector if needed: -->
`database` 엔진을 사용한다면 마이그레이션에서 같은 차원 수의 nullable `embedding` 벡터 컬럼을 추가하세요. 모델 구조체에는 이에 대응하는 필드가 필요하지 않습니다. PostgreSQL에서는 먼저 `schema.EnsureVectorExtension`을 호출하여 필요한 경우 pgvector를 설치하세요.

```go
// database/migrations/2026_11_21_090000_add_embedding_to_posts_table.go
func addEmbeddingToPostsTable(ctx context.Context) error {
	if err := schema.EnsureVectorExtension(ctx); err != nil {
		return err
	}

	return schema.Alter(ctx, "posts", func(table *schema.Blueprint) {
		table.Vector("embedding", 1536).Nullable()
	})
}
```

<!-- On PostgreSQL, you may chain `.Index()` (or call `table.VectorIndex("embedding")`) to add an HNSW vector index for faster semantic searches on large tables. To learn more, check out the [schema builder guide's section on vector columns](schema.md#vector-columns): -->
PostgreSQL에서는 `.Index()`를 체이닝하거나 `table.VectorIndex("embedding")`를 호출하여 HNSW 벡터 인덱스를 추가할 수 있습니다. 대형 테이블에서 시맨틱 검색을 더 빠르게 수행할 수 있습니다. 자세한 내용은 [schema builder guide's section on vector columns](schema.md#vector-columns)를 확인하세요.

```go
table.Vector("embedding", 1536).Nullable().Index()
```

<a name="registering-an-embedder"></a>
<!-- #### Registering an embedder -->
#### Registering an embedder

<!-- Laravel generates embeddings automatically using the [AI SDK](ai.md#embeddings) with your configured `AI_EMBEDDINGS_PROVIDER` and the dimensions returned by `SearchEmbeddingDimensions`, with document and query hints and caching handled for you. No extra setup in `bootstrap/app.go` is needed. -->
Laravel은 설정된 `AI_EMBEDDINGS_PROVIDER`와 `SearchEmbeddingDimensions`가 반환하는 차원 수를 사용하여 [AI SDK](ai.md#embeddings)로 임베딩을 자동 생성하며, 문서 및 쿼리 힌트와 캐싱도 처리합니다. `bootstrap/app.go`에서 별도로 설정할 필요는 없습니다.

<!-- If you want to override the embedder used by search (for example, to target a different provider or model), implement `search.Embedder` (returning one `db.Vector` per input text in the same order) and register it as `SearchEmbedder` in `bootstrap/app.go`: -->
검색에 사용되는 임베더를 재정의하려면(예를 들어 다른 프로바이더나 모델을 대상으로 지정하려면) `search.Embedder`를 구현하고(입력 텍스트마다 하나의 `db.Vector`를 동일한 순서로 반환) `bootstrap/app.go`에 `SearchEmbedder`로 등록합니다:

```go
// services/embedder.go
package services

import (
	"context"

	"go.laravel.com/ai"
	"go.laravel.com/db"
)

type Embedder struct{}

func (Embedder) Embed(ctx context.Context, texts []string) ([]db.Vector, error) {
	res, err := ai.Embeddings(texts...).
		Provider("openai").
		Dimensions(1536).
		Run(ctx)
	if err != nil {
		return nil, err
	}

	return res.Embeddings, nil
}
```

```go
// bootstrap/app.go
return laravel.Options{
	SearchEmbedder: services.Embedder{},
	// ...
}
```

<!-- Laravel embeds a model whenever it [syncs](#keeping-the-index-in-sync) (up to 100 rows per call). On the `database` engine, Laravel still embeds models after `model.Create` and after updates to tagged fields, saving the vector to the `embedding` column without triggering another sync. To embed rows that already exist, run [`search:import`](#importing-and-flushing). -->
Laravel은 모델을 동기화할 때마다([syncs](#keeping-the-index-in-sync)) 임베딩을 생성합니다(호출당 최대 100개 행). `database` 엔진에서도 Laravel은 `model.Create` 후와 태그가 지정된 필드를 업데이트한 후에 모델을 임베딩하며, 추가 동기화를 트리거하지 않고 벡터를 `embedding` 컬럼에 저장합니다. 이미 존재하는 행을 임베딩하려면 [`search:import`](#importing-and-flushing)를 실행합니다.

<a name="customizing-the-embedded-text"></a>
<!-- #### Customizing the embedded text -->
#### Customizing the embedded text

<!-- By default, Laravel embeds all non-empty text fields tagged `text`, `prefix`, or `fulltext`, joined with blank lines. Untagged columns are never embedded or sent to the index. -->
기본적으로 Laravel은 `text`, `prefix`, `fulltext` 태그가 있는 비어 있지 않은 모든 텍스트 필드를 빈 줄로 연결하여 임베딩합니다. 태그가 없는 컬럼은 임베딩하거나 인덱스로 보내지 않습니다.

<!-- To customize the text that gets embedded (for example, embedding only the title when bodies exceed your model's token limit), define `SearchEmbeddingInput`. Because Laravel can't tell which fields `SearchEmbeddingInput` reads, defining it syncs on every update unless you also define [`SearchNeedsReindex`](#keeping-the-index-in-sync): -->
본문이 모델의 토큰 한도를 초과할 때 제목만 임베딩하는 것처럼 임베딩할 텍스트를 바꾸려면 `SearchEmbeddingInput`을 정의하세요. Laravel은 `SearchEmbeddingInput`이 읽는 필드를 알 수 없으므로 이를 정의하면 [`SearchNeedsReindex`](#keeping-the-index-in-sync)도 정의하지 않는 한 모든 갱신에서 동기화합니다.

```go
func (p Post) SearchEmbeddingInput() string {
	return p.Title
}
```

<!-- When the text to embed is blank, Laravel skips calling your embedder and clears the model's stored embedding. -->
임베딩할 텍스트가 비어 있으면 Laravel은 임베더 호출을 건너뛰고 모델에 저장된 임베딩을 지웁니다.

<a name="searching-by-meaning"></a>
<!-- ### Searching by meaning -->
### Searching by meaning

<!-- Call `Semantic` to rank posts by how close their stored embedding is to the embedding of the reader's terms, most similar first. Laravel embeds the terms when the search runs and doesn't match the post's text directly, so "pasta recipes" finds the carbonara post: -->
`Semantic`을 호출하면 저장된 임베딩이 독자 검색어의 임베딩과 얼마나 가까운지에 따라 가장 비슷한 글부터 정렬합니다. Laravel은 검색을 실행할 때 검색어를 임베딩하고 글의 텍스트를 직접 일치시키지 않으므로 "pasta recipes"로 카르보나라 글을 찾을 수 있습니다.

```go
posts, err := search.Query[models.Post]("pasta recipes").
	Semantic().
	Limit(10).
	Get(r)
```

<!-- Closeness is measured by cosine similarity, where 1 represents identical meaning and values fall toward 0 for unrelated text. On the `database` engine, a semantic search keeps posts whose similarity is at least `0.4` by default. Meilisearch, Typesense, and Turbopuffer rank every post by similarity, without a cutoff of their own. Pass `MinSimilarity` to set the cutoff yourself. Turbopuffer has no similarity cutoff, so `MinSimilarity` returns an error there: -->
가까운 정도는 코사인 유사도로 측정합니다. 1은 동일한 의미를 나타내며 관련 없는 텍스트일수록 값이 0에 가까워집니다. `database` 엔진의 시맨틱 검색은 기본적으로 유사도가 `0.4` 이상인 글만 남깁니다. Meilisearch, Typesense, Turbopuffer는 자체 임계값 없이 모든 글을 유사도순으로 정렬합니다. 임계값을 직접 설정하려면 `MinSimilarity`를 전달하세요. Turbopuffer는 유사도 임계값을 지원하지 않으므로 `MinSimilarity`가 오류를 반환합니다.

```go
posts, err := search.Query[models.Post](q).
	Semantic().
	MinSimilarity(0.5).
	Paginate(r, r.Page(15))
```

<!-- On Meilisearch, `MinSimilarity` is a threshold on Meilisearch's ranking score rather than on cosine similarity, and a post with an unrelated meaning scores about 0.5 there. -->
Meilisearch에서 `MinSimilarity`는 코사인 유사도가 아니라 Meilisearch 순위 점수의 임계값이며, 의미가 관련 없는 글의 점수는 약 0.5입니다.

<!-- Because each embedding model distributes cosine similarity scores differently, you may need to tune `MinSimilarity` against your own data by testing a few sample queries and raising the threshold where irrelevant results begin. -->
임베딩 모델마다 코사인 유사도 점수 분포가 다르므로 몇 가지 샘플 쿼리를 테스트하고 관련 없는 결과가 나타나는 지점에서 임계값을 높여, 자신의 데이터에 맞게 `MinSimilarity`를 조정해야 할 수 있습니다.

<!-- Filters, `With`, `Limit`, and all terminal methods work as they do in a text search. Because similarity determines the order, calling `OrderBy`, `OrderByDesc`, `Latest`, or `Oldest` on a semantic search returns an error naming the conflict. A semantic or hybrid search with empty terms also returns an error, so fall back to text search when the search box is empty. -->
필터, `With`, `Limit`, 모든 종료 메서드는 텍스트 검색과 동일하게 동작합니다. 유사도가 순서를 결정하므로 시맨틱 검색에서 `OrderBy`, `OrderByDesc`, `Latest`, `Oldest`를 호출하면 충돌 내용을 알리는 오류를 반환합니다. 검색어가 빈 시맨틱 검색이나 하이브리드 검색도 오류를 반환하므로 검색창이 비어 있으면 텍스트 검색으로 전환하세요.

<a name="hybrid-search"></a>
<!-- ### Hybrid search -->
### Hybrid search

<!-- A semantic search can miss a post that contains an exact keyword or product code, while a text search misses posts that express the same idea in different words. Calling `Hybrid` combines both, merging the text ranking and the semantic ranking so posts that score well in both appear first: -->
시맨틱 검색은 정확한 키워드나 제품 코드가 포함된 글을 놓칠 수 있고, 텍스트 검색은 같은 생각을 다른 말로 표현한 글을 놓칠 수 있습니다. `Hybrid`를 호출하면 두 검색을 결합하고 텍스트 순위와 의미 순위를 병합하여 양쪽에서 높은 점수를 받은 글을 먼저 표시합니다.

```go
posts, err := search.Query[models.Post](q).
	Hybrid().
	Paginate(r, r.Page(15))
```

<!-- Text and semantic rankings carry equal weight by default (`1` and `1`). To emphasize one over the other, call `Weights` with the text weight followed by the semantic weight. The numbers are relative: passing `1` and `2` gives semantic meaning twice as much influence as text matching, which works well in a help center where readers rarely guess your exact terminology: -->
텍스트 순위와 의미 순위는 기본적으로 같은 가중치(`1`과 `1`)를 가집니다. 한쪽을 더 강조하려면 텍스트 가중치, 의미 가중치 순서로 `Weights`에 전달하세요. 수치는 상대적입니다. `1`과 `2`를 전달하면 의미 일치가 텍스트 일치보다 두 배의 영향을 가집니다. 독자가 정확한 용어를 맞히기 어려운 도움말 센터에 적합합니다.

```go
posts, err := search.Query[models.Post](q).
	Hybrid().
	Weights(1, 2).
	Paginate(r, r.Page(15))
```

<!-- `MinSimilarity` sets the minimum similarity for the semantic half of a hybrid search, so a post that matches neither the reader's words nor their meaning never appears. -->
`MinSimilarity`는 하이브리드 검색 중 시맨틱 검색의 최소 유사도를 설정하므로 독자의 단어나 그 의미 어느 쪽에도 일치하지 않는 글은 나타나지 않습니다.

<!-- Each engine merges the two rankings its own way, so the same search may order posts differently on each. -->
각 엔진은 고유한 방식으로 두 순위를 결합하므로 같은 검색에서도 엔진마다 글의 순서가 다를 수 있습니다.

<a name="letting-the-engine-embed"></a>
<!-- ### Letting the engine embed -->
### Letting the engine embed

<!-- If you prefer not to call an embedding provider from your application, Meilisearch, Typesense, and Turbopuffer can generate embeddings for your documents and search terms themselves. Your model only needs its standard `search` tags, with no `SearchEmbeddingDimensions` method and no `SearchEmbedder` registered: -->
애플리케이션에서 임베딩 프로바이더를 호출하고 싶지 않다면 Meilisearch, Typesense, Turbopuffer가 문서와 검색어의 임베딩을 직접 생성할 수 있습니다. 모델에는 일반 `search` 태그만 있으면 되며 `SearchEmbeddingDimensions` 메서드나 등록된 `SearchEmbedder`는 필요하지 않습니다.

```go
// models/post.go
package models

type Post struct {
	ID    int64  `json:"id"`
	Title string `json:"title" search:"text,weight=3"`
	Body  string `json:"body" search:"text"`
}
```

<!-- Once you configure the embedding environment variable for your chosen engine using one of the examples below, `Semantic()` and `Hybrid()` will work automatically. -->
아래 예제 중 하나를 사용하여 선택한 엔진의 임베딩 환경 변수를 설정하면 `Semantic()`과 `Hybrid()`가 자동으로 동작합니다.

<a name="typesense-embeddings"></a>
<!-- #### Typesense -->
#### Typesense

<!-- Set `TYPESENSE_EMBEDDING_MODEL` to a model Typesense supports (like its built-in `ts/all-MiniLM-L12-v2`), then run `laravel search:index`. The command adds an `embedding` field that Typesense computes from your model's text fields: -->
`TYPESENSE_EMBEDDING_MODEL`을 Typesense가 지원하는 모델(예: 내장 모델인 `ts/all-MiniLM-L12-v2`)로 설정한 다음 `laravel search:index`을 실행하세요. 이 명령은 Typesense가 모델의 텍스트 필드에서 계산하는 `embedding` 필드를 추가합니다:

```ini
TYPESENSE_EMBEDDING_MODEL=ts/all-MiniLM-L12-v2
```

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

<!-- Set `MEILISEARCH_EMBEDDING_SOURCE` to `huggingFace` for a Hugging Face model that Meilisearch runs itself, or to `openAi`, and name the model in `MEILISEARCH_EMBEDDING_MODEL`. An OpenAI model also requires `MEILISEARCH_EMBEDDING_API_KEY`: -->
Meilisearch가 직접 실행하는 Hugging Face 모델을 사용하려면 `MEILISEARCH_EMBEDDING_SOURCE`를 `huggingFace`로, OpenAI를 사용하려면 `openAi`로 설정하고 `MEILISEARCH_EMBEDDING_MODEL`에 모델 이름을 지정하세요. OpenAI 모델에는 `MEILISEARCH_EMBEDDING_API_KEY`도 필요합니다.

```ini
MEILISEARCH_EMBEDDING_SOURCE=huggingFace
MEILISEARCH_EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
```

```ini
MEILISEARCH_EMBEDDING_SOURCE=openAi
MEILISEARCH_EMBEDDING_MODEL=text-embedding-3-small
MEILISEARCH_EMBEDDING_API_KEY=sk-your-key
```

<!-- Because Meilisearch stores embedder configuration in each index's settings, run `laravel search:index` (even on a new application with no data yet) to register the embedder on your searchable indexes. Meilisearch embeds the first 400 bytes of each model's tagged text fields, joined with blank lines. -->
Meilisearch는 각 인덱스의 설정에 임베더 구성을 저장하므로 아직 데이터가 없는 새 애플리케이션에서도 `laravel search:index`를 실행하여 검색 가능한 인덱스에 임베더를 등록하세요. Meilisearch는 각 모델의 태그가 지정된 텍스트 필드를 빈 줄로 연결한 텍스트의 처음 400바이트를 임베딩합니다.

<!-- If you later change the source, model, or tagged text fields (or unset `MEILISEARCH_EMBEDDING_SOURCE`), run `laravel search:index` again to update or remove the embedder. -->
나중에 소스, 모델 또는 태그가 지정된 텍스트 필드를 변경하거나 `MEILISEARCH_EMBEDDING_SOURCE` 설정을 해제하면, `laravel search:index`을 다시 실행하여 임베더를 업데이트하거나 제거하세요.

<!-- If you'd rather configure an embedder yourself (for example, one with a custom `documentTemplate`, as [Meilisearch's AI-powered search guide](https://www.meilisearch.com/docs/capabilities/hybrid_search/getting_started) describes), set `MEILISEARCH_EMBEDDER` to its name instead, and `search:index` leaves its settings untouched: -->
임베더를 직접 구성하고 싶다면(예: [Meilisearch's AI-powered search guide](https://www.meilisearch.com/docs/capabilities/hybrid_search/getting_started)에서 설명하는 것처럼 사용자 지정 `documentTemplate`을 사용하는 임베더), 대신 `MEILISEARCH_EMBEDDER`을 해당 임베더의 이름으로 설정하세요. 그러면 `search:index`은 해당 설정을 변경하지 않습니다:

```ini
MEILISEARCH_EMBEDDER=posts
```

<a name="keeping-the-index-in-sync"></a>
<!-- ## Keeping the index in sync -->
## Keeping the index in sync

<!-- Whenever your application calls `model.Create`, `model.Update`, `model.Save`, or `model.Delete` on a searchable model, Laravel syncs the row after the write's [database transaction](database.md#transactions) commits. If a transaction rolls back, nothing syncs. -->
애플리케이션이 검색 가능한 모델에서 `model.Create`, `model.Update`, `model.Save`, `model.Delete`를 호출할 때마다 Laravel은 쓰기 작업의 [database transaction](database.md#transactions)이 커밋된 뒤 해당 행을 동기화합니다. 트랜잭션이 롤백되면 아무것도 동기화하지 않습니다.

<!-- Typesense and Turbopuffer reflect a synced write as soon as it returns. Meilisearch applies writes asynchronously in the background, so a new or updated post may take a moment to appear in search results after `model.Create` or `model.Update` returns. -->
Typesense와 Turbopuffer는 동기화된 쓰기 작업이 반환되는 즉시 이를 반영합니다. Meilisearch는 백그라운드에서 비동기적으로 쓰기를 적용하므로, `model.Create` 또는 `model.Update`이 반환된 후 새 게시물이나 업데이트된 게시물이 검색 결과에 나타나기까지 잠시 시간이 걸릴 수 있습니다.

<!-- Each sync re-reads the row through [`SearchIndexed`](#choosing-which-rows-are-searchable). If `SearchIndexed` still returns the row, Laravel sends its tagged fields to the index. If it doesn't (for example, when a post is unpublished or deleted), Laravel removes the row from the index. -->
각 동기화는 [`SearchIndexed`](#choosing-which-rows-are-searchable)를 통해 행을 다시 읽습니다. `SearchIndexed`가 여전히 해당 행을 반환하면 Laravel은 태그가 지정된 필드를 인덱스로 전송합니다. 행을 반환하지 않으면(예를 들어 게시물의 게시가 취소되거나 삭제된 경우) Laravel은 인덱스에서 해당 행을 제거합니다.

<!-- A model with only search tags syncs on an update only when a tagged field changed, so calling `model.Increment(r, &post, "views", 1)` on every page view skips syncing. A model that defines `SearchIndexed` or `SearchEmbeddingInput` syncs on every update, because an update to any column could change whether the row belongs in the index or what it contains. To name the columns that trigger a sync instead, define `SearchNeedsReindex`: -->
검색 태그만 있는 모델은 태그가 지정된 필드가 변경된 경우에만 업데이트 시 동기화되므로, 페이지를 조회할 때마다 `model.Increment(r, &post, "views", 1)`를 호출하면 동기화를 건너뜁니다. `SearchIndexed` 또는 `SearchEmbeddingInput`를 정의한 모델은 어떤 열의 업데이트든 해당 행의 인덱스 포함 여부나 인덱스에 담기는 내용을 바꿀 수 있으므로 업데이트할 때마다 동기화됩니다. 대신 동기화를 트리거할 열을 지정하려면 `SearchNeedsReindex`를 정의하세요:

```go
func (Post) SearchNeedsReindex(e model.Updated[Post]) bool {
	for _, column := range []string{"title", "body", "published"} {
		if _, ok := e.Changed(column); ok {
			return true
		}
	}

	return false
}
```

<!-- If the search engine fails during a sync (for example, when the search service is unreachable), the database write still succeeds because the row is already saved and retrying the request could save it twice. `model.Create` and the other model writes return `nil`, inside or outside `db.Transaction`, and Laravel reports the sync error to your application's error reporter. For automatic retries during brief outages, enable [queued syncs](#queueing-syncs). Once the service recovers, call `search.Sync` or run [`search:import`](#importing-and-flushing) to send missed rows. Because you call `search.Sync` directly, it returns sync errors to the caller. -->
동기화 중 검색 엔진에 장애가 발생하더라도(예를 들어 검색 서비스에 연결할 수 없는 경우) 데이터베이스 쓰기는 성공합니다. 행이 이미 저장되었으며 요청을 재시도하면 두 번 저장될 수 있기 때문입니다. `model.Create`와 다른 모델 쓰기 작업은 `db.Transaction` 내부든 외부든 `nil`를 반환하며, Laravel은 동기화 오류를 애플리케이션의 오류 보고기에 보고합니다. 일시적인 장애가 발생했을 때 자동으로 재시도하려면 [queued syncs](#queueing-syncs)를 활성화하세요. 서비스가 복구되면 `search.Sync`를 호출하거나 [`search:import`](#importing-and-flushing)를 실행하여 누락된 행을 전송하세요. `search.Sync`는 직접 호출하므로 동기화 오류를 호출자에게 반환합니다.

<!-- The `database` engine queries your tables directly and has no separate index to sync, except for the embeddings of a model that defines [`SearchEmbeddingDimensions`](#embedding-your-models). -->
`database` 엔진은 테이블을 직접 조회하므로 [`SearchEmbeddingDimensions`](#embedding-your-models)를 정의한 모델의 임베딩을 제외하면 동기화할 별도 인덱스가 없습니다.

<a name="queueing-syncs"></a>
<!-- ### Queueing syncs -->
### Queueing syncs

<!-- By default, Laravel syncs the index during the request that writes the model. In production, set `SEARCH_QUEUE=true` so syncs run on your [queue](queues.md) and a slow search service never delays web requests: -->
기본적으로 Laravel은 모델을 쓰는 요청 중에 인덱스를 동기화합니다. 운영 환경에서는 `SEARCH_QUEUE=true`를 설정하여 동기화를 [queue](queues.md)에서 실행하고 느린 검색 서비스가 웹 요청을 지연시키지 않게 하세요.

```ini
SEARCH_QUEUE=true
```

<!-- A queued sync carries the model's key and re-reads the row when a worker runs it, so the index receives the latest saved version. When an editor autosaves a post several times in a few seconds, Laravel [debounces](queues.md#debounced-jobs) single-row syncs for 5 seconds (up to 1 minute maximum) before running. If the search service is temporarily unavailable, queued syncs retry up to 10 times with a 1, 5, and 30 second backoff before moving to the failed jobs table with an error naming the model and keys (`search: syncing models.Post 42: ...`). -->
큐에 등록된 동기화는 모델의 키를 담고 있으며 워커가 실행할 때 행을 다시 읽으므로, 인덱스는 가장 최근에 저장된 버전을 받습니다. 편집기가 몇 초 사이에 게시물을 여러 번 자동 저장하면 Laravel은 단일 행 동기화를 실행하기 전에 5초 동안(최대 1분까지) [debounces](queues.md#debounced-jobs)합니다. 검색 서비스를 일시적으로 사용할 수 없으면 큐에 등록된 동기화는 1초, 5초, 30초의 백오프로 최대 10번 재시도한 뒤, 모델과 키가 명시된 오류(`search: syncing models.Post 42: ...`)와 함께 실패한 작업 테이블로 이동합니다.

<!-- Each single-row sync also acquires a lock on that row in your default [cache](cache.md) store so an older, slower sync can't overwrite a newer one. If a queued sync finds the row locked, it releases back onto the queue and tries again a second later, which counts as one of its 10 tries. Because both debouncing and row locks live in your cache, use a shared cache store like `database` or `redis` in production. -->
각 단일 행 동기화는 기본 [cache](cache.md) 저장소에서 해당 행의 잠금도 획득하여, 이전에 시작된 느린 동기화가 더 최신 동기화를 덮어쓰지 못하게 합니다. 큐에 등록된 동기화가 해당 행이 잠겨 있음을 확인하면 다시 큐로 돌아가 1초 후에 재시도하며, 이는 10번의 시도 중 한 번으로 계산됩니다. 디바운싱과 행 잠금 모두 캐시에 저장되므로 프로덕션에서는 `database` 또는 `redis` 같은 공유 캐시 저장소를 사용하세요.

<!-- To adjust the debounce windows, set `cfg.Search.DebounceFor` and `cfg.Search.MaxWait` in a [`Configure` callback](configuration.md#changing-laravels-configuration) on `laravel.Options` in `bootstrap/app.go`: -->
디바운스 대기 시간을 조정하려면 `bootstrap/app.go`에 있는 `laravel.Options`의 [`Configure` callback](configuration.md#changing-laravels-configuration)에서 `cfg.Search.DebounceFor`와 `cfg.Search.MaxWait`를 설정하세요:

```go
// bootstrap/app.go
return laravel.Options{
	Configure: func(cfg *config.Config, env *config.Env) {
		cfg.Search.DebounceFor = 10 * time.Second
		cfg.Search.MaxWait = 2 * time.Minute
	},
	// ...
}
```

<a name="writes-that-skip-model-events"></a>
<!-- ### Writes that skip model events -->
### Writes that skip model events

<!-- Bulk query operations such as `db.Table("posts").Update` or `Insert` don't dispatch [model events](models.md#events), so Laravel doesn't sync them automatically. After running a bulk write, pass a model, a slice of models, or a model query to `search.Sync`: -->
`db.Table("posts").Update`나 `Insert` 같은 대량 쿼리 작업은 [model events](models.md#events)를 디스패치하지 않으므로 Laravel이 자동으로 동기화하지 않습니다. 대량 쓰기 후 모델, 모델의 슬라이스, 모델 쿼리 중 하나를 `search.Sync`에 전달하세요.

```go
_, err := db.Table("posts").
	WhereEq("user_id", user.ID).
	Update(r, db.Values{"published": false})
if err != nil {
	return web.Fail(err)
}

err = search.Sync(r, model.Query[models.Post]().WhereEq("user_id", user.ID))
```

<!-- `search.Sync` extracts the primary keys from the model, slice, or query you pass, re-queries the database through [`SearchIndexed`](#choosing-which-rows-are-searchable) in chunks of 500, upserts the rows that still match, and removes any keys that no longer exist or no longer match `SearchIndexed`. When `SEARCH_QUEUE=true`, it dispatches one queued job per 500 rows without debouncing. -->
`search.Sync`는 전달한 모델, 슬라이스, 쿼리에서 기본 키를 추출하고 [`SearchIndexed`](#choosing-which-rows-are-searchable)로 데이터베이스를 500개씩 다시 조회합니다. 여전히 일치하는 행은 업서트하고, 더 이상 존재하지 않거나 `SearchIndexed`와 일치하지 않는 키는 제거합니다. `SEARCH_QUEUE=true`이면 디바운싱 없이 500행마다 하나의 잡을 큐에 디스패치합니다.

<!-- A query finds only rows that still exist, so after a bulk delete, a query passed to `search.Sync` can't find the deleted posts to remove them. Read their keys before deleting them, then pass `search.Sync` posts that hold only those keys. Each sync reads its rows again when it runs, and removes the keys whose rows are gone: -->
쿼리는 아직 존재하는 행만 찾으므로 대량 삭제 후 `search.Sync`에 쿼리를 전달해도 삭제된 글을 찾아 제거할 수 없습니다. 삭제하기 전에 키를 읽은 다음 해당 키만 담은 글을 `search.Sync`에 전달하세요. 각 동기화는 실행할 때 행을 다시 읽고 행이 사라진 키를 제거합니다.

```go
posts := model.Query[models.Post]().WhereEq("user_id", user.ID)

ids, err := posts.Pluck[int64](r, "id")
if err != nil {
	return web.Fail(err)
}

if _, err := posts.Delete(r); err != nil {
	return web.Fail(err)
}

deleted := make([]models.Post, len(ids))
for i, id := range ids {
	deleted[i] = models.Post{ID: id}
}

err = search.Sync(r, deleted)
```

<a name="pausing-syncing"></a>
<!-- ### Pausing syncing -->
### Pausing syncing

<!-- When you need to write many rows without syncing each one individually (for example, inside a seeder that imports the whole table afterward), pass a context wrapped with `search.Muted`: -->
각 행을 개별적으로 동기화하지 않고 여러 행을 써야 할 때는(예를 들어 나중에 전체 테이블을 가져오는 시더 내부에서) `search.Muted`로 감싼 컨텍스트를 전달하세요:

```go
muted := search.Muted(ctx)

for _, post := range posts {
	if err := model.Create(muted, &post); err != nil {
		return err
	}
}
```

<!-- Because `search.Muted` returns a derived context without modifying `ctx`, any later writes using `ctx` continue to sync normally. Other model event listeners continue to receive the writes' events, and calling `search.Sync` explicitly still syncs a muted context's rows. To skip every event listener including syncing, use `event.Muted`. -->
`search.Muted`는 `ctx`를 수정하지 않고 파생 컨텍스트를 반환하므로 이후 `ctx`를 사용하는 쓰기는 정상적으로 계속 동기화합니다. 다른 모델 이벤트 리스너도 쓰기 이벤트를 계속 받으며, `search.Sync`를 명시적으로 호출하면 동기화를 끈 컨텍스트의 행도 동기화합니다. 동기화를 포함한 모든 이벤트 리스너를 건너뛰려면 `event.Muted`를 사용하세요.

<a name="importing-and-flushing"></a>
<!-- ### Importing and flushing -->
### Importing and flushing

<!-- When you make an existing model searchable or change its tags, run `search:import` with the model's name (`Post` or `models.Post`) to upsert every row returned by `SearchIndexed` in chunks of 500, updating existing documents in place. When `SEARCH_QUEUE=true`, Laravel queues one job per 500 rows instead. Pass `--fresh` to clear the index first (for example, to remove stale documents that no longer match `SearchIndexed`): -->
기존 모델을 검색 가능하게 만들거나 태그를 변경할 때는 모델 이름(`Post` 또는 `models.Post`)과 함께 `search:import`를 실행하여 `SearchIndexed`가 반환하는 모든 행을 500개씩 나누어 업서트하고, 기존 문서는 제자리에서 업데이트하세요. `SEARCH_QUEUE=true`인 경우 Laravel은 대신 500개 행마다 작업 하나를 큐에 등록합니다. 먼저 인덱스를 비우려면(예를 들어 더 이상 `SearchIndexed`와 일치하지 않는 오래된 문서를 제거하려면) `--fresh`를 전달하세요:

```shell
laravel search:import Post
laravel search:import Post --fresh
```

<!-- To remove every document from a model's index without re-importing, run `search:flush`: -->
다시 가져오지 않고 모델 인덱스의 모든 문서를 제거하려면 `search:flush`를 실행하세요.

```shell
laravel search:flush Post
```

<!-- For a model that defines [`SearchEmbeddingDimensions`](#embedding-your-models), `search:import` also regenerates embeddings for every row (including on the `database` engine, where it populates the `embedding` column). Run it after switching embedding models or changing the text a model embeds. Because Laravel calls your embedding provider in batches of 100 rows, importing a large table may take a while. -->
[`SearchEmbeddingDimensions`](#embedding-your-models)를 정의한 모델에서는 `search:import`가 모든 행의 임베딩도 다시 생성합니다. `embedding` 컬럼을 채우는 `database` 엔진도 포함됩니다. 임베딩 모델을 바꾸거나 모델이 임베딩하는 텍스트를 변경한 뒤 실행하세요. Laravel은 임베딩 프로바이더를 100행 단위로 호출하므로 큰 테이블을 가져오는 데 시간이 걸릴 수 있습니다.

<a name="custom-engines"></a>
<!-- ## Custom engines -->
## Custom engines

<!-- If you want to use a search service that Laravel doesn't ship with, such as Algolia, implement `search.Engine`. An engine stores documents and answers searches with matching keys. Laravel converts each query into a `search.Request`, validates filters and sorts against your tags, and loads the models for the keys the engine returns, so an engine never sees a model or a database query: -->
Algolia처럼 Laravel에 포함되지 않은 검색 서비스를 사용하려면 `search.Engine`을 구현하세요. 엔진은 문서를 저장하고 일치하는 키로 검색에 응답합니다. Laravel은 각 쿼리를 `search.Request`로 변환하고 태그에 대해 필터와 정렬의 유효성 검증을 수행한 뒤, 엔진이 반환한 키의 모델을 로드합니다. 따라서 엔진은 모델이나 데이터베이스 쿼리를 직접 받지 않습니다.

```go
type Engine interface {
	Upsert(
		ctx context.Context,
		index *search.Index,
		documents []search.Document,
	) error
	Delete(ctx context.Context, index *search.Index, keys []any) error
	Search(
		ctx context.Context,
		index *search.Index,
		request search.Request,
	) (search.Hits, error)
	Flush(ctx context.Context, index *search.Index) error
	SyncIndex(ctx context.Context, index *search.Index) error
	DeleteIndex(ctx context.Context, name string) (bool, error)
}
```

<!-- The `search.Index` describes the model's tagged fields so your engine can derive its settings from them. `SyncIndex` creates the index when it's missing and sends those settings, and `search:index` calls it for each searchable model. Register your engine by name in the `Register` option of `bootstrap/app.go`, then select it with `SEARCH_ENGINE=algolia`: -->
`search.Index`는 모델의 태그가 있는 필드를 설명하므로 엔진이 이를 바탕으로 설정을 도출할 수 있습니다. `SyncIndex`는 인덱스가 없으면 생성하고 해당 설정을 전송하며, `search:index`는 검색 가능한 각 모델에 대해 이를 호출합니다. `bootstrap/app.go`의 `Register` 옵션에서 엔진을 이름으로 등록한 뒤 `SEARCH_ENGINE=algolia`로 선택하세요.

```go
// bootstrap/app.go
return laravel.Options{
	// ...

	Register: func(app *laravel.Registrar) error {
		app.SearchEngine("algolia", algolia.New())

		return nil
	},
}
```

<!-- A [package](packages.md#what-a-package-can-add) registers a search engine the same way inside its `Register` method with `app.SearchEngine`. An engine registered in `bootstrap/app.go` overrides a package's engine of the same name. -->
[package](packages.md#what-a-package-can-add)는 `Register` 메서드 안에서 `app.SearchEngine`으로 같은 방식으로 검색 엔진을 등록합니다. `bootstrap/app.go`에 등록한 엔진은 같은 이름의 패키지 엔진을 대체합니다.

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- We recommend running your tests on the `database` engine. It searches your test database, so a test can create posts and search for them without a search service. New applications set `SEARCH_ENGINE` to `database` in `tests/tests.go`: -->
테스트는 `database` 엔진에서 실행하는 것을 권장합니다. 테스트 데이터베이스를 검색하므로 검색 서비스 없이 글을 생성하고 검색할 수 있습니다. 새 애플리케이션은 `tests/tests.go`에서 `SEARCH_ENGINE`을 `database`로 설정합니다.

```go
// tests/tests.go
laraveltest.Env(map[string]string{
	// ...
	"SEARCH_ENGINE": "database",
	// ...
}),
```

<!-- In this example, a test creates two posts and searches for the published one: -->
다음 예제에서는 테스트가 두 개의 글을 생성하고 게시된 글을 검색합니다.

```go
// tests/feature/search_test.go
package feature_test

import (
	"testing"

	"go.laravel.com/search"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestSearchesFindOnlyPublishedPosts(t *testing.T) {
	client := tests.New(t)
	client.Create(factories.Post, func(p *models.Post) {
		p.Title, p.Published = "Carbonara at home", true
	})
	client.Create(factories.Post, func(p *models.Post) {
		p.Title, p.Published = "Draft about carbonara", false
	})

	posts, err := search.Query[models.Post]("carbonara").
		WhereEq("published", true).
		Get(client.Context())
	if err != nil || len(posts) != 1 || posts[0].Title != "Carbonara at home" {
		t.Errorf("found %v, %v, want only the published post", posts, err)
	}
}
```

<!-- If most of your tests don't care about search, you may set `SEARCH_ENGINE` to `discard` in `tests/tests.go` instead. The `discard` engine keeps nothing and finds nothing, and Laravel embeds nothing on it, so creating a model that defines [`SearchEmbeddingDimensions`](#embedding-your-models) doesn't call your embedder. A test that searches then sets the `database` engine again with `laraveltest.Env(map[string]string{"SEARCH_ENGINE": "database"})`. -->
대부분의 테스트에서 검색을 다루지 않는다면 `tests/tests.go`에서 `SEARCH_ENGINE`을 `discard`로 설정해도 됩니다. `discard` 엔진은 아무것도 보관하거나 찾지 않으며 Laravel도 임베딩하지 않습니다. 따라서 [`SearchEmbeddingDimensions`](#embedding-your-models)를 정의한 모델을 생성해도 임베더를 호출하지 않습니다. 검색하는 테스트에서는 `laraveltest.Env(map[string]string{"SEARCH_ENGINE": "database"})`로 `database` 엔진을 다시 설정합니다.

<a name="testing-against-a-dedicated-engine"></a>
<!-- #### Testing against a dedicated engine -->
#### Testing against a dedicated engine

<!-- Engine-specific behavior (like Typesense's typo tolerance) only shows up against the real service (see [engine-specific behavior](#engine-specific-behavior)). Keep those tests in a file with a build tag like `integration`, override `SEARCH_ENGINE` with `laraveltest.Env`, and set a dedicated `SEARCH_PREFIX` (`test_blog_`) so flushing or deleting the test index never touches your development indexes: -->
엔진별 동작(예: Typesense의 오타 허용)은 실제 서비스에서만 나타납니다([engine-specific behavior](#engine-specific-behavior) 참조). 이러한 테스트는 `integration` 같은 빌드 태그가 있는 파일에 두고, `SEARCH_ENGINE`을 `laraveltest.Env`으로 재정의하고, 전용 `SEARCH_PREFIX`(`test_blog_`)을 설정하여 테스트 인덱스를 비우거나 삭제해도 개발 인덱스에 절대 영향을 주지 않도록 하세요:

```go
//go:build integration

// tests/feature/search_integration_test.go
package feature_test

import (
	"testing"

	"go.laravel.com/laraveltest"
	"go.laravel.com/search"

	"app/database/factories"
	"app/models"
	"app/tests"
)

func TestTypesenseToleratesTypos(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"SEARCH_ENGINE": "typesense",
		"SEARCH_PREFIX": "test_blog_",
	}))

	client.Command("search:flush Post").AssertSuccessful()
	client.Command("search:index Post").AssertSuccessful()

	// Defer deletion so it runs before the test context ends...
	defer client.Command("search:delete-index Post")

	client.Create(factories.Post, func(p *models.Post) {
		p.Title = "Carbonara at home"
	})

	posts, err := search.Query[models.Post]("carbonra").Get(client.Context())
	if err != nil || len(posts) != 1 {
		t.Errorf("found %v, %v, want the carbonara post", posts, err)
	}
}
```

<!-- Run the tests tagged `integration` with `-tags`. A plain `go test ./...` leaves out files with a build tag, so your everyday test runs don't need a search service: -->
`integration` 태그가 있는 테스트는 `-tags`로 실행하세요. 일반 `go test ./...`는 빌드 태그가 있는 파일을 제외하므로 일상적인 테스트 실행에는 검색 서비스가 필요하지 않습니다.

```shell
go test -tags integration ./...
```

<!-- A semantic search calls your `SearchEmbedder` to embed the reader's terms, so put semantic searches in the integration group too. -->
시맨틱 검색은 독자의 검색어를 임베딩하기 위해 `SearchEmbedder`를 호출하므로 시맨틱 검색도 통합 테스트 그룹에 넣으세요.

<!--
> [!NOTE]
> On MySQL and MariaDB, a full-text search can't see rows written inside an uncommitted transaction, and refreshed tests never commit. To test `fulltext` search on MySQL or MariaDB, insert the rows in a seeder with [`laraveltest.SeedOnce`](testing.md#seeding-the-database), whose rows are committed.
-->
> [!NOTE]
> MySQL과 MariaDB에서는 전문 검색으로 커밋되지 않은 트랜잭션 내에서 작성된 행을 조회할 수 없으며, 새로 고침되는 테스트는 절대 커밋하지 않습니다. MySQL 또는 MariaDB에서 `fulltext` 검색을 테스트하려면 [`laraveltest.SeedOnce`](testing.md#seeding-the-database)을 사용하여 시더에서 행을 삽입하세요. 이렇게 삽입한 행은 커밋됩니다.
