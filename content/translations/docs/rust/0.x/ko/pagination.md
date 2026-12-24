<!-- # Database: Pagination -->
# Database: Pagination

- [Introduction](#introduction)
- [Basic usage](#basic-usage)
    - [Paginating query results](#paginating-query-results)
    - [Paginating models](#paginating-models)
    - [Cursor pagination](#cursor-pagination)
    - [Paginator methods](#paginator-methods)
    - [Customizing pagination URLs](#customizing-pagination-urls)
    - [Multiple paginators per page](#multiple-paginators-per-page)
    - [Fetching a specific page](#fetching-a-specific-page)
    - [Manually creating a paginator](#manually-creating-a-paginator)
- [Displaying pagination results](#displaying-pagination-results)
    - [Converting results to JSON](#converting-results-to-json)
    - [Rendering links in views](#rendering-links-in-views)
    - [Rendering links with Inertia](#rendering-links-with-inertia)
    - [Infinite scroll](#infinite-scroll)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Returning an entire database table in a single response quickly becomes impractical as your application grows. Laravel's paginator integrates directly with the [query builder](queries.md) and [models](models.md) with no extra setup. It reads the current page from the request's `page` query parameter, fetches only the rows for that page, and builds the links to the surrounding pages. You may return a paginator directly from an API handler, pass it to an Inertia page, or render its links inside a view. -->
애플리케이션이 성장하면 데이터베이스 테이블 전체를 한 번의 응답으로 반환하기는 곧 비현실적이 됩니다. Laravel 페이지네이터는 추가 설정 없이 [query builder](queries.md) 및 [models](models.md)와 직접 통합됩니다. 요청의 `page` 쿼리 파라미터에서 현재 페이지를 읽고 해당 페이지의 행만 가져온 뒤 주변 페이지의 링크를 만듭니다. API 핸들러에서 페이지네이터를 직접 반환하거나 Inertia 페이지에 전달하거나 뷰에서 링크를 렌더링할 수 있습니다.

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="paginating-query-results"></a>
<!-- ### Paginating query results -->
### Paginating query results

<!-- To paginate a query, call `paginate` with the number of items you want per page. Laravel calculates the limit and offset from the request's `page` query parameter. Always include an explicit `order_by` clause so rows stay on consistent pages across requests. For example, this handler returns 15 subscribers per page as JSON: -->
쿼리 결과를 페이지로 나누려면 페이지당 항목 수를 지정해 `paginate`를 호출하세요. Laravel은 요청의 `page` 쿼리 파라미터에서 limit와 offset을 계산합니다. 요청이 바뀌어도 각 행이 같은 페이지에 있도록 항상 `order_by` 절을 명시하세요. 다음 핸들러는 페이지당 구독자 15명을 JSON으로 반환합니다.

```rust
use laravel::db;
use laravel::pagination::Paginator;
use laravel::prelude::*;
use serde::Serialize;

#[derive(db::FromRow, Serialize)]
pub struct Subscriber {
    id: i64,
    email: String,
}

pub async fn index() -> laravel::Result<Json<Paginator<Subscriber>>> {
    let subscribers = db::table("subscribers")
        .order_by("email")
        .paginate::<Subscriber>(15)
        .await?;

    Ok(Json(subscribers))
}
```

<!-- In addition to returning a `Paginator` as JSON or passing it to a view, you may inspect the paginator directly in Rust to access the current page's records, totals, and navigation URLs (check out [Paginator methods](#paginator-methods) for the full list): -->
`Paginator`를 JSON으로 반환하거나 뷰에 전달할 수 있으며, Rust에서 직접 검사하여 현재 페이지 레코드, 합계, 탐색 URL에 접근할 수도 있습니다. 전체 목록은 [Paginator methods](#paginator-methods)를 확인하세요.

```rust
let subscribers = db::table("subscribers").order_by("email").paginate::<Subscriber>(15).await?;

for subscriber in subscribers.items() {
    println!("{}", subscriber.email);
}

let page = subscribers.current_page();
let total = subscribers.total();
let next_url = subscribers.next_page_url();
```

<!-- Because `paginate` computes total page counts, it executes a second query to count all matching rows. If your UI only needs "Previous" and "Next" links, use `simple_paginate` instead. It skips the count query on large tables and returns a `SimplePaginator`: -->
`paginate`는 전체 페이지 수를 계산하므로 일치하는 모든 행의 개수를 세는 쿼리를 한 번 더 실행합니다. UI에 이전과 다음 링크만 필요하다면 `simple_paginate`를 사용하세요. 큰 테이블에서 개수를 세는 쿼리를 생략하고 `SimplePaginator`를 반환합니다.

```rust
let subscribers = db::table("subscribers")
    .order_by("id")
    .simple_paginate::<Subscriber>(15)
    .await?;
```

<a name="paginating-models"></a>
<!-- ### Paginating models -->
### Paginating models

<!-- You may also paginate model queries directly without specifying a row type, because the query is already typed to the model: -->
모델 쿼리는 이미 모델 타입을 지정하고 있으므로 행 타입을 지정하지 않고 바로 페이지로 나눌 수도 있습니다.

```rust
use laravel::model::model;
use laravel::pagination::Paginator;
use laravel::prelude::*;
use laravel::time::Timestamp;

#[model]
pub struct Post {
    pub id: i64,
    pub title: String,
    pub published: bool,
    pub created_at: Timestamp,
}

pub async fn index() -> laravel::Result<Json<Paginator<Post>>> {
    let posts = Post::query()
        .filter(Post::published.eq(true))
        .order_by(Post::created_at.desc())
        .order_by(Post::id.desc())
        .paginate(15)
        .await?;

    Ok(Json(posts))
}
```

<!-- Paginated model queries eager-load any relationships passed to [`with`](model-relationships.md), like `get`. If you want to expose only selected fields, call `map` and return the resulting paginator as JSON. Using the same `Post` model and imports, the handler becomes: -->
페이지네이션된 모델 쿼리는 `get`처럼 [`with`](model-relationships.md)에 전달된 모든 연관관계를 즉시 로드합니다. 선택한 필드만 노출하려면 `map`을 호출하고 그 결과로 얻은 페이지네이터를 JSON으로 반환합니다. 동일한 `Post` 모델과 import를 사용하면 핸들러는 다음과 같습니다:

```rust
use serde::Serialize;

#[derive(Serialize)]
pub struct PostSummary {
    id: i64,
    title: String,
}

pub async fn index() -> laravel::Result<Json<Paginator<PostSummary>>> {
    let posts = Post::query()
        .filter(Post::published.eq(true))
        .order_by(Post::created_at.desc())
        .order_by(Post::id.desc())
        .paginate(15)
        .await?
        .map(|post| PostSummary { id: post.id, title: post.title });

    Ok(Json(posts))
}
```

<!-- Each item in `data` now contains only `id` and `title`. Pagination fields such as `current_page` and `total` stay alongside `data` at the top level, and the pagination links are preserved. -->
이제 `data`의 각 항목에는 `id`와 `title`만 포함됩니다. `current_page` 및 `total`과 같은 페이지네이션 필드는 최상위 레벨에서 `data`와 함께 유지되며, 페이지네이션 링크도 보존됩니다.

<a name="cursor-pagination"></a>
<!-- ### Cursor pagination -->
### Cursor pagination

<!-- Offset-based pagination (`paginate` and `simple_paginate`) skips rows with a SQL `OFFSET` clause. On deep pages, the database still has to scan and discard every skipped row, and if new records are inserted while a user is paging through results, rows shift downward and may appear twice across adjacent pages. -->
오프셋 기반 페이지네이션(`paginate`, `simple_paginate`)은 SQL `OFFSET` 절로 행을 건너뜁니다. 뒤쪽 페이지에서도 데이터베이스는 건너뛸 모든 행을 스캔하고 버려야 합니다. 사용자가 결과를 넘기는 동안 새 레코드가 삽입되면 행이 뒤로 밀려 인접한 페이지에 두 번 나타날 수 있습니다.

<!-- `cursor_paginate` avoids both issues by encoding the ordered column values of the last row into an opaque `cursor` query parameter so the next request resumes directly after that row. It returns a `CursorPaginator`: -->
`cursor_paginate`는 마지막 행의 정렬 컬럼 값을 불투명한 `cursor` 쿼리 파라미터로 인코딩하여 다음 요청이 해당 행 바로 다음부터 이어지게 하므로 두 문제를 모두 해결합니다. `CursorPaginator`를 반환합니다.

```rust
let posts = Post::query()
    .order_by(Post::created_at.desc())
    .order_by(Post::id.desc())
    .cursor_paginate(15)
    .await?;
```

<!-- For example, on page 500, `paginate` forces the database to scan and discard 7,485 rows: -->
예를 들어 500페이지에서 `paginate`를 사용하면 데이터베이스가 7,485개 행을 스캔하고 버려야 합니다.

```sql
SELECT * FROM posts ORDER BY created_at DESC, id DESC LIMIT 15 OFFSET 7485
```

<!-- By contrast, `cursor_paginate` queries directly for rows after the previous page's cursor, taking advantage of an index on the ordered columns. It fetches one extra row to determine whether another page exists: -->
`cursor_paginate`는 정렬 컬럼의 인덱스를 활용해 이전 페이지 커서 뒤의 행을 바로 조회합니다. 다음 페이지의 존재 여부를 확인하기 위해 행 하나를 추가로 가져옵니다.

```sql
SELECT * FROM posts
WHERE (created_at, id) < (?, ?)
ORDER BY created_at DESC, id DESC
LIMIT 16
```

<!-- We recommend cursor pagination for feeds, infinite scroll, and large tables. Because cursor pagination only provides previous and next links, use `paginate` when your UI requires numbered page links. -->
피드, 무한 스크롤, 큰 테이블에는 커서 페이지네이션을 권장합니다. 커서 페이지네이션은 이전과 다음 링크만 제공하므로 번호가 매겨진 페이지 링크가 UI에 필요하면 `paginate`를 사용하세요.

<!-- Order by a combination of columns that uniquely identifies every row, such as a timestamp followed by the primary key. Model queries without an `order_by` default to ordering by their primary key. Ordered columns must be non-nullable, and `db::table` queries must select them so the paginator can construct the cursor from the final row. -->
타임스탬프 다음에 기본 키를 사용하는 것처럼 각 행을 고유하게 식별하는 컬럼 조합으로 정렬하세요. `order_by`가 없는 모델 쿼리는 기본 키로 정렬합니다. 정렬 컬럼은 null을 허용하지 않아야 하며, 페이지네이터가 마지막 행에서 커서를 만들 수 있도록 `db::table` 쿼리에서 해당 컬럼을 선택해야 합니다.

<a name="paginator-methods"></a>
<!-- ### Paginator methods -->
### Paginator methods

<!-- Every paginator (`Paginator`, `SimplePaginator`, and `CursorPaginator`) provides these methods: -->
모든 페이지네이터(`Paginator`, `SimplePaginator`, `CursorPaginator`)는 다음 메서드를 제공합니다.

<!--
| Method | Description |
| --- | --- |
| `items()`, `into_items()` | Returns a slice (`&[T]`) or owned `Vec<T>` of the items on the current page. |
| `per_page()` | Returns the number of items per page. |
| `has_more_pages()` | Returns whether another page follows the current page. |
| `previous_page_url()`, `next_page_url()` | Returns the URL for the previous or next page, or `None` at either end. |
| `map(f)` | Transforms each item on the current page using the closure `f`. |
| `with_query_string()`, `appends(query)`, `with_path(path)` | Customizes the generated pagination URLs. |
-->
| 메서드 | 설명 |
| --- | --- |
| `items()`, `into_items()` | 현재 페이지의 항목에 대한 슬라이스(`&[T]`) 또는 소유된 `Vec<T>`를 반환합니다. |
| `per_page()` | 페이지당 항목 수를 반환합니다. |
| `has_more_pages()` | 현재 페이지 뒤에 다른 페이지가 있는지 반환합니다. |
| `previous_page_url()`, `next_page_url()` | 이전 또는 다음 페이지의 URL을 반환하며, 양 끝에서는 `None`를 반환합니다. |
| `map(f)` | 클로저 `f`을 사용하여 현재 페이지의 각 항목을 변환합니다. |
| `with_query_string()`, `appends(query)`, `with_path(path)` | 생성되는 페이지네이션 URL을 사용자 지정합니다. |

<!-- Offset-based paginators (`Paginator` and `SimplePaginator`) also provide: -->
오프셋 기반 페이지네이터(`Paginator`, `SimplePaginator`)는 다음 메서드도 제공합니다.

<!--
| Method | Description |
| --- | --- |
| `current_page()` | Returns the current 1-based page number. |
| `url(page)` | Generates the URL for a given page number. |
-->
| 메서드 | 설명 |
| --- | --- |
| `current_page()` | 1부터 시작하는 현재 페이지 번호를 반환합니다. |
| `url(page)` | 지정된 페이지 번호의 URL을 생성합니다. |

<!-- `Paginator` (returned by `paginate`) adds methods based on the total row count: -->
`paginate`가 반환하는 `Paginator`는 전체 행 수를 바탕으로 하는 메서드를 추가로 제공합니다.

<!--
| Method | Description |
| --- | --- |
| `total()` | Returns the total number of matching rows across all pages. |
| `last_page()` | Returns the page number of the final page. |
| `on_each_side(count)` | Sets how many page links appear on each side of the current page in `links`. |
-->
| 메서드 | 설명 |
| --- | --- |
| `total()` | 모든 페이지에서 일치하는 행의 총 개수를 반환합니다. |
| `last_page()` | 마지막 페이지의 페이지 번호를 반환합니다. |
| `on_each_side(count)` | `links`에서 현재 페이지의 양쪽에 표시할 페이지 링크의 개수를 설정합니다. |

<!-- `CursorPaginator` (returned by `cursor_paginate`) adds cursor helpers: -->
`cursor_paginate`가 반환하는 `CursorPaginator`는 커서 헬퍼를 추가로 제공합니다.

<!--
| Method | Description |
| --- | --- |
| `previous_cursor()`, `next_cursor()` | Returns the encoded cursor for the previous or next page, or `None` at either end. |
| `on_first_page()` | Returns whether the current page is the first page. |
-->
| 메서드 | 설명 |
| --- | --- |
| `previous_cursor()`, `next_cursor()` | 이전 또는 다음 페이지의 인코딩된 커서를 반환하며, 양 끝에서는 `None`를 반환합니다. |
| `on_first_page()` | 현재 페이지가 첫 페이지인지 여부를 반환합니다. |

<a name="customizing-pagination-urls"></a>
<!-- ### Customizing pagination URLs -->
### Customizing pagination URLs

<!-- By default, pagination URLs inherit the current request path and append only the `page` parameter, such as `https://example.com/users?page=2`. Other query parameters are omitted, so navigating to page 2 drops active search or sort filters. Call `with_query_string` to preserve the entire query string: -->
기본 페이지네이션 URL은 현재 요청 경로를 사용하고 `https://example.com/users?page=2`처럼 `page` 파라미터만 추가합니다. 다른 쿼리 파라미터는 생략하므로 2페이지로 이동하면 적용 중인 검색 및 정렬 필터가 사라집니다. 전체 쿼리 문자열을 유지하려면 `with_query_string`을 호출하세요.

```rust
let users = User::query().order_by(User::name).paginate(15).await?.with_query_string();
```

<!-- To preserve only specific parameters, pass them to `appends`. It accepts key-value pairs such as `[("view", "grid")]` or a serializable struct such as your query filters, omitting `None` fields. Using [`#[laravel::query]`](requests.md#query-string-input) ensures an invalid bookmark parameter such as `?sort=bogus` is ignored instead of failing the page: -->
특정 파라미터만 유지하려면 `appends`에 전달합니다. `[("view", "grid")]` 같은 키-값 쌍이나 쿼리 필터 같은 직렬화 가능한 구조체를 받으며 `None` 필드는 생략합니다. [`#[laravel::query]`](requests.md#query-string-input)를 사용하면 `?sort=bogus` 같은 잘못된 북마크 파라미터가 페이지를 실패시키지 않고 무시됩니다.

```rust
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::Serialize;

#[laravel::query]
#[derive(Serialize)]
pub struct Filters {
    #[validate(max_length(100))]
    search: Option<String>,
    #[validate(one_of(["name", "newest"]))]
    sort: Option<String>,
}

pub async fn index(Query(filters): Query<Filters>) -> laravel::Result<Page> {
    let users = User::query()
        .filter(User::name.contains_if_some(&filters.search))
        .order_by(User::name)
        .paginate(15)
        .await?
        .appends(&filters);

    Ok(inertia::render("Users/Index", props! { users }))
}
```

<!-- To build page URLs from another path, such as `https://example.com/admin/users?page=2`, call `with_path`: -->
`https://example.com/admin/users?page=2`처럼 다른 경로를 바탕으로 페이지 URL을 만들려면 `with_path`를 호출하세요.

```rust
let users = User::query().order_by(User::name).paginate(15).await?.with_path("/admin/users");
```

<a name="multiple-paginators-per-page"></a>
<!-- ### Multiple paginators per page -->
### Multiple paginators per page

<!-- When rendering multiple paginated lists on the same page, assign each one a distinct query parameter with `page_name`, or `cursor_name` for cursor pagination, and call `with_query_string` so paginating one list preserves the other's position: -->
같은 페이지에 페이지네이션 목록을 여러 개 표시한다면 `page_name` 또는 커서 페이지네이션의 `cursor_name`으로 각각 다른 쿼리 파라미터를 지정하세요. `with_query_string`을 호출하면 한 목록의 페이지를 넘겨도 다른 목록의 위치를 유지합니다.

```rust
let users = User::query()
    .order_by(User::name)
    .paginate(15)
    .page_name("users")
    .await?
    .with_query_string();

let posts = Post::query()
    .order_by(Post::id.desc())
    .paginate(15)
    .page_name("posts")
    .await?
    .with_query_string();
```

<a name="fetching-a-specific-page"></a>
<!-- ### Fetching a specific page -->
### Fetching a specific page

<!-- By default, paginators read the page number or cursor from the request's query string. When the page comes from somewhere else, such as a JSON request body, pass it explicitly with `page` (or `cursor` for cursor pagination). Both accept an `Option`, falling back to the request query string when given `None`: -->
기본적으로 페이지네이터는 요청의 쿼리 문자열에서 페이지 번호나 커서를 읽습니다. JSON 요청 본문처럼 다른 곳에서 페이지를 받는다면 `page` 또는 커서 페이지네이션의 `cursor`로 직접 전달하세요. 둘 다 `Option`을 받으며 `None`이면 요청 쿼리 문자열을 사용합니다.

```rust
use laravel::pagination::Paginator;
use laravel::prelude::*;

#[laravel::input]
pub struct Search {
    page: Option<u64>,
}

pub async fn search(Json(search): Json<Search>) -> laravel::Result<Json<Paginator<User>>> {
    let users = User::query().order_by(User::id).paginate(15).page(search.page).await?;

    Ok(Json(users))
}
```

<a name="manually-creating-a-paginator"></a>
<!-- ### Manually creating a paginator -->
### Manually creating a paginator

<!-- Sometimes items come from a source outside the query builder, such as raw SQL or an external API. Fetch one page of items yourself, then construct a `Paginator` from the page's items, total count, page size, and current page. `pagination::current_page` reads the current page number from the request query string: -->
원시 SQL이나 외부 API처럼 쿼리 빌더 외부에서 항목을 가져오는 경우도 있습니다. 직접 한 페이지의 항목을 가져온 뒤 해당 항목, 전체 개수, 페이지 크기, 현재 페이지로 `Paginator`를 생성하세요. `pagination::current_page`는 요청 쿼리 문자열에서 현재 페이지 번호를 읽습니다.

```rust
use laravel::db;
use laravel::pagination::{self, Paginator};
use laravel::prelude::*;

pub async fn index() -> laravel::Result<Json<Paginator<Subscriber>>> {
    let page = pagination::current_page();

    let offset = (page - 1) * 15;

    let subscribers = db::query!(
        "SELECT id, email FROM subscribers ORDER BY id LIMIT 15 OFFSET {offset}"
    )
        .select_as::<Subscriber>()
        .await?;

    let total = db::query!("SELECT COUNT(*) FROM subscribers")
        .scalar::<i64>()
        .await?
        .unwrap_or(0);

    Ok(Json(Paginator::new(subscribers, total as u64, 15, page)))
}
```

<a name="displaying-pagination-results"></a>
<!-- ## Displaying pagination results -->
## Displaying pagination results

<a name="converting-results-to-json"></a>
<!-- ### Converting results to JSON -->
### Converting results to JSON

<!-- Paginators implement `Serialize`, encoding items under `data` alongside pagination metadata and URLs. Return a paginator directly with `Json`; page 2 of `paginate(15)` serializes as follows: -->
페이지네이터는 `Serialize`를 구현하여 `data` 아래에 항목을 인코딩하고 페이지네이션 메타데이터와 URL을 함께 제공합니다. `Json`으로 페이지네이터를 직접 반환하세요. `paginate(15)`의 2페이지는 다음과 같이 직렬화됩니다.

```json
{
    "current_page": 2,
    "data": [{ "id": 16, "name": "Taylor" }],
    "first_page_url": "https://example.com/users?page=1",
    "from": 16,
    "last_page": 3,
    "last_page_url": "https://example.com/users?page=3",
    "links": [
        { "url": "https://example.com/users?page=1", "label": "&laquo; Previous", "page": 1, "active": false },
        { "url": "https://example.com/users?page=1", "label": "1", "page": 1, "active": false },
        { "url": "https://example.com/users?page=2", "label": "2", "page": 2, "active": true },
        { "url": "https://example.com/users?page=3", "label": "3", "page": 3, "active": false },
        { "url": "https://example.com/users?page=3", "label": "Next &raquo;", "page": 3, "active": false }
    ],
    "next_page_url": "https://example.com/users?page=3",
    "path": "https://example.com/users",
    "per_page": 15,
    "prev_page_url": "https://example.com/users?page=1",
    "to": 30,
    "total": 45
}
```

<!-- When there are many pages, `links` includes the first two pages, three pages on each side of the current page, and the last two pages, inserting `{ "url": null, "label": "...", "active": false }` entries for any omitted gaps. Call `on_each_side` on the paginator to adjust how many pages appear on each side of the current page: -->
페이지가 많으면 `links`에는 처음 두 페이지, 현재 페이지 양쪽의 세 페이지, 마지막 두 페이지가 포함됩니다. 생략한 구간에는 `{ "url": null, "label": "...", "active": false }` 항목을 넣습니다. 현재 페이지 양쪽에 표시할 페이지 수를 조정하려면 페이지네이터에서 `on_each_side`를 호출하세요.

```rust
let users = User::query()
    .order_by(User::name)
    .paginate(15)
    .await?
    .on_each_side(1);
```

<!-- For example, on page 10 of 20 with `on_each_side(1)`, the `links` array produces entries for `1`, `2`, `...`, `9`, `10`, `11`, `...`, `19`, and `20`: -->
예를 들어 20페이지 중 10페이지에서 `on_each_side(1)`을 사용하면 `links` 배열은 `1`, `2`, `...`, `9`, `10`, `11`, `...`, `19`, `20` 항목을 생성합니다.

```json
[
    { "url": "https://example.com/users?page=9", "label": "&laquo; Previous", "page": 9, "active": false },
    { "url": "https://example.com/users?page=1", "label": "1", "page": 1, "active": false },
    { "url": "https://example.com/users?page=2", "label": "2", "page": 2, "active": false },
    { "url": null, "label": "...", "active": false },
    { "url": "https://example.com/users?page=9", "label": "9", "page": 9, "active": false },
    { "url": "https://example.com/users?page=10", "label": "10", "page": 10, "active": true },
    { "url": "https://example.com/users?page=11", "label": "11", "page": 11, "active": false },
    { "url": null, "label": "...", "active": false },
    { "url": "https://example.com/users?page=19", "label": "19", "page": 19, "active": false },
    { "url": "https://example.com/users?page=20", "label": "20", "page": 20, "active": false },
    { "url": "https://example.com/users?page=11", "label": "Next &raquo;", "page": 11, "active": false }
]
```

<!-- `SimplePaginator` omits `last_page`, `last_page_url`, `links`, and `total` from its JSON output and includes `current_page_url`. `CursorPaginator` serializes `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor`, and `prev_page_url`. -->
`SimplePaginator`은 JSON 출력에서 `last_page`, `last_page_url`, `links`, `total`를 생략하고 `current_page_url`를 포함합니다. `CursorPaginator`은 `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor`, `prev_page_url`을 직렬화합니다.

<a name="rendering-links-in-views"></a>
<!-- ### Rendering links in views -->
### Rendering links in views

<!-- In a [view](views.md), pass the paginator in your template data, such as `data! { users }`, then loop over its `links` array. Mark each label with the `safe` filter so the HTML entities in "Previous" and "Next" render properly: -->
[view](views.md)에서 `data! { users }`처럼 템플릿 데이터로 페이지네이터를 전달한 뒤 `links` 배열을 순회하세요. 이전과 다음 레이블의 HTML 엔티티가 올바르게 렌더링되도록 각 레이블에 `safe` 필터를 적용합니다.

```html
<nav>
    {% for link in users.links %}
        {% if link.url %}
            <a
                href="{{ link.url }}"
                {% if link.active %}aria-current="page"{% endif %}
            >{{ link.label | safe }}</a>
        {% else %}
            <span>{{ link.label | safe }}</span>
        {% endif %}
    {% endfor %}
</nav>
```

<!-- When multiple views render pagination links, you can extract this markup into a [template macro](templates.md#components-with-macros): -->
여러 뷰에서 페이지네이션 링크를 표시한다면 이 마크업을 [template macro](templates.md#components-with-macros)로 추출할 수 있습니다.

```html
<!-- resources/views/components/pagination.html -->

{% macro pagination(paginator) %}
    <nav>
        {% for link in paginator.links %}
            {% if link.url %}
                <a
                    href="{{ link.url }}"
                    {% if link.active %}aria-current="page"{% endif %}
                >{{ link.label | safe }}</a>
            {% else %}
                <span>{{ link.label | safe }}</span>
            {% endif %}
        {% endfor %}
    </nav>
{% endmacro %}
```

<!-- Then import and call the macro from any view: -->
그런 다음 어느 뷰에서나 매크로를 가져와 호출하세요.

```html
{% from "components.pagination" import pagination %}

{{ pagination(users) }}
```

<a name="rendering-links-with-inertia"></a>
<!-- ### Rendering links with Inertia -->
### Rendering links with Inertia

<!-- Pass the paginator as a prop, such as `props! { users }`, and render its `links` with Inertia's `Link` component. The "Previous" and "Next" labels contain HTML entities, so render labels as HTML: -->
`props! { users }`처럼 페이지네이터를 prop으로 전달하고 Inertia의 `Link` 컴포넌트로 `links`를 렌더링하세요. 이전과 다음 레이블에는 HTML 엔티티가 있으므로 HTML로 렌더링합니다.

```tsx
import { Link } from '@inertiajs/react';

export default function Index({ users }) {
    return (
        <nav>
            {users.links.map((link, index) =>
                link.url ? (
                    <Link
                        key={index}
                        href={link.url}
                        className={link.active ? 'font-bold' : ''}
                        dangerouslySetInnerHTML={{ __html: link.label }}
                    />
                ) : (
                    <span key={index} dangerouslySetInnerHTML={{ __html: link.label }} />
                ),
            )}
        </nav>
    );
}
```

<!-- If you render pagination links on multiple pages, extract this into a reusable component (such as `<Pagination links={users.links} />`) so your pagination markup and styling stay in one place. -->
여러 페이지에서 페이지네이션 링크를 표시한다면 `<Pagination links={users.links} />` 같은 재사용 가능한 컴포넌트로 추출해 마크업과 스타일을 한곳에서 관리하세요.

<a name="infinite-scroll"></a>
<!-- ### Infinite scroll -->
### Infinite scroll

<!-- A feed often reads better as one long list that grows as the user scrolls than as numbered pages. Inertia's `<InfiniteScroll>` component loads the next page when the user nears the end of the list. Pass the paginator through `inertia::scroll_with`, which takes a callback that fetches the page: -->
피드는 번호가 매겨진 페이지보다 스크롤에 따라 늘어나는 긴 목록 하나로 보여 주는 편이 읽기 좋은 경우가 많습니다. Inertia의 `<InfiniteScroll>` 컴포넌트는 사용자가 목록 끝에 가까워지면 다음 페이지를 불러옵니다. 페이지를 가져오는 콜백을 받는 `inertia::scroll_with`를 통해 페이지네이터를 전달하세요.

```rust
use laravel::inertia::{self, Page, props};

pub async fn index() -> Page {
    inertia::render("Posts/Index", props! {
        posts => inertia::scroll_with(async || {
            Post::query().order_by(Post::id.desc()).cursor_paginate(15).await
        }),
        authors => inertia::lazy(async || User::query().order_by(User::name).get().await),
    })
}
```

<!-- To load the next page, the component requests only the `posts` prop. Because Inertia evaluates prop closures only for requested props, scroll requests execute the posts query while skipping the authors query. -->
다음 페이지를 불러올 때 컴포넌트는 `posts` prop만 요청합니다. Inertia는 요청한 prop의 클로저만 평가하므로 스크롤 요청은 게시물 쿼리를 실행하고 작성자 쿼리는 건너뜁니다.

<!-- `inertia::scroll(posts)` wraps an already-fetched paginator. Because eagerly evaluated props run before Inertia inspects which props were requested, prefer `scroll_with` whenever the page includes other props. -->
`inertia::scroll(posts)`는 이미 가져온 페이지네이터를 감쌉니다. 즉시 평가되는 prop은 Inertia가 어떤 prop이 요청되었는지 확인하기 전에 실행되므로 페이지에 다른 prop이 있다면 `scroll_with`를 우선 사용하세요.

<!-- On the page, wrap the items in `<InfiniteScroll>` with `data` set to the prop's name, and optionally pass a `loading` prop to render an indicator while the next page is being fetched: -->
페이지에서는 `data`를 prop 이름으로 설정한 `<InfiniteScroll>`로 항목을 감싸세요. 선택적으로 `loading` prop을 전달하면 다음 페이지를 가져오는 동안 표시기를 렌더링할 수 있습니다.

```tsx
import { InfiniteScroll } from '@inertiajs/react';

export default function Index({ posts }) {
    return (
        <InfiniteScroll data="posts" loading={() => <div>Loading more posts...</div>}>
            {posts.data.map((post) => (
                <article key={post.id}>{post.title}</article>
            ))}
        </InfiniteScroll>
    );
}
```

<!-- If you prefer a "Load more" button instead of automatic scrolling, add the `manual` prop and pass a `next` render prop receiving `loading`, `fetch`, and `hasMore`: -->
자동 스크롤 대신 더 불러오기 버튼을 사용하려면 `manual` prop을 추가하고 `loading`, `fetch`, `hasMore`를 받는 `next` 렌더 prop을 전달하세요.

```tsx
import { InfiniteScroll } from '@inertiajs/react';

export default function Index({ posts }) {
    return (
        <InfiniteScroll
            data="posts"
            manual
            next={({ loading, fetch, hasMore }) =>
                hasMore ? (
                    <button onClick={fetch} disabled={loading}>
                        {loading ? 'Loading...' : 'Load more'}
                    </button>
                ) : null
            }
        >
            {posts.data.map((post) => (
                <article key={post.id}>{post.title}</article>
            ))}
        </InfiniteScroll>
    );
}
```

<!-- For additional options such as reverse scrolling, scroll buffers, and table layouts, check out [Inertia's infinite scroll documentation](https://laravel.com/inertia/docs/infinite-scroll). -->
역방향 스크롤, 스크롤 버퍼, 테이블 레이아웃 등의 추가 옵션은 [Inertia's infinite scroll documentation](https://laravel.com/inertia/docs/infinite-scroll)을 확인하세요.
