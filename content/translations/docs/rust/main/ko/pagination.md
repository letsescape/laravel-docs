<!-- # Database: Pagination -->
# Database: Pagination

<!--
- [Introduction](#introduction)
- [Basic usage](#basic-usage)
    - [Paginating query results](#paginating-query-results)
    - [Paginating models](#paginating-models)
    - [Cursor pagination](#cursor-pagination)
    - [Customizing pagination URLs](#customizing-pagination-urls)
    - [Multiple paginators per page](#multiple-paginators-per-page)
    - [Fetching a specific page](#fetching-a-specific-page)
    - [Manually creating a paginator](#manually-creating-a-paginator)
- [Displaying pagination results](#displaying-pagination-results)
    - [Converting results to JSON](#converting-results-to-json)
    - [Rendering links with Inertia](#rendering-links-with-inertia)
    - [Infinite scroll](#infinite-scroll)
    - [Rendering links in views](#rendering-links-in-views)
- [Paginator methods](#paginator-methods)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Basic usage](#basic-usage)
    - [Paginating query results](#paginating-query-results)
    - [Paginating models](#paginating-models)
    - [Cursor pagination](#cursor-pagination)
    - [Customizing pagination URLs](#customizing-pagination-urls)
    - [Multiple paginators per page](#multiple-paginators-per-page)
    - [Fetching a specific page](#fetching-a-specific-page)
    - [Manually creating a paginator](#manually-creating-a-paginator)
- [Displaying pagination results](#displaying-pagination-results)
    - [Converting results to JSON](#converting-results-to-json)
    - [Rendering links with Inertia](#rendering-links-with-inertia)
    - [Infinite scroll](#infinite-scroll)
    - [Rendering links in views](#rendering-links-in-views)
- [Paginator methods](#paginator-methods)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Your users table may start with a dozen rows, but a list of every user soon grows past what one response should hold. Laravel paginates [query builder](queries.md) results and [models](models.md) with no configuration. A paginator reads the current page from the request's `page` query parameter, fetches only that page's rows, and builds the links to the other pages. You may return a paginator from an API, pass it to an Inertia page, or render its links in a view. -->
users 테이블은 열두 개 정도의 행으로 시작할 수 있지만, 전체 사용자 목록은 곧 하나의 응답에 담기에 적절한 크기를 넘어섭니다. Laravel은 별도의 설정 없이 [query builder](queries.md) 결과와 [models](models.md)에 페이지네이션을 적용합니다. 페이지네이터는 요청의 `page` 쿼리 매개변수에서 현재 페이지를 읽고, 해당 페이지의 행만 가져오며, 다른 페이지로 이동하는 링크를 만듭니다. API에서 페이지네이터를 반환하거나, Inertia 페이지에 전달하거나, 뷰에서 링크를 렌더링할 수 있습니다.

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="paginating-query-results"></a>
<!-- ### Paginating query results -->
### Paginating query results

<!-- To paginate a query, call `paginate` with the number of rows you want on each page. It sets the query's limit and offset from the request's `page` parameter. Order the query, so each row appears on exactly one page. This handler responds with 15 subscribers a page, as JSON: -->
쿼리에 페이지네이션을 적용하려면 각 페이지에 표시할 행 수를 인수로 `paginate`를 호출하세요. 요청의 `page` 매개변수를 기준으로 쿼리의 limit과 offset을 설정합니다. 각 행이 정확히 한 페이지에만 나타나도록 쿼리에 정렬을 지정하세요. 이 핸들러는 페이지당 15명의 구독자를 JSON으로 응답합니다:

```rust
use laravel::db;
use laravel::pagination::Paginator;
use laravel::prelude::*;

#[derive(db::FromRow, Serialize)]
pub struct Subscriber {
    id: i64,
    email: String,
}

pub async fn index() -> laravel::Result<Json<Paginator<Subscriber>>> {
    let subscribers = db::table("subscribers").order_by("email").paginate::<Subscriber>(15).await?;

    Ok(Json(subscribers))
}
```

<!-- `paginate` runs a second query to count the matching rows, so it knows how many pages there are. If you only show "Previous" and "Next" links, you don't need that count. `simple_paginate` skips it, which saves counting every matching row of a large table, and returns a `SimplePaginator`: -->
`paginate`는 일치하는 행의 수를 세는 두 번째 쿼리를 실행하여 전체 페이지 수를 파악합니다. "이전"과 "다음" 링크만 표시한다면 이 개수는 필요하지 않습니다. `simple_paginate`는 이 과정을 생략하여 큰 테이블에서 일치하는 모든 행을 세는 작업을 줄이고, `SimplePaginator`를 반환합니다:

```rust
let subscribers = db::table("subscribers").order_by("id").simple_paginate::<Subscriber>(15).await?;
```

<a name="paginating-models"></a>
<!-- ### Paginating models -->
### Paginating models

<!-- Model queries paginate the same way, with no type annotation, because each row is a model. The examples on the rest of this page use this `Post` model: -->
모델 쿼리에도 같은 방식으로 페이지네이션을 적용하며, 각 행이 모델이므로 타입 어노테이션이 필요하지 않습니다. 이 페이지의 나머지 예제에서는 다음 `Post` 모델을 사용합니다:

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
        .paginate(15)
        .await?;

    Ok(Json(posts))
}
```

<!-- A paginated model query loads the relations you name in [`with`](model-relationships.md), as `get` does. To send something other than the model, such as a smaller response struct, `map` the paginator's items: -->
페이지네이션이 적용된 모델 쿼리는 `get`와 마찬가지로 [`with`](model-relationships.md)에 지정한 관계를 로드합니다. 더 작은 응답 구조체처럼 모델 이외의 것을 보내려면 페이지네이터의 항목에 `map`를 적용하세요:

```rust
#[derive(Serialize)]
pub struct PostSummary {
    id: i64,
    title: String,
}

let posts = Post::query()
    .order_by(Post::id.desc())
    .paginate(15)
    .await?
    .map(|post| PostSummary { id: post.id, title: post.title });
```

<a name="cursor-pagination"></a>
<!-- ### Cursor pagination -->
### Cursor pagination

<!-- `paginate` and `simple_paginate` skip rows with an SQL `offset`. On page 500, the database reads and discards every row before it. And when a new post arrives while someone reads, every row shifts down one place, so the next page repeats the last post of the page before. -->
`paginate`와 `simple_paginate`는 SQL `offset`을 사용하여 행을 건너뜁니다. 500페이지에서는 데이터베이스가 그 앞의 모든 행을 읽고 버립니다. 또한 누군가 읽는 동안 새 게시물이 들어오면 모든 행이 한 칸씩 아래로 밀리므로, 다음 페이지에는 이전 페이지의 마지막 게시물이 다시 나타납니다.

<!-- `cursor_paginate` avoids both problems. Each page carries a cursor that holds the ordered values of its last row, and the next page starts after that row. It returns a `CursorPaginator`: -->
`cursor_paginate`는 두 문제를 모두 피합니다. 각 페이지에는 마지막 행의 정렬 기준 값이 담긴 커서가 있으며, 다음 페이지는 해당 행 다음부터 시작합니다. `CursorPaginator`를 반환합니다:

```rust
let posts = Post::query()
    .order_by(Post::created_at.desc())
    .order_by(Post::id.desc())
    .cursor_paginate(15)
    .await?;
```

<!-- The two kinds of query show the difference. On page 500, `paginate` asks the database to skip 7,485 rows: -->
두 종류의 쿼리를 보면 차이를 알 수 있습니다. 500 페이지에서 `paginate`는 데이터베이스에 7,485개의 행을 건너뛰도록 요청합니다:

```sql
SELECT * FROM posts ORDER BY created_at DESC, id DESC LIMIT 15 OFFSET 7485
```

<!-- `cursor_paginate` asks for the rows after the last one it showed, which an index on the ordered columns finds directly. It fetches one extra row to learn whether there's a next page: -->
`cursor_paginate`는 마지막으로 표시한 행 다음의 행들을 요청하며, 정렬 기준 열의 인덱스로 이 행들을 바로 찾을 수 있습니다. 다음 페이지가 있는지 확인하기 위해 행을 하나 더 가져옵니다:

```sql
SELECT * FROM posts
WHERE created_at < ? OR (created_at = ? AND id < ?)
ORDER BY created_at DESC, id DESC
LIMIT 16
```

<!-- We recommend cursor pagination for feeds, infinite scroll, and large tables. It links only to the previous and next pages, so use `paginate` when your page shows numbered links. -->
피드, 무한 스크롤, 대용량 테이블에는 커서 페이지네이션을 권장합니다. 이전 페이지와 다음 페이지로만 연결되므로, 페이지에 번호가 매겨진 링크를 표시하려면 `paginate`를 사용하세요.

<!-- Order by columns that together hold a different value for each row, such as a timestamp followed by the key. A model query without an `order_by` pages by its key. The ordered columns can't hold NULL, and a query from `db::table` must select them, because the paginator reads each page's cursor from its last row. The request carries the cursor in its `cursor` query parameter. -->
타임스탬프 다음에 키를 지정하는 것처럼, 조합했을 때 각 행마다 서로 다른 값을 갖는 열들을 기준으로 정렬하세요. `order_by`가 없는 모델 쿼리는 키를 기준으로 페이지를 나눕니다. 정렬 기준 열에는 NULL이 들어갈 수 없으며, 페이지네이터가 각 페이지의 마지막 행에서 커서를 읽으므로 `db::table`를 사용하는 쿼리는 해당 열들을 선택해야 합니다. 요청은 `cursor` 쿼리 매개변수로 커서를 전달합니다.

<a name="customizing-pagination-urls"></a>
<!-- ### Customizing pagination URLs -->
### Customizing pagination URLs

<!-- Page URLs use the current request's URL and add the page, as in `https://example.com/users?page=2`. They leave out the request's other query parameters, so a link to page 2 of a search drops the search. To keep the whole query string, such as a search and a sort order, call `with_query_string`: -->
페이지 URL은 현재 요청의 URL을 사용하고 `https://example.com/users?page=2`처럼 페이지를 추가합니다. 요청의 다른 쿼리 매개변수는 제외하므로, 검색 결과의 2 페이지로 이동하는 링크에서는 검색 조건이 사라집니다. 검색 조건과 정렬 순서 등 전체 쿼리 문자열을 유지하려면 `with_query_string`를 호출하세요:

```rust
let users = User::query().order_by(User::name).paginate(15).await?.with_query_string();
```

<!-- To keep only the parameters you read, pass them to `appends`. It takes key-value pairs, such as `[("view", "grid")]`, or a struct, such as the filters you read from the request, and leaves out `None` values. Mark the filters [`lenient`](validation.md#lenient-input). Then a bad value from an old bookmark, such as `?sort=bogus`, drops that one filter instead of redirecting away from the list: -->
읽어 들인 매개변수만 유지하려면 `appends`에 전달하세요. `[("view", "grid")]`와 같은 키-값 쌍이나 요청에서 읽어 들인 필터와 같은 구조체를 받으며, `None` 값은 제외합니다. 필터에 [`lenient`](validation.md#lenient-input)를 지정하세요. 그러면 오래된 북마크에 있는 `?sort=bogus` 같은 잘못된 값이 목록을 벗어나도록 리디렉션하는 대신 해당 필터만 제거합니다:

```rust
use laravel::inertia::{self, Response, props};
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[derive(Serialize)]
#[validate(anyone, lenient)]
pub struct Filters {
    #[validate(max_length = 100)]
    search: Option<String>,
    #[validate(one_of("name", "newest"))]
    sort: Option<String>,
}

pub async fn index(Valid(filters): Valid<Filters>) -> laravel::Result<Response> {
    let users = User::query()
        .filter(filters.search.as_ref().map(|term| User::name.like(format!("%{term}%"))))
        .order_by(User::name)
        .paginate(15)
        .await?
        .appends(&filters);

    inertia::render("Users/Index", props! { users })
}
```

<!-- To build page URLs from another path, such as `https://example.com/admin/users?page=2`, call `with_path`: -->
`https://example.com/admin/users?page=2` 같은 다른 경로를 기반으로 페이지 URL을 만들려면 `with_path`를 호출하세요:

```rust
let users = User::query().order_by(User::name).paginate(15).await?.with_path("/admin/users");
```

<a name="multiple-paginators-per-page"></a>
<!-- ### Multiple paginators per page -->
### Multiple paginators per page

<!-- To show two paginated lists on one page, give each its own query parameter with `page_name`, or `cursor_name` for cursor pagination. Keep the request's query string, so a link for one list doesn't reset the other: -->
한 페이지에 페이지네이션이 적용된 목록 두 개를 표시하려면 `page_name`를 사용해 각각에 고유한 쿼리 매개변수를 지정하세요. 커서 페이지네이션에는 `cursor_name`를 사용하세요. 한 목록의 링크가 다른 목록을 초기화하지 않도록 요청의 쿼리 문자열을 유지하세요:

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

<!-- A paginator reads its page from the query string. When the page comes from somewhere else, such as a JSON body, pass it to `page`, or pass a cursor to `cursor`. Both take an `Option`, and `None` reads the request as usual: -->
페이지네이터는 쿼리 문자열에서 페이지를 읽습니다. 페이지가 JSON 본문과 같은 다른 곳에서 전달되는 경우 `page`에 전달하거나, 커서를 `cursor`에 전달하세요. 둘 다 `Option`를 받으며, `None`는 평소처럼 요청을 읽습니다:

```rust
use laravel::pagination::Paginator;
use laravel::prelude::*;

#[derive(Deserialize)]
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

<!-- Sometimes your items come from somewhere a query builder can't reach, such as raw SQL or an external API. Fetch one page of them yourself, then build a `Paginator` from the page's items, the total count, the page size, and the current page. `pagination::current_page` reads the page from the request the same way `paginate` does: -->
때로는 원시 SQL이나 외부 API처럼 쿼리 빌더가 접근할 수 없는 곳에서 항목을 가져와야 합니다. 한 페이지 분량의 항목을 직접 가져온 다음, 해당 페이지의 항목, 전체 개수, 페이지 크기, 현재 페이지로 `Paginator`를 만드세요. `pagination::current_page`는 `paginate`와 같은 방식으로 요청에서 페이지를 읽습니다:

```rust
use laravel::db;
use laravel::pagination::{self, Paginator};
use laravel::prelude::*;

pub async fn index() -> laravel::Result<Json<Paginator<Subscriber>>> {
    let page = pagination::current_page();
    let offset = (page - 1) * 15;

    let subscribers = db::query!("SELECT id, email FROM subscribers ORDER BY id LIMIT 15 OFFSET {offset}")
        .select_as::<Subscriber>()
        .await?;

    let total = db::query!("SELECT COUNT(*) FROM subscribers").scalar::<i64>().await?.unwrap_or(0);

    Ok(Json(Paginator::new(subscribers, total as u64, 15, page)))
}
```

<a name="displaying-pagination-results"></a>
<!-- ## Displaying pagination results -->
## Displaying pagination results

<a name="converting-results-to-json"></a>
<!-- ### Converting results to JSON -->
### Converting results to JSON

<!-- A paginator serializes its items under `data`, beside its page numbers and URLs. Return it from a handler with `Json`. Page 2 of `paginate(15)` looks like this: -->
페이지네이터는 항목을 `data` 아래에 직렬화하고, 페이지 번호와 URL도 함께 포함합니다. 핸들러에서 `Json`로 반환하세요. `paginate(15)`의 2 페이지는 다음과 같습니다:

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

<!-- With many pages, `links` shows three pages on each side of the current page, and `...` for the pages it leaves out. `on_each_side(1)` shows one instead. -->
페이지가 많으면 `links`는 현재 페이지의 양쪽에 각각 세 페이지를 표시하고, 생략한 페이지는 `...`로 표시합니다. `on_each_side(1)`는 대신 양쪽에 각각 한 페이지를 표시합니다.

<!-- A simple paginator leaves out `last_page`, `last_page_url`, `links`, and `total`. A cursor paginator has `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor`, and `prev_page_url`. -->
단순 페이지네이터는 `last_page`, `last_page_url`, `links`, `total`를 생략합니다. 커서 페이지네이터에는 `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor`, `prev_page_url`이 있습니다.

<a name="rendering-links-with-inertia"></a>
<!-- ### Rendering links with Inertia -->
### Rendering links with Inertia

<!-- Pass the paginator as a prop, such as `props! { users }`, and render its `links` with Inertia's `Link` component. The "Previous" and "Next" labels contain HTML entities, so render labels as HTML: -->
페이지네이터를 `props! { users }`와 같은 prop으로 전달하고, Inertia의 `Link` 컴포넌트로 페이지네이터의 `links`를 렌더링하세요. "이전" 및 "다음" 레이블에는 HTML 엔터티가 포함되어 있으므로 레이블을 HTML로 렌더링하세요:

```tsx
import { Link } from '@inertiajs/react';

export default function Index({ users }) {
    return (
        <nav>
            {users.links.map((link, index) =>
                link.url ? (
                    <Link key={index} href={link.url} className={link.active ? 'font-bold' : ''} dangerouslySetInnerHTML={{ __html: link.label }} />
                ) : (
                    <span key={index} dangerouslySetInnerHTML={{ __html: link.label }} />
                ),
            )}
        </nav>
    );
}
```

<a name="infinite-scroll"></a>
<!-- ### Infinite scroll -->
### Infinite scroll

<!-- A feed often reads better as one long list that grows as the user scrolls than as numbered pages. Inertia's `<InfiniteScroll>` component loads the next page when the user nears the end of the list. Pass the paginator through `inertia::scroll_with`, which takes a callback that fetches the page: -->
피드는 번호가 매겨진 페이지보다 사용자가 스크롤할수록 늘어나는 하나의 긴 목록으로 표시할 때 읽기 편한 경우가 많습니다. Inertia의 `<InfiniteScroll>` 컴포넌트는 사용자가 목록의 끝에 가까워지면 다음 페이지를 불러옵니다. 페이지를 가져오는 콜백을 받는 `inertia::scroll_with`를 통해 페이지네이터를 전달하세요:

```rust
use laravel::inertia::{self, Response, props};
use laravel::prelude::*;

pub async fn index() -> laravel::Result<Response> {
    inertia::render("Posts/Index", props! {
        posts => inertia::scroll_with(async || {
            Post::query().order_by(Post::id.desc()).cursor_paginate(15).await
        }),
        authors => inertia::lazy(async || User::query().order_by(User::name).get().await),
    })
}
```

<!-- To load the next page, the component asks the server for the `posts` prop alone. Inertia runs a prop's callback only when the response includes that prop, so the request runs the posts query and skips the authors query. -->
다음 페이지를 불러오기 위해 컴포넌트는 서버에 `posts` prop만 요청합니다. Inertia는 응답에 해당 prop이 포함될 때만 그 prop의 콜백을 실행하므로, 이 요청은 게시물 쿼리를 실행하고 작성자 쿼리는 건너뜁니다.

<!-- `inertia::scroll(posts)` takes a paginator you already fetched. Because the handler fetches every prop before Inertia sees which ones the request asked for, each scroll request then runs every query on the page. Use `scroll` only when the page has no other props. -->
`inertia::scroll(posts)`는 이미 조회한 페이지네이터를 받습니다. Inertia가 요청에서 어떤 prop을 요구했는지 확인하기 전에 핸들러가 모든 prop을 조회하므로, 각 스크롤 요청은 페이지의 모든 쿼리를 실행하게 됩니다. 페이지에 다른 prop이 없을 때만 `scroll`를 사용하세요.

<!-- On the page, wrap the items in `<InfiniteScroll>`, and set `data` to the prop's name: -->
페이지에서 항목들을 `<InfiniteScroll>`로 감싸고, `data`를 prop의 이름으로 설정하세요:

```tsx
import { InfiniteScroll } from '@inertiajs/react';

export default function Index({ posts }) {
    return (
        <InfiniteScroll data="posts">
            {posts.data.map((post) => (
                <article key={post.id}>{post.title}</article>
            ))}
        </InfiniteScroll>
    );
}
```

<!-- See [Inertia's infinite scroll docs](https://inertiajs.com/docs/v3/data-props/infinite-scroll) for manual loading, loading states, and tables. -->
수동 로딩, 로딩 상태, 테이블에 대해서는 [Inertia's infinite scroll docs](https://inertiajs.com/docs/v3/data-props/infinite-scroll)를 참고하세요.

<a name="rendering-links-in-views"></a>
<!-- ### Rendering links in views -->
### Rendering links in views

<!-- In a [view](views.md), pass the paginator as data, such as `data! { users }`. Then loop over its `links` with your own markup, and mark each label `safe` so the entities in "Previous" and "Next" render: -->
[view](views.md)에서 `data! { users }`와 같이 페이지네이터를 데이터로 전달하세요. 그런 다음 직접 작성한 마크업으로 페이지네이터의 `links`를 순회하고, "Previous"와 "Next"의 엔티티가 렌더링되도록 각 레이블을 `safe`로 표시하세요:

```html
<nav>
    {% for link in users.links %}
        {% if link.url %}
            <a href="{{ link.url }}" {% if link.active %}aria-current="page"{% endif %}>{{ link.label | safe }}</a>
        {% else %}
            <span>{{ link.label | safe }}</span>
        {% endif %}
    {% endfor %}
</nav>
```

<a name="paginator-methods"></a>
<!-- ## Paginator methods -->
## Paginator methods

<!-- Every paginator has these methods: -->
모든 페이지네이터에는 다음 메서드가 있습니다:

<!--
| Method | Description |
| --- | --- |
| `items()`, `into_items()` | The items on the current page. |
| `per_page()` | The number of items per page. |
| `has_more_pages()` | Whether another page follows the current page. |
| `previous_page_url()`, `next_page_url()` | The URLs of the previous and next pages, or `None` at either end. |
| `map(f)` | Replace each item with what `f` returns. |
| `with_query_string()`, `appends(query)`, `with_path(path)` | Change the page URLs. |
-->
| 메서드 | 설명 |
| --- | --- |
| `items()`, `into_items()` | 현재 페이지의 항목. |
| `per_page()` | 페이지당 항목 수. |
| `has_more_pages()` | 현재 페이지 다음에 다른 페이지가 있는지 여부. |
| `previous_page_url()`, `next_page_url()` | 이전 페이지와 다음 페이지의 URL이며, 양쪽 끝에서는 `None`입니다. |
| `map(f)` | 각 항목을 `f`이 반환하는 값으로 바꿉니다. |
| `with_query_string()`, `appends(query)`, `with_path(path)` | 페이지 URL을 변경합니다. |

<!-- Each kind of paginator adds a few of its own: -->
각 페이지네이터 유형은 고유한 메서드를 몇 가지 추가로 제공합니다:

<!--
| Method | Paginators | Description |
| --- | --- | --- |
| `current_page()` | `Paginator`, `SimplePaginator` | The current page number, starting at 1. |
| `url(page)` | `Paginator`, `SimplePaginator` | The URL of a page. |
| `last_page()` | `Paginator` | The number of the last page. |
| `total()` | `Paginator` | The number of matching rows across all pages. |
| `on_each_side(count)` | `Paginator` | The number of page links on each side of the current page in `links`. |
| `previous_cursor()`, `next_cursor()` | `CursorPaginator` | The cursors of the previous and next pages, or `None` at either end. |
| `on_first_page()` | `CursorPaginator` | Whether the current page is the first page. |
-->
| 메서드 | 페이지네이터 | 설명 |
| --- | --- | --- |
| `current_page()` | `Paginator`, `SimplePaginator` | 1부터 시작하는 현재 페이지 번호입니다. |
| `url(page)` | `Paginator`, `SimplePaginator` | 페이지의 URL. |
| `last_page()` | `Paginator` | 마지막 페이지의 번호. |
| `total()` | `Paginator` | 모든 페이지에서 조건에 일치하는 행의 수. |
| `on_each_side(count)` | `Paginator` | `links`에서 현재 페이지의 양쪽에 표시되는 페이지 링크 수. |
| `previous_cursor()`, `next_cursor()` | `CursorPaginator` | 이전 페이지와 다음 페이지의 커서이며, 양쪽 끝에서는 `None`입니다. |
| `on_first_page()` | `CursorPaginator` | 현재 페이지가 첫 번째 페이지인지 여부. |
