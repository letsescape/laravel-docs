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
애플리케이션이 커지면 데이터베이스 테이블 전체를 응답 하나로 반환하는 방식은 금세 비효율적이 됩니다. Laravel의 페이지네이터는 추가 설정 없이 [query builder](queries.md) 및 [models](models.md)와 동작합니다. 핸들러에서 `r.Page`는 요청의 `page` 쿼리 파라미터에서 현재 페이지를 읽고, 쿼리의 `Paginate` 메서드는 해당 페이지의 행만 가져와 주변 페이지 링크를 만듭니다. 페이지네이터를 API 핸들러에서 JSON으로 반환하거나, [Inertia](inertia.md) 페이지에 전달하거나, [view](views.md)에서 링크를 렌더링할 수 있습니다.

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="paginating-query-results"></a>
<!-- ### Paginating query results -->
### Paginating query results

<!-- To paginate a query, call `Paginate` with the request and the page you want, and give the type of each row in brackets. `r.Page(15)` reads the page number from the request's `page` query parameter and puts 15 rows on each page. Always order the query, so each row lands on the same page from one request to the next. For example, this handler returns 15 subscribers per page as JSON: -->
쿼리를 페이지로 나누려면 요청과 원하는 페이지로 `Paginate`를 호출하고 대괄호에 각 행의 타입을 지정하세요. `r.Page(15)`는 요청의 `page` 쿼리 파라미터에서 페이지 번호를 읽고 페이지마다 행 15개를 배치합니다. 요청이 바뀌어도 각 행이 같은 페이지에 있도록 항상 쿼리에 정렬을 지정하세요. 예를 들어 다음 핸들러는 페이지당 구독자 15명을 JSON으로 반환합니다.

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
`Paginate`는 `*pagination.Paginator[Subscriber]`를 반환합니다. JSON으로 반환하거나 뷰에 전달하는 것 외에도, 핸들러에서 메서드를 호출하여 현재 페이지의 행, 전체 수, 탐색 URL을 읽을 수 있습니다. 전체 목록은 [Paginator methods](#paginator-methods)를 참고하세요.

```go
for _, subscriber := range subscribers.Items() {
	fmt.Println(subscriber.Email)
}

page := subscribers.CurrentPage()
total := subscribers.Total()
nextURL := subscribers.NextPageURL()
```

<!-- Because `Paginate` reports how many pages there are, it runs a second query that counts every matching row. If your page only shows "Previous" and "Next" links, use `SimplePaginate` instead. It skips the count query on large tables and returns a `SimplePaginator`: -->
`Paginate`는 페이지 수를 알려 주기 위해 조건에 맞는 모든 행을 세는 두 번째 쿼리를 실행합니다. 페이지에 "이전"과 "다음" 링크만 표시한다면 `SimplePaginate`를 사용하세요. 큰 테이블에서 개수를 세는 쿼리를 생략하고 `SimplePaginator`를 반환합니다.

```go
subscribers, err := db.Table("subscribers").OrderBy("id").SimplePaginate[Subscriber](r, r.Page(15))
```

<a name="paginating-models"></a>
<!-- ### Paginating models -->
### Paginating models

<!-- You may also paginate a model query. Each row of a model query is already a model, so `Paginate` needs no brackets. For example, this handler lists published posts, newest first, using the `Post` model from the [models guide](models.md): -->
모델 쿼리도 페이지로 나눌 수 있습니다. 모델 쿼리의 각 행은 이미 모델이므로 `Paginate`에 대괄호가 필요하지 않습니다. 예를 들어 다음 핸들러는 [models guide](models.md)의 `Post` 모델로 게시된 글을 최신순으로 나열합니다.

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
페이지로 나눈 모델 쿼리는 `Get`과 마찬가지로 [`With`](model-relationships.md#eager-loading)에 전달한 연관관계를 즉시 로딩합니다. 페이지네이터를 반환하기 전에 각 모델을 더 작은 응답 구조체 등으로 변환하려면 `Map`을 호출하세요. 각 항목을 함수의 반환값으로 대체하고 페이지 번호와 링크는 유지한 새 페이지네이터를 반환합니다.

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
`Paginate`와 `SimplePaginate`는 SQL `offset` 절로 행을 건너뜁니다. 뒤쪽 페이지에서는 데이터베이스가 건너뛸 모든 행을 읽고 버려야 합니다. 또한 사용자가 결과를 탐색하는 동안 새 레코드가 삽입되면 행이 뒤로 밀려 인접한 페이지에 두 번 나타날 수 있습니다.

<!-- `CursorPaginate` avoids both problems by encoding the ordered column values of the page's last row into an opaque `cursor` query parameter, so the next request resumes directly after that row. In a handler, `r.Page` reads that cursor from the request. `CursorPaginate` returns a `CursorPaginator`: -->
`CursorPaginate`는 페이지 마지막 행의 정렬 컬럼 값을 내부 형식을 숨긴 `cursor` 쿼리 파라미터로 인코딩하여 두 문제를 모두 피합니다. 다음 요청은 해당 행 바로 뒤부터 이어집니다. 핸들러의 `r.Page`는 요청에서 해당 커서를 읽습니다. `CursorPaginate`는 `CursorPaginator`를 반환합니다.

```go
posts, err := model.Query[models.Post]().
	Latest("created_at").
	Latest("id").
	CursorPaginate(r, r.Page(15))
```

<!-- For example, on page 500, `Paginate` asks the database to read and discard 7,485 rows: -->
예를 들어 500페이지에서 `Paginate`는 데이터베이스에 행 7,485개를 읽고 버리도록 요청합니다.

```sql
select * from posts order by created_at desc, id desc limit 15 offset 7485
```

<!-- By contrast, `CursorPaginate` asks for the rows after the previous page's cursor, which an index on the ordered columns finds directly. It reads one extra row to learn whether another page exists: -->
반면 `CursorPaginate`는 이전 페이지의 커서 다음 행을 요청합니다. 정렬 컬럼의 인덱스가 해당 행을 바로 찾습니다. 다음 페이지가 있는지 확인하기 위해 행 하나를 추가로 읽습니다.

```sql
select * from posts
where (created_at < ? or (created_at = ? and (id < ?)))
order by created_at desc, id desc
limit 16
```

<!-- We recommend cursor pagination for feeds, infinite scroll, and large tables. Because a cursor paginator only links to the previous and next pages, use `Paginate` when your page shows numbered page links. -->
피드, 무한 스크롤, 큰 테이블에는 커서 페이지네이션을 권장합니다. 커서 페이지네이터는 이전 및 다음 페이지로만 연결하므로, 번호가 있는 페이지 링크를 표시할 때는 `Paginate`를 사용하세요.

<!-- Order by a combination of columns that uniquely identifies every row, such as a timestamp followed by the ID. A query without an order pages by `id`. Ordered columns can't hold `NULL`. -->
타임스탬프 다음에 ID를 두는 방식처럼, 모든 행을 고유하게 식별하는 컬럼 조합으로 정렬하세요. 정렬이 없는 쿼리는 `id`를 기준으로 페이지를 나눕니다. 정렬 컬럼에는 `NULL`을 저장할 수 없습니다.

<a name="paginator-methods"></a>
<!-- ### Paginator methods -->
### Paginator methods

<!-- Every paginator (`Paginator`, `SimplePaginator`, and `CursorPaginator`) provides these methods: -->
모든 페이지네이터(`Paginator`, `SimplePaginator`, `CursorPaginator`)는 다음 메서드를 제공합니다.

| 메서드 | 설명 |
| --- | --- |
| `Items()` | 현재 페이지의 항목 반환. |
| `PerPage()` | 페이지당 항목 수 반환. |
| `HasMorePages()` | 현재 페이지 뒤에 다른 페이지가 있는지 반환. |
| `PreviousPageURL()`, `NextPageURL()` | 이전 또는 다음 페이지 URL 반환. 각 끝에서는 `""` 반환. |
| `Map(fn)` | 현재 페이지의 각 항목을 `fn`의 반환값으로 대체한 새 페이지네이터 반환. |
| `WithQueryString()`, `Appends(values)`, `WithPath(path)` | 페이지네이션 URL을 사용자 정의한 새 페이지네이터 반환. |

<!-- Offset-based paginators (`Paginator` and `SimplePaginator`) also provide: -->
오프셋 기반 페이지네이터(`Paginator`, `SimplePaginator`)는 다음 메서드도 제공합니다.

| 메서드 | 설명 |
| --- | --- |
| `CurrentPage()` | 1부터 시작하는 현재 페이지 번호 반환. |
| `URL(page)` | 지정한 페이지 번호의 URL 반환. |

<!-- `Paginator` (returned by `Paginate`) adds methods based on the total row count: -->
`Paginate`가 반환하는 `Paginator`는 전체 행 수에 기반한 메서드를 추가로 제공합니다.

| 메서드 | 설명 |
| --- | --- |
| `Total()` | 모든 페이지에서 조건에 맞는 전체 행 수 반환. |
| `LastPage()` | 마지막 페이지의 번호 반환. |
| `Links()` | JSON `links` 배열에 담기는 형태로 렌더링할 페이지 링크 반환. |
| `OnEachSide(count)` | `Links`에서 현재 페이지 양쪽에 페이지 링크 `count`개를 배치한 새 페이지네이터 반환. |

<!-- `CursorPaginator` (returned by `CursorPaginate`) adds cursor helpers: -->
`CursorPaginate`가 반환하는 `CursorPaginator`는 커서 헬퍼를 추가로 제공합니다.

| 메서드 | 설명 |
| --- | --- |
| `PreviousCursor()`, `NextCursor()` | 이전 또는 다음 페이지의 커서 반환. 각 끝에서는 커서의 제로 값 반환. |
| `OnFirstPage()` | 현재 페이지가 첫 페이지인지 반환. |

<a name="customizing-pagination-urls"></a>
<!-- ### Customizing pagination URLs -->
### Customizing pagination URLs

<!-- By default, pagination URLs start from the current request's URL and add only the `page` parameter, such as `https://example.com/users?page=2`. The request's other query parameters are left out, so navigating to page 2 drops an active search or sort order. Call `WithQueryString` to keep the entire query string: -->
페이지네이션 URL은 기본적으로 현재 요청의 URL을 기준으로 `page` 파라미터만 추가합니다. 예를 들면 `https://example.com/users?page=2`입니다. 요청의 다른 쿼리 파라미터는 제외되므로 2페이지로 이동하면 사용 중인 검색이나 정렬 순서가 사라집니다. 전체 쿼리 문자열을 유지하려면 `WithQueryString`을 호출하세요.

```go
users, err := model.Query[models.User]().OrderBy("name").Paginate(r, r.Page(15))
if err != nil {
	return web.Fail(err)
}

return web.JSON(users.WithQueryString())
```

<!-- `WithQueryString` keeps every parameter in the request, including ones your handler never reads. If you'd rather keep only the parameters your handler uses, pass them to `Appends` as `url.Values`, from the standard `net/url` package. `Appends` leaves out empty values, so when the request has no search, the page URLs have no `search=` parameter either. For example, this handler searches users by name and keeps the search in every page link: -->
`WithQueryString`은 핸들러가 읽지 않는 파라미터까지 포함해 요청의 모든 파라미터를 유지합니다. 핸들러에서 사용하는 파라미터만 유지하려면 표준 `net/url` 패키지의 `url.Values`로 `Appends`에 전달하세요. `Appends`는 빈 값을 제외하므로 요청에 검색어가 없다면 페이지 URL에도 `search=` 파라미터가 없습니다. 예를 들어 다음 핸들러는 이름으로 사용자를 검색하고 모든 페이지 링크에 검색 조건을 유지합니다.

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
`https://example.com/admin/users?page=2`처럼 다른 경로를 기준으로 페이지 URL을 만들려면 `WithPath`를 호출하세요.

```go
return web.JSON(users.WithPath("/admin/users"))
```

<!-- `WithQueryString`, `Appends`, and `WithPath` each return a new paginator and leave the paginator you called them on unchanged, so return or pass on the paginator they give back. -->
`WithQueryString`, `Appends`, `WithPath`는 각각 새 페이지네이터를 반환하며 호출 대상은 변경하지 않습니다. 따라서 이 메서드가 반환한 페이지네이터를 반환하거나 다음 처리에 전달하세요.

<a name="multiple-paginators-per-page"></a>
<!-- ### Multiple paginators per page -->
### Multiple paginators per page

<!-- When rendering multiple paginated lists on the same page, such as a dashboard with users beside posts, give each list its own query parameter with `r.PageNamed`. It reads the page number, or the cursor for `CursorPaginate`, from the parameter you name, and writes the page to that parameter in page URLs. Call `WithQueryString` on both paginators so paginating one list preserves the other's position: -->
사용자와 게시글을 나란히 표시하는 대시보드처럼 한 페이지에서 여러 목록을 페이지로 나누어 렌더링한다면, `r.PageNamed`로 목록마다 별도의 쿼리 파라미터를 지정하세요. 지정한 파라미터에서 페이지 번호나 `CursorPaginate`의 커서를 읽고, 페이지 URL의 해당 파라미터에 페이지를 기록합니다. 한 목록의 페이지를 바꿔도 다른 목록의 위치를 유지하려면 두 페이지네이터 모두에서 `WithQueryString`을 호출하세요.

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
기본적으로 `r.Page`는 요청의 쿼리 문자열에서 페이지 번호나 커서를 읽습니다. JSON 요청 본문처럼 다른 곳에서 페이지를 가져온다면 `r.Page`가 반환한 `pagination.Page`의 `Number` 필드를 설정하세요. 커서라면 `pagination.ParseCursor`로 텍스트를 파싱하고 대신 `Cursor` 필드를 설정하세요.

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
[console command](console.md)나 테스트에는 읽을 요청이 없으므로 직접 `pagination.Page`를 만들고 명령어의 컨텍스트를 전달하세요. `URL`이 없으면 페이지 URL은 `/`에서 시작합니다.

```go
posts, err := model.Query[models.Post]().
	OrderBy("id").
	Paginate(ctx, pagination.Page{Number: 2, Size: 15})
```

<a name="manually-creating-a-paginator"></a>
<!-- ### Manually creating a paginator -->
### Manually creating a paginator

<!-- Sometimes items come from a source outside the query builder, such as raw SQL or an external API. Fetch one page of items yourself, then pass the page's items, the total count, and the page to `pagination.New`. `page.Offset()` returns the number of rows that come before the page, for your query's `offset`: -->
원시 SQL이나 외부 API처럼 쿼리 빌더 외부에서 항목을 가져오는 경우도 있습니다. 한 페이지의 항목을 직접 가져온 뒤 페이지 항목, 전체 수, 페이지를 `pagination.New`에 전달하세요. `page.Offset()`은 쿼리의 `offset`에 사용할 수 있도록 해당 페이지 앞의 행 수를 반환합니다.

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
페이지네이터는 `json.Marshaler`를 구현하며, 페이지네이션 메타데이터와 URL 옆의 `data` 아래에 항목을 인코딩합니다. `web.JSON`으로 페이지네이터를 직접 반환하세요. `r.Page(15)`의 2페이지는 다음과 같이 인코딩됩니다.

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
페이지가 많으면 `links`는 첫 두 페이지, 현재 페이지 양쪽의 세 페이지, 마지막 두 페이지를 포함하며, 생략한 구간에 `{ "url": null, "label": "...", "active": false }` 항목을 삽입합니다. 현재 페이지 양쪽에 표시할 페이지 수를 조정하려면 페이지네이터의 `OnEachSide`를 호출하세요.

```go
return web.JSON(users.OnEachSide(1))
```

<!-- For example, on page 10 of 20 with `OnEachSide(1)`, the `links` array holds entries for `1`, `2`, `...`, `9`, `10`, `11`, `...`, `19`, and `20`: -->
예를 들어 전체 20페이지 중 10페이지에서 `OnEachSide(1)`을 사용하면 `links` 배열에는 `1`, `2`, `...`, `9`, `10`, `11`, `...`, `19`, `20` 항목이 들어갑니다.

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
`SimplePaginator`는 JSON 출력에서 `last_page`, `last_page_url`, `links`, `total`을 생략하고 `current_page_url`을 추가합니다. `CursorPaginator`는 `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor`, `prev_page_url`을 인코딩합니다.

<a name="rendering-links-in-views"></a>
<!-- ### Rendering links in views -->
### Rendering links in views

<!-- In a [view](views.md), Laravel includes a `pagination::links` view that renders a paginator's links for you. Pass the paginator as the view's data, then include `pagination::links` where the links belong. It renders numbered links styled with Tailwind CSS, with **Previous** and **Next** at either end, and renders nothing when every item fits on one page: -->
[view](views.md)에서 페이지네이터의 링크를 렌더링할 수 있도록 Laravel은 `pagination::links` 뷰를 제공합니다. 페이지네이터를 뷰 데이터로 전달한 뒤 링크를 표시할 위치에 `pagination::links`를 포함하세요. Tailwind CSS 스타일의 번호 링크와 양 끝의 **이전**, **다음**을 렌더링하며, 모든 항목이 한 페이지에 들어가면 아무것도 렌더링하지 않습니다.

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
[`SimplePaginate`](#paginating-query-results) 또는 [`CursorPaginate`](#cursor-pagination)의 페이지네이터는 페이지 수를 세지 않으므로 번호 링크를 렌더링할 수 없습니다. 대신 **이전**, **다음**만 렌더링하며 모든 종류의 페이지네이터에서 동작하는 `pagination::simple`을 포함하세요.

```html
{{template "pagination::simple" .}}
```

<!-- Tailwind CSS generates only the classes it finds in your own files, so `resources/css/app.css` in new applications names the classes that these links use. If your application's stylesheet doesn't have this line, add it, or the links render unstyled: -->
Tailwind CSS는 직접 작성한 파일에서 찾은 클래스만 생성합니다. 따라서 새 애플리케이션의 `resources/css/app.css`에는 이 링크가 사용하는 클래스가 지정되어 있습니다. 애플리케이션의 스타일시트에 다음 줄이 없다면 추가하세요. 없으면 링크에 스타일이 적용되지 않습니다.

```css
@source inline("flex items-center justify-between gap-1 rounded-md border border-gray-200 border-gray-300 border-gray-900 bg-gray-900 hover:bg-gray-50 px-3 py-1.5 text-sm text-white text-gray-400 text-gray-700");
```

<!-- If you'd rather write the markup yourself, loop over the paginator's `.Links`. Each link has a `URL`, a `Label`, a `Page` number, and an `Active` flag that marks the current page. The labels are plain text, such as `« Previous`, `2`, and `Next »`, and a gap's label is `...`: -->
직접 마크업을 작성하려면 페이지네이터의 `.Links`를 순회하세요. 각 링크에는 `URL`, `Label`, `Page` 번호와 현재 페이지를 표시하는 `Active` 플래그가 있습니다. 레이블은 `« Previous`, `2`, `Next »` 같은 일반 텍스트이며, 생략 구간의 레이블은 `...`입니다.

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
애플리케이션 전체에서 `pagination::links`와 `pagination::simple`이 렌더링하는 링크의 스타일을 바꾸려면 `vendor:publish`로 Laravel의 페이지네이션 뷰를 애플리케이션에 복사한 다음 `resources/views/vendor/pagination/link.html`을 수정하세요.

```shell
laravel vendor:publish pagination
```

<a name="rendering-links-with-inertia"></a>
<!-- ### Rendering links with Inertia -->
### Rendering links with Inertia

<!-- Pass the paginator as a prop, such as `inertia.Props{"users": users}`, and render its `links` with Inertia's `Link` component. The "Previous" and "Next" labels contain HTML entities, so render labels as HTML: -->
`inertia.Props{"users": users}`처럼 페이지네이터를 prop으로 전달하고, Inertia의 `Link` 컴포넌트로 `links`를 렌더링하세요. "Previous"와 "Next" 레이블에는 HTML 엔티티가 포함되므로 레이블을 HTML로 렌더링하세요.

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

<!-- A feed often reads better as one long list that grows as the user scrolls than as numbered pages. Inertia's `<InfiniteScroll>` component loads the next page when the user nears the end of the list. Pass `inertia.Scroll` a function that fetches the page: -->
피드는 번호가 있는 페이지보다 스크롤할수록 길어지는 하나의 목록으로 읽는 편이 더 편할 때가 많습니다. Inertia의 `<InfiniteScroll>` 컴포넌트는 사용자가 목록 끝에 가까워지면 다음 페이지를 불러옵니다. 페이지를 가져오는 함수를 `inertia.Scroll`에 전달하세요.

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
다음 페이지를 불러올 때 컴포넌트는 `posts` prop만 요청합니다. Inertia는 응답에 해당 prop이 포함될 때만 그 함수를 실행하므로, 스크롤 요청에서는 게시글 쿼리를 실행하고 작성자 쿼리는 건너뜁니다.

<!-- `inertia.Scroll(posts)` also takes a paginator you already fetched. Because the handler then runs every query before Inertia sees which props the request asked for, prefer passing a function whenever the page includes other props. -->
`inertia.Scroll(posts)`에는 이미 가져온 페이지네이터도 전달할 수 있습니다. 이 경우 Inertia가 요청된 prop을 확인하기 전에 핸들러가 모든 쿼리를 실행합니다. 따라서 페이지에 다른 prop도 있다면 함수를 전달하는 방식을 권장합니다.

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

<!-- For additional options such as reverse scrolling, scroll buffers, and table layouts, check out [Inertia's infinite scroll documentation](https://inertiajs.com/docs/v3/data-props/infinite-scroll). -->
역방향 스크롤, 스크롤 버퍼, 테이블 레이아웃 같은 추가 옵션은 [Inertia's infinite scroll documentation](https://inertiajs.com/docs/v3/data-props/infinite-scroll)을 확인하세요.
