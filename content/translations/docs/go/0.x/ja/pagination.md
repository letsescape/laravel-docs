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

<!-- Returning an entire database table in a single response quickly becomes impractical as your application grows. Laravel's paginator works with the [query builder](queries.md) and [models](models.md) with no extra setup. In a handler, `r.Page` reads the current page from the request's `page` query parameter, and the query's `Paginate` method fetches only the rows for that page and builds the links to the surrounding pages. You may return a paginator from an API handler as JSON, pass it to an [Inertia](inertia.md) page, or render its links in a [view](views.md). -->
アプリケーションが成長すると、データベーステーブル全体を1つのレスポンスで返す方法はすぐに非現実的になります。Laravelのページネーターは追加設定なしで[query builder](queries.md)と[models](models.md)に対応します。ハンドラーでは、`r.Page`がリクエストの`page`クエリパラメータから現在のページを読み取り、クエリの`Paginate`メソッドがそのページの行だけを取得して前後のページへのリンクを作成します。ページネーターはAPIハンドラーからJSONとして返すほか、[Inertia](inertia.md)ページに渡したり、[view](views.md)でリンクをレンダリングしたりできます。

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="paginating-query-results"></a>
<!-- ### Paginating query results -->
### Paginating query results

<!-- To paginate a query, call `Paginate` with the request and the page you want, and give the type of each row in brackets. `r.Page(15)` reads the page number from the request's `page` query parameter and puts 15 rows on each page. Always order the query, so each row lands on the same page from one request to the next. For example, this handler returns 15 subscribers per page as JSON: -->
クエリをページ分割するには、リクエストと必要なページを指定して`Paginate`を呼び出し、角括弧内に各行の型を指定してください。`r.Page(15)`はリクエストの`page`クエリパラメータからページ番号を読み取り、1ページに15行を配置します。リクエストが変わっても各行が同じページに入るよう、必ずクエリに並び順を指定してください。たとえば、次のハンドラーは1ページにつき15人の購読者をJSONで返します。

```go
package subscribers

import (
	"go.laravel.com/db"
	"go.laravel.com/web"
)

type Subscriber struct {
	ID    int64  `json:"id"`
	Email string `json:"email"`
}

func Index(r *web.Request) *web.Response {
	subscribers, err := db.Table("subscribers").OrderBy("email").Paginate[Subscriber](r, r.Page(15))
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(subscribers)
}
```

<!-- `Paginate` returns a `*pagination.Paginator[Subscriber]`. In addition to returning the paginator as JSON or passing it to a view, you may call its methods in your handler to read the current page's rows, the totals, and the navigation URLs (check out [Paginator methods](#paginator-methods) for the full list): -->
`Paginate`は`*pagination.Paginator[Subscriber]`を返します。JSONで返したりビューに渡したりするほか、ハンドラーでメソッドを呼び出して、現在のページの行、合計数、ナビゲーションURLを取得できます。全一覧は[Paginator methods](#paginator-methods)を参照してください。

```go
for _, subscriber := range subscribers.Items() {
	fmt.Println(subscriber.Email)
}

page := subscribers.CurrentPage()
total := subscribers.Total()
nextURL := subscribers.NextPageURL()
```

<!-- Because `Paginate` reports how many pages there are, it runs a second query that counts every matching row. If your page only shows "Previous" and "Next" links, use `SimplePaginate` instead. It skips the count query on large tables and returns a `SimplePaginator`: -->
`Paginate`はページ数を示すために、条件に一致するすべての行を数える2つ目のクエリを実行します。ページに「前へ」と「次へ」のリンクだけを表示する場合は、`SimplePaginate`を使用してください。大きなテーブルで件数を数えるクエリを省き、`SimplePaginator`を返します。

```go
subscribers, err := db.Table("subscribers").OrderBy("id").SimplePaginate[Subscriber](r, r.Page(15))
```

<a name="paginating-models"></a>
<!-- ### Paginating models -->
### Paginating models

<!-- You may also paginate a model query. Each row of a model query is already a model, so `Paginate` needs no brackets. For example, this handler lists published posts, newest first, using the `Post` model from the [models guide](models.md): -->
モデルクエリもページ分割できます。モデルクエリの各行はすでにモデルであるため、`Paginate`に角括弧は不要です。たとえば、次のハンドラーは[models guide](models.md)の`Post`モデルを使い、公開済みの投稿を新しい順に一覧表示します。

```go
package posts

import (
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	posts, err := model.Query[models.Post]().
		WhereNotNull("published_at").
		Latest("published_at").
		Paginate(r, r.Page(15))
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(posts)
}
```

<!-- Paginated model queries eager-load any relationships passed to [`With`](model-relationships.md#eager-loading), as `Get` does. If you want to transform each model before returning the paginator, such as into a smaller response struct, call `Map`. It returns a new paginator with each item replaced by what your function returns, and keeps the page numbers and links: -->
ページ分割したモデルクエリは、`Get`と同様に、[`With`](model-relationships.md#eager-loading)に渡されたリレーションシップをイーガーロードします。ページネーターを返す前に各モデルを小さなレスポンス構造体などへ変換するには、`Map`を呼び出してください。各項目を関数の戻り値に置き換え、ページ番号とリンクを保持した新しいページネーターを返します。

```go
type PostSummary struct {
	ID    int64  `json:"id"`
	Title string `json:"title"`
}

summaries := posts.Map(func(post models.Post) PostSummary {
	return PostSummary{ID: post.ID, Title: post.Title}
})
```

<a name="cursor-pagination"></a>
<!-- ### Cursor pagination -->
### Cursor pagination

<!-- `Paginate` and `SimplePaginate` skip rows with an SQL `offset` clause. On deep pages, the database still has to read and discard every skipped row, and if new records are inserted while a user is paging through results, rows shift down and may appear twice across adjacent pages. -->
`Paginate`と`SimplePaginate`は、SQLの`offset`句で行をスキップします。後方のページでは、データベースはスキップするすべての行を読み取って破棄する必要があります。また、ユーザーがページを移動している間に新しいレコードが挿入されると、行が後ろにずれ、隣接するページに2回表示されることがあります。

<!-- `CursorPaginate` avoids both problems by encoding the ordered column values of the page's last row into an opaque `cursor` query parameter, so the next request resumes directly after that row. In a handler, `r.Page` reads that cursor from the request. `CursorPaginate` returns a `CursorPaginator`: -->
`CursorPaginate`は、ページの最後の行にある並び替え対象カラムの値を、不透明な`cursor`クエリパラメータにエンコードして両方の問題を回避します。次のリクエストは、その行の直後から再開します。ハンドラーでは、`r.Page`がリクエストからカーソルを読み取ります。`CursorPaginate`は`CursorPaginator`を返します。

```go
posts, err := model.Query[models.Post]().
	Latest("created_at").
	Latest("id").
	CursorPaginate(r, r.Page(15))
```

<!-- For example, on page 500, `Paginate` asks the database to read and discard 7,485 rows: -->
たとえば、500ページ目では、`Paginate`はデータベースに7,485行を読み取って破棄するよう要求します。

```sql
select * from posts order by created_at desc, id desc limit 15 offset 7485
```

<!-- By contrast, `CursorPaginate` asks for the rows after the previous page's cursor, which an index on the ordered columns finds directly. It reads one extra row to learn whether another page exists: -->
一方、`CursorPaginate`は前のページのカーソルより後の行を要求し、並び替え対象カラムのインデックスがそれを直接見つけます。次のページが存在するか確認するために、追加で1行読み取ります。

```sql
select * from posts
where (created_at < ? or (created_at = ? and (id < ?)))
order by created_at desc, id desc
limit 16
```

<!-- We recommend cursor pagination for feeds, infinite scroll, and large tables. Because a cursor paginator only links to the previous and next pages, use `Paginate` when your page shows numbered page links. -->
フィード、無限スクロール、大きなテーブルには、カーソルページネーションを推奨します。カーソルページネーターは前後のページにしかリンクしないため、番号付きのページリンクを表示する場合は`Paginate`を使用してください。

<!-- Order by a combination of columns that uniquely identifies every row, such as a timestamp followed by the ID. A query without an order pages by `id`. Ordered columns can't hold `NULL`. -->
タイムスタンプの後にIDを指定するなど、すべての行を一意に識別できるカラムの組み合わせで並べてください。並び順のないクエリは`id`でページ分割します。並び替え対象のカラムには`NULL`を格納できません。

<a name="paginator-methods"></a>
<!-- ### Paginator methods -->
### Paginator methods

<!-- Every paginator (`Paginator`, `SimplePaginator`, and `CursorPaginator`) provides these methods: -->
すべてのページネーター（`Paginator`、`SimplePaginator`、`CursorPaginator`）は次のメソッドを提供します。

| メソッド | 説明 |
| --- | --- |
| `Items()` | 現在のページの項目を返す。 |
| `PerPage()` | 1ページあたりの項目数を返す。 |
| `HasMorePages()` | 現在のページの後に別のページがあるかを返す。 |
| `PreviousPageURL()`, `NextPageURL()` | 前後のページのURLを返す。各端では`""`を返す。 |
| `Map(fn)` | 現在のページの各項目を`fn`の戻り値で置き換えた新しいページネーターを返す。 |
| `WithQueryString()`, `Appends(values)`, `WithPath(path)` | ページネーションURLをカスタマイズした新しいページネーターを返す。 |

<!-- Offset-based paginators (`Paginator` and `SimplePaginator`) also provide: -->
オフセットベースのページネーター（`Paginator` と `SimplePaginator`）は次のメソッドも提供します。

| メソッド | 説明 |
| --- | --- |
| `CurrentPage()` | 1から始まる現在のページ番号を返す。 |
| `URL(page)` | 指定したページ番号のURLを返す。 |

<!-- `Paginator` (returned by `Paginate`) adds methods based on the total row count: -->
`Paginate`が返す`Paginator`は、総行数に基づくメソッドを追加します。

| メソッド | 説明 |
| --- | --- |
| `Total()` | 全ページにわたる条件に一致した行の総数を返す。 |
| `LastPage()` | 最後のページ番号を返す。 |
| `Links()` | JSONの`links`配列に格納される形式で、レンダリングするページリンクを返す。 |
| `OnEachSide(count)` | `Links`で現在のページの両側に`count`個のページリンクを配置した、新しいページネーターを返す。 |

<!-- `CursorPaginator` (returned by `CursorPaginate`) adds cursor helpers: -->
`CursorPaginate`が返す`CursorPaginator`は、カーソルヘルパーを追加します。

| メソッド | 説明 |
| --- | --- |
| `PreviousCursor()`, `NextCursor()` | 前後のページのカーソルを返す。各端ではカーソルのゼロ値を返す。 |
| `OnFirstPage()` | 現在のページが最初のページかを返す。 |

<a name="customizing-pagination-urls"></a>
<!-- ### Customizing pagination URLs -->
### Customizing pagination URLs

<!-- By default, pagination URLs start from the current request's URL and add only the `page` parameter, such as `https://example.com/users?page=2`. The request's other query parameters are left out, so navigating to page 2 drops an active search or sort order. Call `WithQueryString` to keep the entire query string: -->
デフォルトでは、ページネーションURLは現在のリクエストのURLを基に、`https://example.com/users?page=2`のように`page`パラメータだけを追加します。他のクエリパラメータは除外されるため、2ページ目へ移動すると、使用中の検索条件や並び順が失われます。クエリ文字列全体を保持するには、`WithQueryString`を呼び出してください。

```go
users, err := model.Query[models.User]().OrderBy("name").Paginate(r, r.Page(15))
if err != nil {
	return web.Fail(err)
}

return web.JSON(users.WithQueryString())
```

<!-- `WithQueryString` keeps every parameter in the request, including ones your handler never reads. If you'd rather keep only the parameters your handler uses, pass them to `Appends` as `url.Values`, from the standard `net/url` package. `Appends` leaves out empty values, so when the request has no search, the page URLs have no `search=` parameter either. For example, this handler searches users by name and keeps the search in every page link: -->
`WithQueryString`は、ハンドラーが読み取らないものも含め、リクエストのすべてのパラメータを保持します。ハンドラーが使うパラメータだけを保持するには、標準の`net/url`パッケージの`url.Values`として`Appends`に渡してください。`Appends`は空の値を除外するため、リクエストに検索語がなければ、ページURLにも`search=`パラメータは含まれません。たとえば、次のハンドラーは名前でユーザーを検索し、すべてのページリンクに検索条件を保持します。

```go
var filters struct {
	Search string `json:"search"`
}
if err := r.QueryInto(&filters); err != nil {
	return web.Fail(err)
}

users, err := model.Query[models.User]().
	When(filters.Search != "", func(q *model.Builder[models.User]) *model.Builder[models.User] {
		return q.Where("name", "like", "%"+filters.Search+"%")
	}).
	OrderBy("name").
	Paginate(r, r.Page(15))
if err != nil {
	return web.Fail(err)
}

return web.JSON(users.Appends(url.Values{"search": {filters.Search}}))
```

<!-- To build page URLs from another path, such as `https://example.com/admin/users?page=2`, call `WithPath`: -->
`https://example.com/admin/users?page=2`のように別のパスを基にページURLを作るには、`WithPath`を呼び出してください。

```go
return web.JSON(users.WithPath("/admin/users"))
```

<!-- `WithQueryString`, `Appends`, and `WithPath` each return a new paginator and leave the paginator you called them on unchanged, so return or pass on the paginator they give back. -->
`WithQueryString`、`Appends`、`WithPath`はそれぞれ新しいページネーターを返し、呼び出し元のページネーターは変更しません。そのため、返されたページネーターを返却するか、後の処理に渡してください。

<a name="multiple-paginators-per-page"></a>
<!-- ### Multiple paginators per page -->
### Multiple paginators per page

<!-- When rendering multiple paginated lists on the same page, such as a dashboard with users beside posts, give each list its own query parameter with `r.PageNamed`. It reads the page number, or the cursor for `CursorPaginate`, from the parameter you name, and writes the page to that parameter in page URLs. Call `WithQueryString` on both paginators so paginating one list preserves the other's position: -->
ユーザーと投稿を並べるダッシュボードなど、同じページに複数のページ分割された一覧を表示する場合は、`r.PageNamed`で各一覧に専用のクエリパラメータを指定してください。指定したパラメータからページ番号、または`CursorPaginate`のカーソルを読み取り、ページURLでもそのパラメータにページを書き込みます。一方の一覧を移動しても他方の位置を維持するには、両方のページネーターで`WithQueryString`を呼び出してください。

```go
users, err := model.Query[models.User]().OrderBy("name").Paginate(r, r.PageNamed("users", 15))
if err != nil {
	return web.Fail(err)
}

posts, err := model.Query[models.Post]().Latest("id").Paginate(r, r.PageNamed("posts", 15))
if err != nil {
	return web.Fail(err)
}

return inertia.Render("Dashboard", inertia.Props{
	"users": users.WithQueryString(),
	"posts": posts.WithQueryString(),
})
```

<a name="fetching-a-specific-page"></a>
<!-- ### Fetching a specific page -->
### Fetching a specific page

<!-- By default, `r.Page` reads the page number or cursor from the request's query string. When the page comes from somewhere else, such as a JSON request body, set the `Number` field of the `pagination.Page` that `r.Page` returns. For a cursor, parse the text with `pagination.ParseCursor` and set the `Cursor` field instead: -->
デフォルトでは、`r.Page`はリクエストのクエリ文字列からページ番号またはカーソルを読み取ります。JSONリクエスト本文など、別の場所からページを取得する場合は、`r.Page`が返す`pagination.Page`の`Number`フィールドを設定してください。カーソルの場合は、`pagination.ParseCursor`でテキストをパースし、代わりに`Cursor`フィールドを設定してください。

```go
type UserSearch struct {
	Page int `json:"page"`
}

func Search(r *web.Request) *web.Response {
	search, err := r.Bind[UserSearch]()
	if err != nil {
		return web.Fail(err)
	}

	page := r.Page(15)
	page.Number = search.Page

	users, err := model.Query[models.User]().OrderBy("id").Paginate(r, page)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(users)
}
```

<!-- A [console command](console.md) or a test has no request to read, so build the `pagination.Page` yourself and pass the command's context. Without a `URL`, page URLs start from `/`: -->
[console command](console.md)やテストには読み取るリクエストがないため、`pagination.Page`を自分で作成し、コマンドのコンテキストを渡してください。`URL`がない場合、ページURLは`/`から始まります。

```go
posts, err := model.Query[models.Post]().
	OrderBy("id").
	Paginate(ctx, pagination.Page{Number: 2, Size: 15})
```

<a name="manually-creating-a-paginator"></a>
<!-- ### Manually creating a paginator -->
### Manually creating a paginator

<!-- Sometimes items come from a source outside the query builder, such as raw SQL or an external API. Fetch one page of items yourself, then pass the page's items, the total count, and the page to `pagination.New`. `page.Offset()` returns the number of rows that come before the page, for your query's `offset`: -->
生のSQLや外部APIなど、クエリビルダー以外から項目を取得する場合もあります。1ページ分の項目を自分で取得し、その項目、総数、ページを`pagination.New`に渡してください。`page.Offset()`は、クエリの`offset`に使えるよう、そのページより前にある行数を返します。

```go
package subscribers

import (
	"go.laravel.com/db"
	"go.laravel.com/pagination"
	"go.laravel.com/web"
)

func Index(r *web.Request) *web.Response {
	page := r.Page(15)

	subscribers, err := db.Select[Subscriber](r,
		"select id, email from subscribers order by id limit ? offset ?", page.Size, page.Offset())
	if err != nil {
		return web.Fail(err)
	}

	total, err := db.SelectOne[int](r, "select count(*) from subscribers")
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(pagination.New(subscribers, total, page))
}
```

<a name="displaying-pagination-results"></a>
<!-- ## Displaying pagination results -->
## Displaying pagination results

<a name="converting-results-to-json"></a>
<!-- ### Converting results to JSON -->
### Converting results to JSON

<!-- Paginators implement `json.Marshaler`, encoding their items under `data` alongside pagination metadata and URLs. Return a paginator directly with `web.JSON`; page 2 of `r.Page(15)` encodes as follows: -->
ページネーターは`json.Marshaler`を実装し、ページネーションのメタデータやURLとともに、`data`の下に項目をエンコードします。`web.JSON`でページネーターを直接返してください。`r.Page(15)`の2ページ目は次のようにエンコードされます。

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
    "to": 16,
    "total": 45
}
```

<!-- When there are many pages, `links` includes the first two pages, three pages on each side of the current page, and the last two pages, inserting `{ "url": null, "label": "...", "active": false }` entries for any omitted gaps. Call `OnEachSide` on the paginator to adjust how many pages appear on each side of the current page: -->
ページ数が多い場合、`links`には最初の2ページ、現在のページの両側3ページ、最後の2ページが含まれ、省略した区間に`{ "url": null, "label": "...", "active": false }`が挿入されます。現在のページの両側に表示するページ数を調整するには、ページネーターの`OnEachSide`を呼び出してください。

```go
return web.JSON(users.OnEachSide(1))
```

<!-- For example, on page 10 of 20 with `OnEachSide(1)`, the `links` array holds entries for `1`, `2`, `...`, `9`, `10`, `11`, `...`, `19`, and `20`: -->
たとえば、全20ページの10ページ目で`OnEachSide(1)`を使うと、`links`配列には`1`、`2`、`...`、`9`、`10`、`11`、`...`、`19`、`20`が含まれます。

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

<!-- `SimplePaginator` omits `last_page`, `last_page_url`, `links`, and `total` from its JSON output, and adds `current_page_url`. `CursorPaginator` encodes `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor`, and `prev_page_url`. -->
`SimplePaginator`はJSON出力から`last_page`、`last_page_url`、`links`、`total`を省き、`current_page_url`を追加します。`CursorPaginator`は`data`、`path`、`per_page`、`next_cursor`、`next_page_url`、`prev_cursor`、`prev_page_url`をエンコードします。

<a name="rendering-links-in-views"></a>
<!-- ### Rendering links in views -->
### Rendering links in views

<!-- In a [view](views.md), Laravel includes a `pagination::links` view that renders a paginator's links for you. Pass the paginator as the view's data, then include `pagination::links` where the links belong. It renders numbered links styled with Tailwind CSS, with **Previous** and **Next** at either end, and renders nothing when every item fits on one page: -->
[view](views.md)でページネーターのリンクをレンダリングできるよう、Laravelには`pagination::links`ビューが含まれています。ページネーターをビューのデータとして渡し、リンクを配置する場所に`pagination::links`を含めてください。Tailwind CSSで装飾された番号付きリンクと両端の**前へ**、**次へ**をレンダリングし、すべての項目が1ページに収まる場合は何も表示しません。

```go
return web.View("posts.index", posts)
```

```html
<!-- resources/views/posts/index.html -->

{{range .Items}}
    <article>{{.Title}}</article>
{{end}}

{{template "pagination::links" .}}
```

<!-- A paginator from [`SimplePaginate`](#paginating-query-results) or [`CursorPaginate`](#cursor-pagination) doesn't count its pages, so it can't render numbered links. Include `pagination::simple` instead, which renders only **Previous** and **Next** and works with every kind of paginator: -->
[`SimplePaginate`](#paginating-query-results)または[`CursorPaginate`](#cursor-pagination)のページネーターはページ数を数えないため、番号付きリンクをレンダリングできません。代わりに、**前へ**と**次へ**だけを表示し、すべての種類のページネーターで使える`pagination::simple`を含めてください。

```html
{{template "pagination::simple" .}}
```

<!-- Tailwind CSS generates only the classes it finds in your own files, so `resources/css/app.css` in new applications names the classes that these links use. If your application's stylesheet doesn't have this line, add it, or the links render unstyled: -->
Tailwind CSSは自分のファイルで見つかったクラスだけを生成するため、新しいアプリケーションの`resources/css/app.css`には、これらのリンクが使うクラスが指定されています。スタイルシートに次の行がなければ追加してください。ない場合、リンクにはスタイルが適用されません。

```css
@source inline("flex items-center justify-between gap-1 rounded-md border border-gray-200 border-gray-300 border-gray-900 bg-gray-900 hover:bg-gray-50 px-3 py-1.5 text-sm text-white text-gray-400 text-gray-700");
```

<!-- If you'd rather write the markup yourself, loop over the paginator's `.Links`. Each link has a `URL`, a `Label`, a `Page` number, and an `Active` flag that marks the current page. The labels are plain text, such as `« Previous`, `2`, and `Next »`, and a gap's label is `...`: -->
マークアップを自分で書く場合は、ページネーターの`.Links`をループしてください。各リンクには`URL`、`Label`、`Page`番号と、現在のページを示す`Active`フラグがあります。ラベルは`« Previous`、`2`、`Next »`などのプレーンテキストで、省略区間のラベルは`...`です。

```html
<nav>
    {{range .Links}}
        {{if .URL}}
            <a href="{{.URL}}" {{if .Active}}aria-current="page"{{end}}>{{.Label}}</a>
        {{else}}
            <span>{{.Label}}</span>
        {{end}}
    {{end}}
</nav>
```

<!-- To restyle the links that `pagination::links` and `pagination::simple` render across your application, copy Laravel's pagination views into your application with `vendor:publish`, then edit `resources/views/vendor/pagination/link.html`: -->
アプリケーション全体で`pagination::links`と`pagination::simple`がレンダリングするリンクのスタイルを変えるには、`vendor:publish`でLaravelのページネーションビューをアプリケーションにコピーし、`resources/views/vendor/pagination/link.html`を編集してください。

```shell
laravel vendor:publish pagination
```

<a name="rendering-links-with-inertia"></a>
<!-- ### Rendering links with Inertia -->
### Rendering links with Inertia

<!-- Pass the paginator as a prop, such as `inertia.Props{"users": users}`, and render its `links` with Inertia's `Link` component. The "Previous" and "Next" labels contain HTML entities, so render labels as HTML: -->
`inertia.Props{"users": users}`のようにページネーターをpropとして渡し、Inertiaの`Link`コンポーネントで`links`をレンダリングしてください。「Previous」と「Next」のラベルにはHTMLエンティティが含まれるため、ラベルをHTMLとしてレンダリングしてください。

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

<!-- A feed often reads better as one long list that grows as the user scrolls than as numbered pages. Inertia's `<InfiniteScroll>` component loads the next page when the user nears the end of the list. Pass `inertia.Scroll` a function that fetches the page: -->
フィードは、番号付きのページよりも、スクロールするにつれて伸びる1つの長い一覧のほうが読みやすいことがよくあります。Inertiaの`<InfiniteScroll>`コンポーネントは、ユーザーが一覧の末尾に近づくと次のページを読み込みます。ページを取得する関数を`inertia.Scroll`に渡してください。

```go
package posts

import (
	"context"

	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

func Index(r *web.Request) *web.Response {
	return inertia.Render("Posts/Index", inertia.Props{
		"posts": inertia.Scroll(func(ctx context.Context) (any, error) {
			return model.Query[models.Post]().Latest("id").CursorPaginate(ctx, r.Page(15))
		}),
		"authors": inertia.Lazy(model.Query[models.User]().OrderBy("name").Get),
	})
}
```

<!-- To load the next page, the component requests only the `posts` prop. Because Inertia runs a prop's function only when the response includes that prop, scroll requests run the posts query while skipping the authors query. -->
次のページを読み込む際、コンポーネントは`posts` propだけを要求します。Inertiaはレスポンスにそのpropが含まれる場合にだけ関数を実行するため、スクロールのリクエストでは投稿のクエリを実行し、著者のクエリはスキップします。

<!-- `inertia.Scroll(posts)` also takes a paginator you already fetched. Because the handler then runs every query before Inertia sees which props the request asked for, prefer passing a function whenever the page includes other props. -->
`inertia.Scroll(posts)`には、取得済みのページネーターも渡せます。ただし、その場合はInertiaが要求されたpropを確認する前に、ハンドラーがすべてのクエリを実行します。ページに他のpropも含まれる場合は、関数を渡す方法を推奨します。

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

<!-- For additional options such as reverse scrolling, scroll buffers, and table layouts, check out [Inertia's infinite scroll documentation](https://inertiajs.com/docs/v3/data-props/infinite-scroll). -->
逆方向スクロール、スクロールバッファー、テーブルレイアウトなどの追加オプションは、[Inertia's infinite scroll documentation](https://inertiajs.com/docs/v3/data-props/infinite-scroll) を参照してください。
