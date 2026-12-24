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
アプリケーションが成長すると、データベーステーブル全体を1回のレスポンスで返す方法はすぐに現実的でなくなります。Laravelのページネータは、追加設定なしで [query builder](queries.md) や [models](models.md) と直接連携します。リクエストの `page` クエリパラメータから現在のページを読み取り、そのページの行だけを取得して前後のページへのリンクを生成します。APIハンドラーから直接返す、Inertiaページに渡す、ビュー内にリンクを描画する、といった使い方ができます。

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="paginating-query-results"></a>
<!-- ### Paginating query results -->
### Paginating query results

<!-- To paginate a query, call `paginate` with the number of items you want per page. Laravel calculates the limit and offset from the request's `page` query parameter. Always include an explicit `order_by` clause so rows stay on consistent pages across requests. For example, this handler returns 15 subscribers per page as JSON: -->
クエリをページ分割するには、1ページあたりの件数を渡して `paginate` を呼び出します。Laravelはリクエストの `page` クエリパラメータからlimitとoffsetを計算します。リクエスト間で各行が同じページに並ぶよう、必ず明示的な `order_by` 句を含めてください。次のハンドラーは1ページあたり15人の購読者をJSONで返します。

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
`Paginator` をJSONとして返したりビューに渡したりするほか、Rustで直接参照し、現在のページのレコード、合計数、ナビゲーションURLを取得することもできます。全メソッドは [Paginator methods](#paginator-methods) を参照してください。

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
`paginate` は総ページ数を計算するため、条件に一致する全行を数えるクエリを追加で実行します。UIに前へ・次へリンクだけが必要な場合は `simple_paginate` を使用してください。大きなテーブルで件数を数えるクエリを省略し、`SimplePaginator` を返します。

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
モデルクエリにはすでにモデルの型が付いているため、行の型を指定せずに直接ページ分割できます。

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
ページネーションされたモデルクエリは、`get`のように[`with`](model-relationships.md)に渡されたリレーションをすべて事前ロードします。選択したフィールドのみを公開するには、`map`を呼び出し、結果のページネータを JSON として返します。同じ`Post`モデルとインポートを使用すると、ハンドラは次のようになります。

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
`data`内の各項目には、`id`と`title`のみが含まれるようになります。`current_page`や`total`などのページネーションフィールドはトップレベルで`data`と並んだままで、ページネーションリンクも保持されます。

<a name="cursor-pagination"></a>
<!-- ### Cursor pagination -->
### Cursor pagination

<!-- Offset-based pagination (`paginate` and `simple_paginate`) skips rows with a SQL `OFFSET` clause. On deep pages, the database still has to scan and discard every skipped row, and if new records are inserted while a user is paging through results, rows shift downward and may appear twice across adjacent pages. -->
オフセットベースのページネーション（`paginate` と `simple_paginate`）は、SQLの `OFFSET` 句で行をスキップします。後方のページでは、データベースがスキップ対象の全行を読み取って破棄する必要があります。また、ユーザーがページを移動している間に新しいレコードが挿入されると、行が後ろへずれて隣接するページに重複して表示されることがあります。

<!-- `cursor_paginate` avoids both issues by encoding the ordered column values of the last row into an opaque `cursor` query parameter so the next request resumes directly after that row. It returns a `CursorPaginator`: -->
`cursor_paginate` は最後の行の並べ替え列の値を不透明な `cursor` クエリパラメータにエンコードし、次のリクエストをその行の直後から再開することで、両方の問題を回避します。`CursorPaginator` を返します。

```rust
let posts = Post::query()
    .order_by(Post::created_at.desc())
    .order_by(Post::id.desc())
    .cursor_paginate(15)
    .await?;
```

<!-- For example, on page 500, `paginate` forces the database to scan and discard 7,485 rows: -->
たとえば500ページ目では、`paginate` によってデータベースが7,485行を読み取って破棄することになります。

```sql
SELECT * FROM posts ORDER BY created_at DESC, id DESC LIMIT 15 OFFSET 7485
```

<!-- By contrast, `cursor_paginate` queries directly for rows after the previous page's cursor, taking advantage of an index on the ordered columns. It fetches one extra row to determine whether another page exists: -->
`cursor_paginate` は並べ替え列のインデックスを利用して、前のページのカーソルより後の行を直接取得します。次のページの有無を判定するために、1行余分に取得します。

```sql
SELECT * FROM posts
WHERE (created_at, id) < (?, ?)
ORDER BY created_at DESC, id DESC
LIMIT 16
```

<!-- We recommend cursor pagination for feeds, infinite scroll, and large tables. Because cursor pagination only provides previous and next links, use `paginate` when your UI requires numbered page links. -->
フィード、無限スクロール、大きなテーブルにはカーソルページネーションを推奨します。カーソルページネーションは前へ・次へリンクのみを提供するため、UIにページ番号付きリンクが必要な場合は `paginate` を使用してください。

<!-- Order by a combination of columns that uniquely identifies every row, such as a timestamp followed by the primary key. Model queries without an `order_by` default to ordering by their primary key. Ordered columns must be non-nullable, and `db::table` queries must select them so the paginator can construct the cursor from the final row. -->
タイムスタンプに続けて主キーを使うなど、各行を一意に識別できる列の組み合わせで並べ替えてください。`order_by` がないモデルクエリは、デフォルトで主キー順になります。並べ替え列はNULL不可である必要があり、最後の行からカーソルを構築できるよう、`db::table` クエリでそれらの列を選択する必要があります。

<a name="paginator-methods"></a>
<!-- ### Paginator methods -->
### Paginator methods

<!-- Every paginator (`Paginator`, `SimplePaginator`, and `CursorPaginator`) provides these methods: -->
すべてのページネータ（`Paginator`、`SimplePaginator`、`CursorPaginator`）は次のメソッドを提供します。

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
| メソッド | 説明 |
| --- | --- |
| `items()`, `into_items()` | 現在のページの項目のスライス（`&[T]`）または所有された`Vec<T>`を返します。 |
| `per_page()` | 1ページあたりの項目数を返します。 |
| `has_more_pages()` | 現在のページの次にページがあるかどうかを返します。 |
| `previous_page_url()`, `next_page_url()` | 前または次のページのURLを返します。前または次のページがない場合は`None`を返します。 |
| `map(f)` | クロージャ`f`を使用して、現在のページの各項目を変換します。 |
| `with_query_string()`, `appends(query)`, `with_path(path)` | 生成されるページネーションのURLをカスタマイズします。 |

<!-- Offset-based paginators (`Paginator` and `SimplePaginator`) also provide: -->
オフセットベースのページネータ（`Paginator` と `SimplePaginator`）は次のメソッドも提供します。

<!--
| Method | Description |
| --- | --- |
| `current_page()` | Returns the current 1-based page number. |
| `url(page)` | Generates the URL for a given page number. |
-->
| メソッド | 説明 |
| --- | --- |
| `current_page()` | 現在のページ番号を1から始まる値で返します。 |
| `url(page)` | 指定されたページ番号のURLを生成します。 |

<!-- `Paginator` (returned by `paginate`) adds methods based on the total row count: -->
`paginate` が返す `Paginator` は、総行数に基づくメソッドを追加で提供します。

<!--
| Method | Description |
| --- | --- |
| `total()` | Returns the total number of matching rows across all pages. |
| `last_page()` | Returns the page number of the final page. |
| `on_each_side(count)` | Sets how many page links appear on each side of the current page in `links`. |
-->
| メソッド | 説明 |
| --- | --- |
| `total()` | 全ページにわたる一致する行の総数を返します。 |
| `last_page()` | 最終ページのページ番号を返します。 |
| `on_each_side(count)` | `links`で現在のページの両側に表示するページリンクの数を設定します。 |

<!-- `CursorPaginator` (returned by `cursor_paginate`) adds cursor helpers: -->
`cursor_paginate` が返す `CursorPaginator` はカーソルのヘルパを追加で提供します。

<!--
| Method | Description |
| --- | --- |
| `previous_cursor()`, `next_cursor()` | Returns the encoded cursor for the previous or next page, or `None` at either end. |
| `on_first_page()` | Returns whether the current page is the first page. |
-->
| メソッド | 説明 |
| --- | --- |
| `previous_cursor()`, `next_cursor()` | 前または次のページのエンコードされたカーソルを返します。それぞれの端では `None` を返します。 |
| `on_first_page()` | 現在のページが最初のページかどうかを返します。 |

<a name="customizing-pagination-urls"></a>
<!-- ### Customizing pagination URLs -->
### Customizing pagination URLs

<!-- By default, pagination URLs inherit the current request path and append only the `page` parameter, such as `https://example.com/users?page=2`. Other query parameters are omitted, so navigating to page 2 drops active search or sort filters. Call `with_query_string` to preserve the entire query string: -->
デフォルトのページネーションURLは現在のリクエストパスを引き継ぎ、`https://example.com/users?page=2` のように `page` パラメータだけを追加します。他のクエリパラメータは省略されるため、2ページ目へ移動すると有効な検索や並べ替えのフィルターが失われます。クエリ文字列全体を保持するには `with_query_string` を呼び出してください。

```rust
let users = User::query().order_by(User::name).paginate(15).await?.with_query_string();
```

<!-- To preserve only specific parameters, pass them to `appends`. It accepts key-value pairs such as `[("view", "grid")]` or a serializable struct such as your query filters, omitting `None` fields. Using [`#[laravel::query]`](requests.md#query-string-input) ensures an invalid bookmark parameter such as `?sort=bogus` is ignored instead of failing the page: -->
特定のパラメータだけを保持するには `appends` に渡します。`[("view", "grid")]` のようなキーと値のペアや、クエリフィルターなどのシリアライズ可能な構造体を受け取り、`None` のフィールドは省略します。[`#[laravel::query]`](requests.md#query-string-input) を使用すると、`?sort=bogus` のようなブックマーク内の無効なパラメータは、ページを失敗させずに無視されます。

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
`https://example.com/admin/users?page=2` のように別のパスからページURLを生成するには、`with_path` を呼び出してください。

```rust
let users = User::query().order_by(User::name).paginate(15).await?.with_path("/admin/users");
```

<a name="multiple-paginators-per-page"></a>
<!-- ### Multiple paginators per page -->
### Multiple paginators per page

<!-- When rendering multiple paginated lists on the same page, assign each one a distinct query parameter with `page_name`, or `cursor_name` for cursor pagination, and call `with_query_string` so paginating one list preserves the other's position: -->
同じページで複数のページ分割されたリストを表示する場合は、`page_name`、カーソルページネーションでは `cursor_name` を使って、それぞれ異なるクエリパラメータを割り当ててください。`with_query_string` を呼び出すことで、一方のページを移動しても他方の位置を保持できます。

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
デフォルトでは、ページネータはリクエストのクエリ文字列からページ番号やカーソルを読み取ります。JSONリクエストボディなど別の場所から取得する場合は、`page`、カーソルページネーションでは `cursor` で明示的に渡してください。どちらも `Option` を受け取り、`None` の場合はリクエストのクエリ文字列にフォールバックします。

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
生のSQLや外部APIなど、クエリビルダ以外から項目を取得する場合もあります。1ページ分の項目を自分で取得し、その項目、総件数、ページサイズ、現在のページから `Paginator` を構築してください。`pagination::current_page` はリクエストのクエリ文字列から現在のページ番号を読み取ります。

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
ページネータは `Serialize` を実装し、項目を `data` の下にエンコードするとともに、ページネーションのメタデータとURLを含めます。`Json` でページネータを直接返してください。`paginate(15)` の2ページ目は次のようにシリアライズされます。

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
ページ数が多い場合、`links` には最初の2ページ、現在のページの前後3ページ、最後の2ページが含まれます。省略区間には `{ "url": null, "label": "...", "active": false }` が挿入されます。現在のページの両側に表示するページ数は、ページネータの `on_each_side` で調整してください。

```rust
let users = User::query()
    .order_by(User::name)
    .paginate(15)
    .await?
    .on_each_side(1);
```

<!-- For example, on page 10 of 20 with `on_each_side(1)`, the `links` array produces entries for `1`, `2`, `...`, `9`, `10`, `11`, `...`, `19`, and `20`: -->
たとえば全20ページの10ページ目で `on_each_side(1)` を指定すると、`links` 配列は `1`、`2`、`...`、`9`、`10`、`11`、`...`、`19`、`20` の項目を生成します。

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
`SimplePaginator`はJSON出力から`last_page`、`last_page_url`、`links`、`total`を省略し、`current_page_url`を含めます。`CursorPaginator`は`data`、`path`、`per_page`、`next_cursor`、`next_page_url`、`prev_cursor`、`prev_page_url`をシリアライズします。

<a name="rendering-links-in-views"></a>
<!-- ### Rendering links in views -->
### Rendering links in views

<!-- In a [view](views.md), pass the paginator in your template data, such as `data! { users }`, then loop over its `links` array. Mark each label with the `safe` filter so the HTML entities in "Previous" and "Next" render properly: -->
[view](views.md) では、`data! { users }` のようにページネータをテンプレートデータとして渡し、その `links` 配列をループします。前へ・次へのラベル内のHTMLエンティティが正しく表示されるよう、各ラベルに `safe` フィルターを適用してください。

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
複数のビューでページネーションリンクを描画する場合、このマークアップを [template macro](templates.md#components-with-macros) に切り出せます。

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
あとは任意のビューからマクロをインポートして呼び出します。

```html
{% from "components.pagination" import pagination %}

{{ pagination(users) }}
```

<a name="rendering-links-with-inertia"></a>
<!-- ### Rendering links with Inertia -->
### Rendering links with Inertia

<!-- Pass the paginator as a prop, such as `props! { users }`, and render its `links` with Inertia's `Link` component. The "Previous" and "Next" labels contain HTML entities, so render labels as HTML: -->
ページネーターを`props! { users }`などのpropとして渡し、その`links`をInertiaの`Link`コンポーネントで描画します。「Previous」と「Next」のラベルにはHTMLエンティティが含まれるため、ラベルをHTMLとして描画します。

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
複数のページでページネーションリンクを表示する場合は、`<Pagination links={users.links} />` などの再利用可能なコンポーネントに切り出し、マークアップとスタイルを1か所にまとめてください。

<a name="infinite-scroll"></a>
<!-- ### Infinite scroll -->
### Infinite scroll

<!-- A feed often reads better as one long list that grows as the user scrolls than as numbered pages. Inertia's `<InfiniteScroll>` component loads the next page when the user nears the end of the list. Pass the paginator through `inertia::scroll_with`, which takes a callback that fetches the page: -->
フィードは、ページ番号で区切るよりも、スクロールに応じて伸びる1本のリストのほうが読みやすいことがあります。Inertiaの `<InfiniteScroll>` コンポーネントは、ユーザーがリストの末尾に近づくと次のページを読み込みます。ページを取得するコールバックを受け取る `inertia::scroll_with` を通じて、ページネータを渡してください。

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
次のページを読み込む際、コンポーネントは `posts` propだけを要求します。Inertiaは要求されたpropのクロージャだけを評価するため、スクロールリクエストは投稿のクエリを実行し、著者のクエリをスキップします。

<!-- `inertia::scroll(posts)` wraps an already-fetched paginator. Because eagerly evaluated props run before Inertia inspects which props were requested, prefer `scroll_with` whenever the page includes other props. -->
`inertia::scroll(posts)` は取得済みのページネータをラップします。即時評価されるpropは、Inertiaが要求されたpropを確認する前に実行されるため、ページにほかのpropが含まれる場合は `scroll_with` を優先してください。

<!-- On the page, wrap the items in `<InfiniteScroll>` with `data` set to the prop's name, and optionally pass a `loading` prop to render an indicator while the next page is being fetched: -->
ページ側では、`data` にprop名を設定した `<InfiniteScroll>` で項目を囲みます。必要に応じて `loading` propを渡すと、次のページの取得中にインジケーターを表示できます。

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
自動スクロールの代わりに「さらに読み込む」ボタンを使うには、`manual` propを追加し、`loading`、`fetch`、`hasMore` を受け取る `next` レンダーpropを渡してください。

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
逆方向のスクロール、スクロールバッファ、テーブルレイアウトなどの追加オプションについては、[Inertia's infinite scroll documentation](https://laravel.com/inertia/docs/infinite-scroll)を参照してください。
