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
users テーブルは最初は十数行かもしれませんが、すべてのユーザーの一覧は、すぐに1つのレスポンスに収めるべき量を超えてしまいます。Laravel は、設定なしで [query builder](queries.md) の結果と [models](models.md) をページ分割します。ページネーターは、リクエストの `page` クエリパラメーターから現在のページを読み取り、そのページの行だけを取得して、ほかのページへのリンクを生成します。ページネーターは、API から返したり、Inertia ページに渡したり、そのリンクをビューに描画したりできます。

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="paginating-query-results"></a>
<!-- ### Paginating query results -->
### Paginating query results

<!-- To paginate a query, call `paginate` with the number of rows you want on each page. It sets the query's limit and offset from the request's `page` parameter. Order the query, so each row appears on exactly one page. This handler responds with 15 subscribers a page, as JSON: -->
クエリをページ分割するには、各ページに表示する行数を指定して `paginate` を呼び出します。リクエストの `page` パラメーターに基づいて、クエリの limit と offset が設定されます。各行が必ず1つのページだけに表示されるように、クエリに並び順を指定してください。このハンドラーは、1ページあたり 15 件の購読者を JSON で返します。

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
`paginate` は、一致する行を数えるために2つ目のクエリを実行し、ページ数を把握します。「前へ」と「次へ」のリンクだけを表示する場合、この件数は必要ありません。`simple_paginate` はこの処理を省略するため、大きなテーブルで一致するすべての行を数えずに済み、`SimplePaginator` を返します。

```rust
let subscribers = db::table("subscribers").order_by("id").simple_paginate::<Subscriber>(15).await?;
```

<a name="paginating-models"></a>
<!-- ### Paginating models -->
### Paginating models

<!-- Model queries paginate the same way, with no type annotation, because each row is a model. The examples on the rest of this page use this `Post` model: -->
モデルクエリも同じ方法でページ分割できます。各行がモデルなので、型注釈は必要ありません。このページの以降の例では、次の `Post` モデルを使用します。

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
ページ分割されたモデルクエリは、`get` と同様に、[`with`](model-relationships.md) で指定したリレーションを読み込みます。より小さなレスポンス構造体など、モデル以外のものを送信するには、ページネーターの項目に `map` を適用します。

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
`paginate` と `simple_paginate` は、SQL の `offset` で行をスキップします。500 ページ目では、データベースはそれより前のすべての行を読み取って破棄します。また、誰かが読んでいる間に新しい投稿が追加されると、すべての行が1つずつ後ろにずれるため、次のページには前のページの最後の投稿が再び表示されます。

<!-- `cursor_paginate` avoids both problems. Each page carries a cursor that holds the ordered values of its last row, and the next page starts after that row. It returns a `CursorPaginator`: -->
`cursor_paginate` は、この両方の問題を回避します。各ページには、最後の行の並び順に使われる値を保持するカーソルが含まれ、次のページはその行の後から始まります。戻り値は `CursorPaginator` です。

```rust
let posts = Post::query()
    .order_by(Post::created_at.desc())
    .order_by(Post::id.desc())
    .cursor_paginate(15)
    .await?;
```

<!-- The two kinds of query show the difference. On page 500, `paginate` asks the database to skip 7,485 rows: -->
2 種類のクエリを比べると、その違いがわかります。ページ 500 では、`paginate` はデータベースに 7,485 行をスキップするよう要求します:

```sql
SELECT * FROM posts ORDER BY created_at DESC, id DESC LIMIT 15 OFFSET 7485
```

<!-- `cursor_paginate` asks for the rows after the last one it showed, which an index on the ordered columns finds directly. It fetches one extra row to learn whether there's a next page: -->
`cursor_paginate` は、最後に表示した行より後の行を要求します。並べ替え対象のカラムにインデックスがあれば、それらの行を直接見つけられます。次のページがあるかどうかを確認するために、1 行多く取得します:

```sql
SELECT * FROM posts
WHERE created_at < ? OR (created_at = ? AND id < ?)
ORDER BY created_at DESC, id DESC
LIMIT 16
```

<!-- We recommend cursor pagination for feeds, infinite scroll, and large tables. It links only to the previous and next pages, so use `paginate` when your page shows numbered links. -->
フィード、無限スクロール、大きなテーブルにはカーソルページネーションを推奨します。前のページと次のページへのリンクのみを提供するため、ページ番号付きのリンクを表示する場合は `paginate` を使用してください。

<!-- Order by columns that together hold a different value for each row, such as a timestamp followed by the key. A model query without an `order_by` pages by its key. The ordered columns can't hold NULL, and a query from `db::table` must select them, because the paginator reads each page's cursor from its last row. The request carries the cursor in its `cursor` query parameter. -->
タイムスタンプ、続いてキーのように、組み合わせた値が行ごとに異なるカラムで並べ替えてください。`order_by` のないモデルクエリは、キーに基づいてページ分割します。並べ替え対象のカラムに NULL を含めることはできません。また、ページネーターは各ページの最後の行からカーソルを読み取るため、`db::table` からのクエリでは、それらのカラムを選択する必要があります。リクエストは `cursor` クエリパラメータでカーソルを渡します。

<a name="customizing-pagination-urls"></a>
<!-- ### Customizing pagination URLs -->
### Customizing pagination URLs

<!-- Page URLs use the current request's URL and add the page, as in `https://example.com/users?page=2`. They leave out the request's other query parameters, so a link to page 2 of a search drops the search. To keep the whole query string, such as a search and a sort order, call `with_query_string`: -->
ページ URL は現在のリクエストの URL を使用し、`https://example.com/users?page=2` のようにページを追加します。リクエストのほかのクエリパラメータは含まれないため、検索結果のページ 2 へのリンクでは検索条件が失われます。検索条件や並び順など、クエリ文字列全体を保持するには、`with_query_string` を呼び出します:

```rust
let users = User::query().order_by(User::name).paginate(15).await?.with_query_string();
```

<!-- To keep only the parameters you read, pass them to `appends`. It takes key-value pairs, such as `[("view", "grid")]`, or a struct, such as the filters you read from the request, and leaves out `None` values. Mark the filters [`lenient`](validation.md#lenient-input). Then a bad value from an old bookmark, such as `?sort=bogus`, drops that one filter instead of redirecting away from the list: -->
読み取ったパラメータだけを保持するには、それらを `appends` に渡します。`[("view", "grid")]` のようなキーと値のペア、またはリクエストから読み取ったフィルターのような構造体を受け取り、`None` の値を除外します。フィルターに [`lenient`](validation.md#lenient-input) を指定してください。これにより、古いブックマークに含まれる `?sort=bogus` のような不正な値があっても、一覧から別の場所にリダイレクトされることなく、そのフィルターだけが除外されます:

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
`https://example.com/admin/users?page=2` などの別のパスからページ URL を生成するには、`with_path` を呼び出します:

```rust
let users = User::query().order_by(User::name).paginate(15).await?.with_path("/admin/users");
```

<a name="multiple-paginators-per-page"></a>
<!-- ### Multiple paginators per page -->
### Multiple paginators per page

<!-- To show two paginated lists on one page, give each its own query parameter with `page_name`, or `cursor_name` for cursor pagination. Keep the request's query string, so a link for one list doesn't reset the other: -->
1 つのページにページ分割された一覧を 2 つ表示するには、`page_name` を使って、それぞれに専用のクエリパラメータを指定します。カーソルページネーションの場合は `cursor_name` を使います。一方の一覧のリンクでもう一方がリセットされないように、リクエストのクエリ文字列を保持してください:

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
ページネーターはクエリ文字列からページを読み取ります。JSONボディなど、別の場所からページを取得する場合は、`page`に渡すか、カーソルを`cursor`に渡します。どちらも`Option`を受け取り、`None`は通常どおりリクエストを読み取ります。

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
生のSQLや外部APIなど、クエリビルダーではアクセスできない場所から項目を取得することもあります。自分で1ページ分を取得し、そのページの項目、総件数、ページサイズ、現在のページから`Paginator`を作成します。`pagination::current_page`は`paginate`と同じ方法でリクエストからページを読み取ります。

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
ページネーターは、ページ番号やURLとともに、項目を`data`の下にシリアライズします。ハンドラーから`Json`を使って返します。全`paginate(15)`ページのうち2ページ目は次のようになります。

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
ページ数が多い場合、`links`は現在のページの前後にそれぞれ3ページを表示し、省略したページには`...`を表示します。`on_each_side(1)`では、代わりにそれぞれ1ページを表示します。

<!-- A simple paginator leaves out `last_page`, `last_page_url`, `links`, and `total`. A cursor paginator has `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor`, and `prev_page_url`. -->
シンプルページネーターでは、`last_page`、`last_page_url`、`links`、`total`が省略されます。カーソルページネーターには、`data`、`path`、`per_page`、`next_cursor`、`next_page_url`、`prev_cursor`、`prev_page_url`があります。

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
フィードは、番号付きのページよりも、ユーザーのスクロールに合わせて伸びる1つの長いリストのほうが読みやすいことがよくあります。Inertiaの`<InfiniteScroll>`コンポーネントは、ユーザーがリストの末尾に近づくと次のページを読み込みます。ページを取得するコールバックを受け取る`inertia::scroll_with`を通して、ページネーターを渡します。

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
次のページを読み込むために、コンポーネントはサーバーに`posts` propだけを要求します。Inertiaは、レスポンスにそのpropが含まれる場合にのみ、そのpropのコールバックを実行するため、このリクエストでは投稿のクエリを実行し、著者のクエリはスキップします。

<!-- `inertia::scroll(posts)` takes a paginator you already fetched. Because the handler fetches every prop before Inertia sees which ones the request asked for, each scroll request then runs every query on the page. Use `scroll` only when the page has no other props. -->
`inertia::scroll(posts)` は、すでに取得済みのページネーターを受け取ります。Inertia がリクエストで要求されたプロパティを確認する前に、ハンドラーがすべてのプロパティを取得するため、各スクロールリクエストでページ上のすべてのクエリが実行されます。`scroll` は、ページにほかのプロパティがない場合にのみ使用してください。

<!-- On the page, wrap the items in `<InfiniteScroll>`, and set `data` to the prop's name: -->
ページ上で、項目を `<InfiniteScroll>` で囲み、`data` にプロパティ名を設定します。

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
手動読み込み、読み込み状態、テーブルについては、[Inertia's infinite scroll docs](https://inertiajs.com/docs/v3/data-props/infinite-scroll) を参照してください。

<a name="rendering-links-in-views"></a>
<!-- ### Rendering links in views -->
### Rendering links in views

<!-- In a [view](views.md), pass the paginator as data, such as `data! { users }`. Then loop over its `links` with your own markup, and mark each label `safe` so the entities in "Previous" and "Next" render: -->
[view](views.md) では、`data! { users }` のようにページネーターをデータとして渡します。その後、独自のマークアップでその `links` をループ処理し、「Previous」と「Next」のエンティティが表示されるように、各ラベルに `safe` を指定します。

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
すべてのページネーターには、次のメソッドがあります。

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
| メソッド | 説明 |
| --- | --- |
| `items()`, `into_items()` | 現在のページの項目。 |
| `per_page()` | 1ページあたりの項目数。 |
| `has_more_pages()` | 現在のページの後に別のページがあるかどうか。 |
| `previous_page_url()`, `next_page_url()` | 前のページと次のページのURL。先頭または末尾では `None`。 |
| `map(f)` | 各項目を `f` の戻り値で置き換えます。 |
| `with_query_string()`, `appends(query)`, `with_path(path)` | ページのURLを変更します。 |

<!-- Each kind of paginator adds a few of its own: -->
各種ページネーターには、それぞれ固有のメソッドもいくつかあります。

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
| メソッド | ページネーター | 説明 |
| --- | --- | --- |
| `current_page()` | `Paginator`, `SimplePaginator` | 1 から始まる現在のページ番号。 |
| `url(page)` | `Paginator`, `SimplePaginator` | ページの URL。 |
| `last_page()` | `Paginator` | 最後のページの番号。 |
| `total()` | `Paginator` | 全ページにわたる条件に一致する行の数。 |
| `on_each_side(count)` | `Paginator` | `links` で現在のページの両側に表示するページリンクの数。 |
| `previous_cursor()`, `next_cursor()` | `CursorPaginator` | 前のページと次のページのカーソル。先頭または末尾では `None`。 |
| `on_first_page()` | `CursorPaginator` | 現在のページが最初のページかどうか。 |
