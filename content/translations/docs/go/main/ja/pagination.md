<!-- # Database: pagination -->
# Database: pagination

<!--
- [Introduction](#introduction)
- [Basic usage](#basic-usage)
    - [Paginating query results](#paginating-query-results)
    - [Paginating models](#paginating-models)
    - [Cursor pagination](#cursor-pagination)
    - [Customizing pagination URLs](#customizing-pagination-urls)
    - [Multiple paginators per page](#multiple-paginators-per-page)
    - [Reading a page from elsewhere](#reading-a-page-from-elsewhere)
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
    - [Reading a page from elsewhere](#reading-a-page-from-elsewhere)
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

<!-- Your users table may start with a dozen rows, but a list of every user soon grows past what one response should hold. Laravel's paginator works with the [query builder](queries.md) and [models](models.md) with no configuration. For example, a handler reads the page the request asks for with `r.Page`, and the query's `Paginate` method reads only that page's rows and builds the links to the pages around it. -->
usersテーブルは最初は十数行かもしれませんが、全ユーザーの一覧はすぐに1つのレスポンスに収めるべき量を超えてしまいます。Laravelのページネーターは、設定なしで[query builder](queries.md)および[models](models.md)と連携します。たとえば、ハンドラーは`r.Page`でリクエストが要求するページを読み取り、クエリの`Paginate`メソッドはそのページの行だけを読み込んで、前後のページへのリンクを生成します。

<!-- You may return a paginator from an API handler as JSON, pass it to an [Inertia](inertia.md) page, or render its links in a [view](views.md). -->
APIハンドラーからページネーターをJSONとして返したり、[Inertia](inertia.md)ページに渡したり、そのリンクを[view](views.md)でレンダリングしたりできます。

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="paginating-query-results"></a>
<!-- ### Paginating query results -->
### Paginating query results

<!-- To paginate a query, call `Paginate` with the request and the page you want, and give the type of each row in brackets. `r.Page(15)` reads the page number from the request's `page` query parameter and puts 15 rows on each page. Always order the query, so each row lands on the same page from one request to the next. For example, this handler responds with 15 subscribers at a time as JSON: -->
クエリをページ分割するには、リクエストと必要なページを指定して`Paginate`を呼び出し、各行の型を角括弧内に指定します。`r.Page(15)`はリクエストの`page`クエリパラメーターからページ番号を読み取り、各ページに15行を配置します。リクエストが変わっても各行が同じページに配置されるように、必ずクエリで並び順を指定してください。たとえば、このハンドラーは購読者を15件ずつJSONとして返します。

```go
package subscribers

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/web"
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

<!-- `Paginate` returns a `*pagination.Paginator[Subscriber]`. When the request has no `page` parameter, or one that isn't a page number, such as `?page=abc`, the paginator reads page 1. -->
`Paginate`は`*pagination.Paginator[Subscriber]`を返します。リクエストに`page`パラメーターがない場合や、`?page=abc`のようにページ番号ではない値が指定されている場合、ページネーターはページ1を読み込みます。

<!-- Because `Paginate` reports how many pages there are, it runs a second query that counts every matching row. If your page only shows "Previous" and "Next" links, you don't need that count. Use `SimplePaginate` instead, which skips the count query on a large table and returns a `SimplePaginator`: -->
`Paginate`はページ数を返すため、条件に一致するすべての行を数える2つ目のクエリを実行します。ページに「前へ」と「次へ」のリンクだけを表示する場合、その件数は必要ありません。代わりに`SimplePaginate`を使用すると、大きなテーブルに対する件数取得クエリを省略し、`SimplePaginator`を返します。

```go
subscribers, err := db.Table("subscribers").OrderBy("id").SimplePaginate[Subscriber](r, r.Page(15))
```

<a name="paginating-models"></a>
<!-- ### Paginating models -->
### Paginating models

<!-- You may also paginate a model query. Each row of a model query is already a model, so `Paginate` needs no brackets. For example, this handler lists published posts, newest first, using the `Post` model from the [models guide](models.md): -->
モデルクエリもページ分割できます。モデルクエリの各行はすでにモデルなので、`Paginate`には角括弧が必要ありません。たとえば、このハンドラーは[models guide](models.md)の`Post`モデルを使用して、公開済みの投稿を新しい順に一覧表示します。

```go
package posts

import (
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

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

<!-- Sometimes you won't want to send every field of the model, such as a list page that only needs each post's title. `Map` builds a new paginator with each item replaced by what your function returns, and keeps the page numbers and links: -->
各投稿のタイトルだけが必要な一覧ページなど、モデルのすべてのフィールドを送信したくない場合もあります。`Map`は、各項目を関数の戻り値で置き換えた新しいページネーターを作成し、ページ番号とリンクを保持します。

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

<!-- `Paginate` and `SimplePaginate` skip rows with an SQL `offset`. On page 500, the database still reads and discards every row before that page. And when a new post arrives while someone pages through a feed, every row shifts down one place, so the next page repeats the last post of the page before. -->
`Paginate` と `SimplePaginate` は、SQL の `offset` を使って行をスキップします。500 ページ目でも、データベースはそのページより前のすべての行を読み取って破棄します。また、フィードのページを閲覧している間に新しい投稿が届くと、すべての行が 1 行ずつ後ろにずれるため、次のページには前のページの最後の投稿が再び表示されます。

<!-- `CursorPaginate` avoids both problems. Each page link carries a cursor that holds the ordered values of the page's last row, and the next page starts right after that row. `CursorPaginate` returns a `CursorPaginator`: -->
`CursorPaginate` は、この両方の問題を回避します。各ページへのリンクには、そのページの最後の行の並び替えに使われる値を保持するカーソルが含まれ、次のページはその行の直後から始まります。`CursorPaginate` は `CursorPaginator` を返します:

```go
posts, err := model.Query[models.Post]().
	Latest("created_at").
	Latest("id").
	CursorPaginate(r, r.Page(15))
```

<!-- For example, on page 500, `Paginate` asks the database to read and skip 7,485 rows: -->
たとえば、500 ページ目では、`Paginate` はデータベースに 7,485 行を読み取ってスキップするよう要求します:

```sql
select * from posts order by created_at desc, id desc limit 15 offset 7485
```

<!-- `CursorPaginate` asks for the rows after the last row of the previous page, which an index on the ordered columns finds directly. The query reads one extra row to learn whether a next page exists: -->
`CursorPaginate` は、前のページの最後の行より後の行を要求します。これらの行は、並び替えに使うカラムのインデックスによって直接見つけられます。このクエリは、次のページが存在するかどうかを調べるために、追加で 1 行を読み取ります:

```sql
select * from posts
where (created_at < ? or (created_at = ? and (id < ?)))
order by created_at desc, id desc
limit 16
```

<!-- We recommend cursor pagination for feeds, infinite scroll, and large tables. A cursor paginator links only to the previous and next pages, so use `Paginate` when your page shows numbered links. -->
フィード、無限スクロール、大きなテーブルには、カーソルページネーションをお勧めします。カーソルページネーターは前後のページにのみリンクするため、ページ番号付きのリンクを表示する場合は `Paginate` を使用してください。

<!-- Order by columns that together hold a different value for each row and can't hold `NULL`, such as a timestamp followed by the ID. A query without an order pages by `id`. The paginator reads the next page's cursor from the last row, so your row type needs a field for every ordered column. In a handler, `r.Page` reads the cursor from the request's `cursor` query parameter. -->
タイムスタンプ、次に ID というように、組み合わせると各行で異なる値になり、`NULL` を格納できないカラムで並び替えてください。並び順を指定しないクエリは、`id` に基づいてページ分割します。ページネーターは最後の行から次のページのカーソルを読み取るため、行の型には並び替えに使うすべてのカラムに対応するフィールドが必要です。ハンドラーでは、`r.Page` がリクエストの `cursor` クエリパラメーターからカーソルを読み取ります。

<a name="customizing-pagination-urls"></a>
<!-- ### Customizing pagination URLs -->
### Customizing pagination URLs

<!-- Page URLs start from the request's URL and add the page, as in `https://example.com/users?page=2`. They leave out the request's other query parameters, so a link to page 2 of a search results page drops the search. To keep the whole query string, such as a search term and a sort order, call `WithQueryString`: -->
ページの URL はリクエストの URL を基に、`https://example.com/users?page=2` のようにページを追加して作成されます。リクエストのほかのクエリパラメーターは含まれないため、検索結果の 2 ページ目へのリンクでは検索条件が失われます。検索語や並び順など、クエリ文字列全体を保持するには、`WithQueryString` を呼び出します:

```go
users, err := model.Query[models.User]().OrderBy("name").Paginate(r, r.Page(15))
if err != nil {
	return web.Fail(err)
}

return web.JSON(users.WithQueryString())
```

<!-- `WithQueryString` keeps every parameter in the request, including ones your handler never reads. If you'd rather keep only the parameters your handler uses, pass them to `Appends` as `url.Values`, from the standard `net/url` package. For example, this handler searches users by name and keeps the search in every page link: -->
`WithQueryString` は、ハンドラーが読み取らないものも含め、リクエスト内のすべてのパラメーターを保持します。ハンドラーが使用するパラメーターだけを保持したい場合は、標準の `net/url` パッケージの `url.Values` として `Appends` に渡してください。たとえば、このハンドラーは名前でユーザーを検索し、すべてのページへのリンクに検索条件を保持します:

```go
search := r.Query("search")
users, err := model.Query[models.User]().
	When(search != "", func(q *model.Builder[models.User]) *model.Builder[models.User] {
		return q.Where("name", "like", "%"+search+"%")
	}).
	OrderBy("name").
	Paginate(r, r.Page(15))
if err != nil {
	return web.Fail(err)
}

return web.JSON(users.Appends(url.Values{"search": {search}}))
```

<!-- `Appends` leaves out empty values, so when the request has no search, the page URLs have no `search=` parameter either. -->
`Appends` は空の値を除外するため、リクエストに検索条件がない場合、ページ URL にも `search=` パラメータは含まれません。

<!-- Sometimes the page links should point somewhere other than the current request, such as an admin page that loads its list from another route. To build page URLs from another path, such as `/admin/users?page=2`, call `WithPath`: -->
別のルートから一覧を読み込む管理ページなど、ページリンクが現在のリクエストとは別の場所を指す必要がある場合があります。`/admin/users?page=2` のように、別のパスからページ URL を構築するには、`WithPath` を呼び出します:

```go
return web.JSON(users.WithPath("/admin/users"))
```

<!-- `WithQueryString`, `Appends`, and `WithPath` each return a new paginator and leave the paginator you called them on unchanged. -->
`WithQueryString`、`Appends`、`WithPath` はそれぞれ新しいページネーターを返し、呼び出し元のページネーターは変更しません。

<a name="multiple-paginators-per-page"></a>
<!-- ### Multiple paginators per page -->
### Multiple paginators per page

<!-- A dashboard might show a paginated list of users beside a paginated list of posts. Both lists can't read the same `page` parameter, so give each list its own query parameter with `r.PageNamed`. `r.PageNamed` reads the page number, or a cursor for `CursorPaginate`, from the parameter you name, and writes the page to that parameter in page URLs. Call `WithQueryString` on both paginators, so a link that moves one list keeps the other list on its current page: -->
ダッシュボードでは、ページ分割されたユーザー一覧と投稿一覧を並べて表示することがあります。両方の一覧が同じ `page` パラメータを読み取ることはできないため、`r.PageNamed` を使って各一覧に専用のクエリパラメータを割り当てます。`r.PageNamed` は、指定した名前のパラメータからページ番号、または `CursorPaginate` の場合はカーソルを読み取り、ページ URL ではそのパラメータにページを書き込みます。一方の一覧を移動するリンクでも、もう一方の一覧が現在のページに留まるように、両方のページネーターで `WithQueryString` を呼び出します:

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

<a name="reading-a-page-from-elsewhere"></a>
<!-- ### Reading a page from elsewhere -->
### Reading a page from elsewhere

<!-- `r.Page` reads the page number from the query string. When the page number comes from somewhere else, such as a JSON request body, set the `Number` field of the `pagination.Page` that `r.Page` returns: -->
`r.Page` はクエリ文字列からページ番号を読み取ります。JSON リクエストボディなど、別の場所からページ番号を取得する場合は、`r.Page` が返す `pagination.Page` の `Number` フィールドを設定します:

```go
type UserSearch struct {
	Page int `json:"page"`
}

func Search(r *web.Request) *web.Response {
	var search UserSearch
	if err := r.Bind(&search); err != nil {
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

<!-- For a cursor in the request body, parse the text with `pagination.ParseCursor` and set `page.Cursor`. If the text doesn't parse, `ParseCursor` returns the zero cursor with its error, and the zero cursor reads the first page. -->
リクエストボディにカーソルが含まれる場合は、`pagination.ParseCursor` でテキストを解析し、`page.Cursor` を設定します。テキストを解析できない場合、`ParseCursor` はエラーとともにゼロ値のカーソルを返します。ゼロ値のカーソルは最初のページを読み取ります。

<!-- A [console command](console.md) or a test has no request to read, so build the `pagination.Page` yourself. Without a `URL`, page URLs start from `/`: -->
[console command](console.md) やテストには読み取るリクエストがないため、`pagination.Page` を自分で構築します。`URL` がない場合、ページ URL は `/` から始まります:

```go
posts, err := model.Query[models.Post]().OrderBy("id").Paginate(ctx, pagination.Page{Number: 2, Size: 15})
```

<a name="manually-creating-a-paginator"></a>
<!-- ### Manually creating a paginator -->
### Manually creating a paginator

<!-- Sometimes your rows come from somewhere the query builder can't reach, such as a raw SQL query. Read one page of rows yourself, then pass the page's rows, the total count, and the page to `pagination.New`. `page.Offset()` returns the number of rows that come before the page, for your query's `offset`: -->
生の SQL クエリなど、クエリビルダーではアクセスできない場所から行を取得する場合があります。1 ページ分の行を自分で読み取り、そのページの行、総件数、ページを `pagination.New` に渡します。`page.Offset()` は、クエリの `offset` に使う、そのページより前にある行の数を返します:

```go
package subscribers

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/pagination"
	"github.com/laravel/go-framework/web"
)

type Subscriber struct {
	ID    int64  `json:"id"`
	Email string `json:"email"`
}

func Index(r *web.Request) *web.Response {
	page := r.Page(15)

	var subscribers []Subscriber
	err := db.Select(r, &subscribers, "select id, email from subscribers order by id limit ? offset ?", page.Size, page.Offset())
	if err != nil {
		return web.Fail(err)
	}

	var total int
	if err := db.SelectOne(r, &total, "select count(*) from subscribers"); err != nil {
		return web.Fail(err)
	}

	return web.JSON(pagination.New(subscribers, total, page))
}
```

<!-- If you'd rather skip the count query, build a simple paginator with `pagination.NewSimple(subscribers, page)`. Read one row more than the page holds, so the simple paginator can tell whether another page follows. -->
件数を取得するクエリを省略したい場合は、`pagination.NewSimple(subscribers, page)` でシンプルなページネーターを作成します。次のページがあるかどうかをシンプルなページネーターが判断できるように、1ページに収まる行数より1行多く読み取ります。

<a name="displaying-pagination-results"></a>
<!-- ## Displaying pagination results -->
## Displaying pagination results

<a name="converting-results-to-json"></a>
<!-- ### Converting results to JSON -->
### Converting results to JSON

<!-- An API client needs the page's items and the links to other pages in one response. A paginator encodes its items under `data`, beside its page numbers and URLs, so you may return the paginator from a handler with `web.JSON`. For example, page 2 of `r.Page(15)` looks like this: -->
APIクライアントには、ページの項目と他のページへのリンクを1つのレスポンスで返す必要があります。ページネーターは、ページ番号やURLとともに、項目を `data` の下にエンコードするため、`web.JSON` を使ってハンドラーからページネーターを返せます。たとえば、`r.Page(15)` の 2 ページ目は次のようになります。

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

<!-- When there are many pages, `links` shows three pages on each side of the current page, and a `...` entry for each gap. To show fewer page links on a narrow layout, call `OnEachSide`: -->
ページ数が多い場合、`links` は現在のページの前後にそれぞれ3ページを表示し、省略された各区間に `...` エントリーを表示します。幅の狭いレイアウトで表示するページリンクを減らすには、`OnEachSide` を呼び出します。

```go
return web.JSON(users.OnEachSide(1))
```

<!-- A simple paginator leaves out `last_page`, `last_page_url`, `links`, and `total`, and adds `current_page_url`. A cursor paginator encodes `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor`, and `prev_page_url`. -->
シンプルなページネーターは `last_page`、`last_page_url`、`links`、`total` を省略し、`current_page_url` を追加します。カーソルページネーターは `data`、`path`、`per_page`、`next_cursor`、`next_page_url`、`prev_cursor`、`prev_page_url` をエンコードします。

<a name="rendering-links-with-inertia"></a>
<!-- ### Rendering links with Inertia -->
### Rendering links with Inertia

<!-- If your application uses [Inertia](inertia.md), pass the paginator as a prop, such as `inertia.Props{"users": users}`, and render its `links` with Inertia's `Link` component. Each link visits the next page without a full page reload. The "Previous" and "Next" labels contain HTML entities, so render each label as HTML: -->
アプリケーションで [Inertia](inertia.md) を使用している場合は、`inertia.Props{"users": users}` などのpropとしてページネーターを渡し、Inertiaの `Link` コンポーネントでその `links` をレンダリングします。各リンクは、ページ全体を再読み込みせずに次のページへ移動します。「Previous」と「Next」のラベルにはHTMLエンティティが含まれているため、各ラベルをHTMLとしてレンダリングします。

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

<!-- A feed often reads better as one long list that grows as the user scrolls than as numbered pages. Inertia's `<InfiniteScroll>` component loads the next page when the user nears the end of the list. To feed the component, pass `inertia.Scroll` a function that reads the page. In this example, the `posts` prop scrolls and the `authors` prop loads once: -->
フィードは、番号付きのページに分けるよりも、ユーザーのスクロールに応じて伸びる1つの長いリストにしたほうが読みやすいことがよくあります。Inertiaの `<InfiniteScroll>` コンポーネントは、ユーザーがリストの末尾に近づくと次のページを読み込みます。コンポーネントにデータを供給するには、ページを読み取る関数を `inertia.Scroll` に渡します。この例では、`posts` propはスクロールに応じて読み込まれ、`authors` propは一度だけ読み込まれます。

```go
package posts

import (
	"context"

	"github.com/laravel/go-framework/inertia"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/web"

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

<!-- To load the next page, the component asks the server for the `posts` prop alone. Inertia runs a function prop only when the response includes that prop, so the scroll request runs the posts query and skips the authors query. The client then appends the new posts to the list, or puts them first when the user scrolls up to an earlier page. -->
次のページを読み込むために、コンポーネントはサーバーに `posts` propだけを要求します。Inertiaは、レスポンスにそのpropが含まれる場合にのみ関数propを実行するため、スクロールリクエストでは投稿のクエリを実行し、著者のクエリをスキップします。その後、クライアントは新しい投稿をリストの末尾に追加します。ユーザーが上にスクロールして前のページに戻る場合は、先頭に追加します。

<!-- `inertia.Scroll` also takes a paginator you already read, such as `inertia.Scroll(posts)`. The handler then runs every query on the page before Inertia sees which props the request asked for, so each scroll request repeats every query. Pass a paginator only when the page has no other props. -->
`inertia.Scroll` は、`inertia.Scroll(posts)` のように、すでに読み取ったページネーターも受け取ります。この場合、Inertiaがリクエストで要求されたpropを確認する前に、ハンドラーがページ上のすべてのクエリを実行するため、スクロールリクエストのたびにすべてのクエリが繰り返されます。ページに他のpropがない場合にのみ、ページネーターを渡してください。

<!-- On the page, wrap the items in `<InfiniteScroll>`, and set `data` to the prop's name: -->
ページでは、項目を `<InfiniteScroll>` で囲み、`data` をプロパティの名前に設定します:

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

<!-- To learn more about "Load more" buttons, loading indicators, and table layouts, check out [Inertia's infinite scroll documentation](https://inertiajs.com/docs/v3/data-props/infinite-scroll). -->
「さらに読み込む」ボタン、読み込みインジケーター、テーブルレイアウトについて詳しくは、[Inertia's infinite scroll documentation](https://inertiajs.com/docs/v3/data-props/infinite-scroll) を参照してください。

<a name="rendering-links-in-views"></a>
<!-- ### Rendering links in views -->
### Rendering links in views

<!-- If your application renders HTML with [views](views.md), Laravel includes a `pagination::links` view that renders a paginator's links for you. Pass the paginator as the view's data, and include `pagination::links` where the links belong. The view renders numbered links styled with Tailwind CSS, with **Previous** and **Next** at either end, and renders nothing when every item fits on one page: -->
アプリケーションで [views](views.md) を使って HTML をレンダリングする場合、Laravel にはページネーターのリンクをレンダリングする `pagination::links` ビューが用意されています。ページネーターをビューのデータとして渡し、リンクを配置する場所に `pagination::links` を含めます。このビューは、Tailwind CSS でスタイルを設定した番号付きリンクをレンダリングし、両端に**前へ**と**次へ**を表示します。すべての項目が 1 ページに収まる場合は何もレンダリングしません:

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
[`SimplePaginate`](#paginating-query-results) または [`CursorPaginate`](#cursor-pagination) から得られるページネーターはページ数を数えないため、番号付きリンクをレンダリングできません。代わりに `pagination::simple` を含めてください。これは**前へ**と**次へ**のみをレンダリングし、どの種類のページネーターでも機能します:

```html
{{template "pagination::simple" .}}
```

<!-- Tailwind CSS generates only the classes it finds in your own files, so `resources/css/app.css` in new applications names the classes that these links use. If your application's stylesheet doesn't have this line, add it, or the links render unstyled: -->
Tailwind CSS はアプリケーション自身のファイル内で見つかったクラスのみを生成するため、新しいアプリケーションの `resources/css/app.css` には、これらのリンクで使用するクラスが指定されています。アプリケーションのスタイルシートにこの行がない場合は追加してください。追加しないと、リンクにスタイルが適用されません:

```css
@source inline("flex items-center justify-between gap-1 rounded-md border border-gray-200 border-gray-300 border-gray-900 bg-gray-900 hover:bg-gray-50 px-3 py-1.5 text-sm text-white text-gray-400 text-gray-700");
```

<!-- You may also write the pagination markup yourself. For example, to link to the pages around the current one, call the paginator's `PreviousPageURL` and `NextPageURL` methods, which return `""` on the first and last pages: -->
ページネーションのマークアップを自分で記述することもできます。たとえば、現在のページの前後のページにリンクするには、ページネーターの `PreviousPageURL` メソッドと `NextPageURL` メソッドを呼び出します。これらは最初のページと最後のページで `""` を返します:

```html
<nav>
    {{with .PreviousPageURL}}<a href="{{.}}" rel="prev">Previous</a>{{end}}
    <span>Page {{.CurrentPage}} of {{.LastPage}}</span>
    {{with .NextPageURL}}<a href="{{.}}" rel="next">Next</a>{{end}}
</nav>
```

<!-- For numbered links, loop over `.Links`. Each link has a `URL`, a `Label`, a `Page` number, and an `Active` flag that marks the current page. The labels are plain text, such as `« Previous`, `2`, and `Next »`, and a gap's label is `...`: -->
番号付きリンクの場合は、`.Links` をループ処理します。各リンクには、`URL`、`Label`、`Page` 番号、および現在のページを示す `Active` フラグがあります。ラベルは `« Previous`、`2`、`Next »` などのプレーンテキストで、省略部分のラベルは `...` です:

```html
<nav>
    {{range .Links}}
        {{if .URL}}<a href="{{.URL}}" class="{{if .Active}}active{{end}}">{{.Label}}</a>{{else}}<span>{{.Label}}</span>{{end}}
    {{end}}
</nav>
```

<!-- If you'd like to restyle the links that `pagination::links` and `pagination::simple` render across your application, copy Laravel's pagination views into your application with `vendor:publish`, then edit `resources/views/vendor/pagination/link.html`: -->
アプリケーション全体で `pagination::links` と `pagination::simple` がレンダリングするリンクのスタイルを変更するには、`vendor:publish` を使って Laravel のページネーションビューをアプリケーションにコピーし、`resources/views/vendor/pagination/link.html` を編集します:

```shell
go run . vendor:publish pagination
```

<a name="paginator-methods"></a>
<!-- ## Paginator methods -->
## Paginator methods

<!-- Besides encoding as JSON, a paginator has methods your handlers and views may call. Every kind of paginator has these methods: -->
ページネーターには、JSON へのエンコードに加えて、ハンドラーやビューから呼び出せるメソッドがあります。すべての種類のページネーターに、次のメソッドがあります。

<!--
| Method | Description |
| --- | --- |
| `Items()` | The items on the current page. |
| `PerPage()` | The number of items a page holds. |
| `HasMorePages()` | Whether another page follows the current page. |
| `PreviousPageURL()`, `NextPageURL()` | The URLs of the previous and next pages, or `""` at either end. |
| `Map(fn)` | A paginator with each item replaced by what `fn` returns. |
| `WithQueryString()`, `Appends(values)`, `WithPath(path)` | A paginator with other page URLs. |
-->
| メソッド | 説明 |
| --- | --- |
| `Items()` | 現在のページの項目。 |
| `PerPage()` | 1ページに含まれる項目数。 |
| `HasMorePages()` | 現在のページの次に別のページがあるかどうか。 |
| `PreviousPageURL()`, `NextPageURL()` | 前のページと次のページの URL。先頭または末尾では `""`。 |
| `Map(fn)` | 各項目を `fn` の戻り値で置き換えたページネーター。 |
| `WithQueryString()`, `Appends(values)`, `WithPath(path)` | 他のページのURLを持つページネーター。 |

<!-- Each kind of paginator also adds a few methods of its own: -->
各種類のページネーターには、それぞれ独自のメソッドもいくつか追加されています。

<!--
| Method | Paginators | Description |
| --- | --- | --- |
| `CurrentPage()` | `Paginator`, `SimplePaginator` | The current page number, starting at 1. |
| `URL(page)` | `Paginator`, `SimplePaginator` | The URL of a page. |
| `LastPage()` | `Paginator` | The number of the last page. |
| `Total()` | `Paginator` | The number of matching rows across all pages. |
| `Links()` | `Paginator` | The links to render, as `links` holds them. |
| `OnEachSide(count)` | `Paginator` | A paginator with `count` page links on each side of the current page in `Links`. |
| `PreviousCursor()`, `NextCursor()` | `CursorPaginator` | The cursors of the previous and next pages, or the zero cursor at either end. |
| `OnFirstPage()` | `CursorPaginator` | Whether the current page is the first page. |
-->
| メソッド | ページネーター | 説明 |
| --- | --- | --- |
| `CurrentPage()` | `Paginator`, `SimplePaginator` | 1 から始まる現在のページ番号。 |
| `URL(page)` | `Paginator`, `SimplePaginator` | ページのURL。 |
| `LastPage()` | `Paginator` | 最終ページの番号。 |
| `Total()` | `Paginator` | 全ページにわたる条件に一致する行の数。 |
| `Links()` | `Paginator` | `links` が保持している、レンダリングするリンク。 |
| `OnEachSide(count)` | `Paginator` | `Links` 内の現在のページの両側にそれぞれ `count` 個のページリンクを持つページネーター。 |
| `PreviousCursor()`, `NextCursor()` | `CursorPaginator` | 前のページと次のページのカーソル。いずれかの端ではゼロカーソル。 |
| `OnFirstPage()` | `CursorPaginator` | 現在のページが最初のページかどうか。 |
