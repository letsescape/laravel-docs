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
사용자 테이블은 열두 개 정도의 행으로 시작할 수 있지만, 전체 사용자 목록은 곧 하나의 응답에 담기에는 너무 커집니다. Laravel의 페이지네이터는 별도의 설정 없이 [query builder](queries.md) 및 [models](models.md)과 함께 작동합니다. 예를 들어, 핸들러는 `r.Page`로 요청에서 지정한 페이지를 읽고, 쿼리의 `Paginate` 메서드는 해당 페이지의 행만 읽어 주변 페이지로 이동하는 링크를 생성합니다.

<!-- You may return a paginator from an API handler as JSON, pass it to an [Inertia](inertia.md) page, or render its links in a [view](views.md). -->
API 핸들러에서 페이지네이터를 JSON으로 반환하거나, [Inertia](inertia.md) 페이지에 전달하거나, [view](views.md)에서 페이지네이터의 링크를 렌더링할 수 있습니다.

<a name="basic-usage"></a>
<!-- ## Basic usage -->
## Basic usage

<a name="paginating-query-results"></a>
<!-- ### Paginating query results -->
### Paginating query results

<!-- To paginate a query, call `Paginate` with the request and the page you want, and give the type of each row in brackets. `r.Page(15)` reads the page number from the request's `page` query parameter and puts 15 rows on each page. Always order the query, so each row lands on the same page from one request to the next. For example, this handler responds with 15 subscribers at a time as JSON: -->
쿼리에 페이지네이션을 적용하려면 요청과 원하는 페이지를 인수로 `Paginate`를 호출하고, 대괄호 안에 각 행의 타입을 지정하세요. `r.Page(15)`는 요청의 `page` 쿼리 매개변수에서 페이지 번호를 읽고 각 페이지에 15개의 행을 배치합니다. 요청이 바뀌어도 각 행이 같은 페이지에 배치되도록 항상 쿼리를 정렬하세요. 예를 들어, 이 핸들러는 한 번에 15명의 구독자를 JSON으로 응답합니다:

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
`Paginate`는 `*pagination.Paginator[Subscriber]`를 반환합니다. 요청에 `page` 매개변수가 없거나 `?page=abc`처럼 페이지 번호가 아닌 값이 있으면 페이지네이터는 1페이지를 읽습니다.

<!-- Because `Paginate` reports how many pages there are, it runs a second query that counts every matching row. If your page only shows "Previous" and "Next" links, you don't need that count. Use `SimplePaginate` instead, which skips the count query on a large table and returns a `SimplePaginator`: -->
`Paginate`는 전체 페이지 수를 알려 주므로, 일치하는 모든 행의 수를 세는 두 번째 쿼리를 실행합니다. 페이지에 "이전" 및 "다음" 링크만 표시한다면 이 개수는 필요하지 않습니다. 대신 `SimplePaginate`를 사용하면 큰 테이블에서 개수를 세는 쿼리를 건너뛰고 `SimplePaginator`를 반환합니다:

```go
subscribers, err := db.Table("subscribers").OrderBy("id").SimplePaginate[Subscriber](r, r.Page(15))
```

<a name="paginating-models"></a>
<!-- ### Paginating models -->
### Paginating models

<!-- You may also paginate a model query. Each row of a model query is already a model, so `Paginate` needs no brackets. For example, this handler lists published posts, newest first, using the `Post` model from the [models guide](models.md): -->
모델 쿼리에도 페이지네이션을 적용할 수 있습니다. 모델 쿼리의 각 행은 이미 모델이므로 `Paginate`에는 대괄호가 필요하지 않습니다. 예를 들어, 이 핸들러는 [models guide](models.md)의 `Post` 모델을 사용하여 게시된 게시물을 최신순으로 나열합니다:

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
각 게시물의 제목만 필요한 목록 페이지처럼 모델의 모든 필드를 보내고 싶지 않을 때도 있습니다. `Map`는 각 항목을 함수가 반환하는 값으로 대체한 새 페이지네이터를 생성하고, 페이지 번호와 링크는 유지합니다:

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
`Paginate`와 `SimplePaginate`는 SQL `offset`으로 행을 건너뜁니다. 500페이지에서도 데이터베이스는 여전히 해당 페이지 앞의 모든 행을 읽고 버립니다. 또한 누군가 피드의 페이지를 넘기는 동안 새 게시물이 들어오면 모든 행이 한 칸씩 아래로 밀리므로 다음 페이지에 이전 페이지의 마지막 게시물이 다시 나타납니다.

<!-- `CursorPaginate` avoids both problems. Each page link carries a cursor that holds the ordered values of the page's last row, and the next page starts right after that row. `CursorPaginate` returns a `CursorPaginator`: -->
`CursorPaginate`는 두 문제를 모두 피합니다. 각 페이지 링크에는 해당 페이지의 마지막 행에 있는 정렬 기준 값들을 담은 커서가 포함되며, 다음 페이지는 그 행 바로 다음부터 시작합니다. `CursorPaginate`는 `CursorPaginator`를 반환합니다:

```go
posts, err := model.Query[models.Post]().
	Latest("created_at").
	Latest("id").
	CursorPaginate(r, r.Page(15))
```

<!-- For example, on page 500, `Paginate` asks the database to read and skip 7,485 rows: -->
예를 들어 500페이지에서 `Paginate`는 데이터베이스에 7,485개의 행을 읽고 건너뛰도록 요청합니다:

```sql
select * from posts order by created_at desc, id desc limit 15 offset 7485
```

<!-- `CursorPaginate` asks for the rows after the last row of the previous page, which an index on the ordered columns finds directly. The query reads one extra row to learn whether a next page exists: -->
`CursorPaginate`는 이전 페이지의 마지막 행 다음에 오는 행들을 요청하며, 정렬 기준 열의 인덱스가 이 행들을 바로 찾습니다. 쿼리는 다음 페이지가 있는지 확인하기 위해 행을 하나 더 읽습니다:

```sql
select * from posts
where (created_at < ? or (created_at = ? and (id < ?)))
order by created_at desc, id desc
limit 16
```

<!-- We recommend cursor pagination for feeds, infinite scroll, and large tables. A cursor paginator links only to the previous and next pages, so use `Paginate` when your page shows numbered links. -->
피드, 무한 스크롤, 대규모 테이블에는 커서 페이지네이션을 권장합니다. 커서 페이지네이터는 이전 페이지와 다음 페이지로만 연결되므로 페이지에 번호가 매겨진 링크를 표시할 때는 `Paginate`를 사용하세요.

<!-- Order by columns that together hold a different value for each row and can't hold `NULL`, such as a timestamp followed by the ID. A query without an order pages by `id`. The paginator reads the next page's cursor from the last row, so your row type needs a field for every ordered column. In a handler, `r.Page` reads the cursor from the request's `cursor` query parameter. -->
타임스탬프 다음에 ID를 사용하는 식으로, 조합한 값이 행마다 다르고 `NULL`을 가질 수 없는 열들을 기준으로 정렬하세요. 정렬이 지정되지 않은 쿼리는 `id`를 기준으로 페이지를 나눕니다. 페이지네이터는 마지막 행에서 다음 페이지의 커서를 읽으므로 행 타입에는 모든 정렬 기준 열에 해당하는 필드가 필요합니다. 핸들러에서 `r.Page`는 요청의 `cursor` 쿼리 매개변수에서 커서를 읽습니다.

<a name="customizing-pagination-urls"></a>
<!-- ### Customizing pagination URLs -->
### Customizing pagination URLs

<!-- Page URLs start from the request's URL and add the page, as in `https://example.com/users?page=2`. They leave out the request's other query parameters, so a link to page 2 of a search results page drops the search. To keep the whole query string, such as a search term and a sort order, call `WithQueryString`: -->
페이지 URL은 요청 URL을 바탕으로 `https://example.com/users?page=2`처럼 페이지를 추가합니다. 요청의 다른 쿼리 매개변수는 제외하므로 검색 결과 페이지의 2페이지로 연결되는 링크에서는 검색 조건이 사라집니다. 검색어와 정렬 순서 등 전체 쿼리 문자열을 유지하려면 `WithQueryString`를 호출하세요:

```go
users, err := model.Query[models.User]().OrderBy("name").Paginate(r, r.Page(15))
if err != nil {
	return web.Fail(err)
}

return web.JSON(users.WithQueryString())
```

<!-- `WithQueryString` keeps every parameter in the request, including ones your handler never reads. If you'd rather keep only the parameters your handler uses, pass them to `Appends` as `url.Values`, from the standard `net/url` package. For example, this handler searches users by name and keeps the search in every page link: -->
`WithQueryString`는 핸들러에서 전혀 읽지 않는 매개변수까지 포함하여 요청의 모든 매개변수를 유지합니다. 핸들러에서 사용하는 매개변수만 유지하려면 표준 `net/url` 패키지의 `url.Values` 형식으로 `Appends`에 전달하세요. 예를 들어 이 핸들러는 이름으로 사용자를 검색하고 모든 페이지 링크에 검색 조건을 유지합니다:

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
`Appends`는 빈 값을 제외하므로 요청에 검색어가 없으면 페이지 URL에도 `search=` 매개변수가 포함되지 않습니다.

<!-- Sometimes the page links should point somewhere other than the current request, such as an admin page that loads its list from another route. To build page URLs from another path, such as `/admin/users?page=2`, call `WithPath`: -->
다른 라우트에서 목록을 불러오는 관리자 페이지처럼 페이지 링크가 현재 요청과 다른 위치를 가리켜야 할 때가 있습니다. `/admin/users?page=2`처럼 다른 경로를 기반으로 페이지 URL을 만들려면 `WithPath`을 호출하세요:

```go
return web.JSON(users.WithPath("/admin/users"))
```

<!-- `WithQueryString`, `Appends`, and `WithPath` each return a new paginator and leave the paginator you called them on unchanged. -->
`WithQueryString`, `Appends`, `WithPath`는 각각 새 페이지네이터를 반환하며, 호출 대상인 페이지네이터는 변경하지 않습니다.

<a name="multiple-paginators-per-page"></a>
<!-- ### Multiple paginators per page -->
### Multiple paginators per page

<!-- A dashboard might show a paginated list of users beside a paginated list of posts. Both lists can't read the same `page` parameter, so give each list its own query parameter with `r.PageNamed`. `r.PageNamed` reads the page number, or a cursor for `CursorPaginate`, from the parameter you name, and writes the page to that parameter in page URLs. Call `WithQueryString` on both paginators, so a link that moves one list keeps the other list on its current page: -->
대시보드에서는 페이지가 나뉜 사용자 목록 옆에 페이지가 나뉜 게시물 목록을 표시할 수 있습니다. 두 목록이 같은 `page` 매개변수를 읽을 수는 없으므로 `r.PageNamed`을 사용해 각 목록에 고유한 쿼리 매개변수를 지정하세요. `r.PageNamed`는 지정한 이름의 매개변수에서 페이지 번호 또는 `CursorPaginate`의 경우 커서를 읽고, 페이지 URL에서는 해당 매개변수에 페이지를 기록합니다. 한 목록을 이동하는 링크가 다른 목록의 현재 페이지를 유지하도록 두 페이지네이터 모두에서 `WithQueryString`을 호출하세요:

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
`r.Page`는 쿼리 문자열에서 페이지 번호를 읽습니다. 페이지 번호가 JSON 요청 본문처럼 다른 곳에서 오는 경우, `r.Page`이 반환하는 `pagination.Page`의 `Number` 필드를 설정하세요:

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
요청 본문에 있는 커서는 `pagination.ParseCursor`로 텍스트를 파싱한 뒤 `page.Cursor`을 설정하세요. 텍스트를 파싱할 수 없으면 `ParseCursor`는 오류와 함께 제로 값 커서를 반환하며, 제로 값 커서는 첫 페이지를 읽습니다.

<!-- A [console command](console.md) or a test has no request to read, so build the `pagination.Page` yourself. Without a `URL`, page URLs start from `/`: -->
[console command](console.md)이나 테스트에는 읽을 요청이 없으므로 `pagination.Page`을 직접 만드세요. `URL`이 없으면 페이지 URL은 `/`에서 시작합니다:

```go
posts, err := model.Query[models.Post]().OrderBy("id").Paginate(ctx, pagination.Page{Number: 2, Size: 15})
```

<a name="manually-creating-a-paginator"></a>
<!-- ### Manually creating a paginator -->
### Manually creating a paginator

<!-- Sometimes your rows come from somewhere the query builder can't reach, such as a raw SQL query. Read one page of rows yourself, then pass the page's rows, the total count, and the page to `pagination.New`. `page.Offset()` returns the number of rows that come before the page, for your query's `offset`: -->
원시 SQL 쿼리처럼 쿼리 빌더가 접근할 수 없는 곳에서 행을 가져와야 할 때가 있습니다. 한 페이지 분량의 행을 직접 읽은 다음, 해당 페이지의 행, 전체 개수, 페이지를 `pagination.New`에 전달하세요. `page.Offset()`은 쿼리의 `offset`에 사용할 수 있도록 해당 페이지 앞에 있는 행의 수를 반환합니다:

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
개수 조회 쿼리를 건너뛰고 싶다면 `pagination.NewSimple(subscribers, page)`으로 단순 페이지네이터를 만드세요. 단순 페이지네이터가 다음 페이지가 있는지 판단할 수 있도록 페이지에 담을 행보다 한 행 더 읽으세요.

<a name="displaying-pagination-results"></a>
<!-- ## Displaying pagination results -->
## Displaying pagination results

<a name="converting-results-to-json"></a>
<!-- ### Converting results to JSON -->
### Converting results to JSON

<!-- An API client needs the page's items and the links to other pages in one response. A paginator encodes its items under `data`, beside its page numbers and URLs, so you may return the paginator from a handler with `web.JSON`. For example, page 2 of `r.Page(15)` looks like this: -->
API 클라이언트는 하나의 응답으로 페이지의 항목과 다른 페이지로 연결되는 링크를 받아야 합니다. 페이지네이터는 페이지 번호 및 URL과 함께 `data` 아래에 항목을 인코딩하므로, 핸들러에서 `web.JSON`으로 페이지네이터를 반환할 수 있습니다. 예를 들어, `r.Page(15)`의 2 페이지는 다음과 같습니다:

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
페이지가 많으면 `links`는 현재 페이지의 양쪽에 각각 세 페이지를 표시하고, 생략된 구간마다 `...` 항목을 표시합니다. 좁은 레이아웃에서 페이지 링크를 더 적게 표시하려면 `OnEachSide`를 호출하세요:

```go
return web.JSON(users.OnEachSide(1))
```

<!-- A simple paginator leaves out `last_page`, `last_page_url`, `links`, and `total`, and adds `current_page_url`. A cursor paginator encodes `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor`, and `prev_page_url`. -->
단순 페이지네이터는 `last_page`, `last_page_url`, `links`, `total`을 제외하고 `current_page_url`를 추가합니다. 커서 페이지네이터는 `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor`, `prev_page_url`을 인코딩합니다.

<a name="rendering-links-with-inertia"></a>
<!-- ### Rendering links with Inertia -->
### Rendering links with Inertia

<!-- If your application uses [Inertia](inertia.md), pass the paginator as a prop, such as `inertia.Props{"users": users}`, and render its `links` with Inertia's `Link` component. Each link visits the next page without a full page reload. The "Previous" and "Next" labels contain HTML entities, so render each label as HTML: -->
애플리케이션에서 [Inertia](inertia.md)를 사용한다면 `inertia.Props{"users": users}`처럼 페이지네이터를 prop으로 전달하고, Inertia의 `Link` 컴포넌트로 페이지네이터의 `links`를 렌더링하세요. 각 링크는 페이지 전체를 새로 고치지 않고 다음 페이지로 이동합니다. "Previous"와 "Next" 레이블에는 HTML 엔티티가 포함되어 있으므로 각 레이블을 HTML로 렌더링하세요:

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
피드는 번호가 매겨진 페이지보다 사용자가 스크롤할수록 늘어나는 하나의 긴 목록일 때 읽기 편한 경우가 많습니다. Inertia의 `<InfiniteScroll>` 컴포넌트는 사용자가 목록 끝에 가까워지면 다음 페이지를 불러옵니다. 컴포넌트에 데이터를 제공하려면 페이지를 읽는 함수를 `inertia.Scroll`에 전달하세요. 이 예제에서 `posts` prop은 스크롤되고 `authors` prop은 한 번만 로드됩니다:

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
다음 페이지를 불러오기 위해 컴포넌트는 서버에 `posts` prop만 요청합니다. Inertia는 응답에 해당 prop이 포함될 때만 함수 prop을 실행하므로, 스크롤 요청은 게시물 쿼리를 실행하고 작성자 쿼리는 건너뜁니다. 그런 다음 클라이언트는 새 게시물을 목록 끝에 추가하거나, 사용자가 이전 페이지로 스크롤을 올리면 목록 맨 앞에 추가합니다.

<!-- `inertia.Scroll` also takes a paginator you already read, such as `inertia.Scroll(posts)`. The handler then runs every query on the page before Inertia sees which props the request asked for, so each scroll request repeats every query. Pass a paginator only when the page has no other props. -->
`inertia.Scroll`는 `inertia.Scroll(posts)`처럼 이미 읽어 온 페이지네이터도 받습니다. 이 경우 Inertia가 요청에서 어떤 prop을 요구했는지 확인하기 전에 핸들러가 페이지의 모든 쿼리를 실행하므로, 스크롤 요청마다 모든 쿼리가 반복됩니다. 페이지에 다른 prop이 없을 때만 페이지네이터를 전달하세요.

<!-- On the page, wrap the items in `<InfiniteScroll>`, and set `data` to the prop's name: -->
페이지에서 항목들을 `<InfiniteScroll>`로 감싸고, `data`을 prop의 이름으로 설정하세요:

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
"더 불러오기" 버튼, 로딩 표시기, 테이블 레이아웃에 대해 자세히 알아보려면 [Inertia's infinite scroll documentation](https://inertiajs.com/docs/v3/data-props/infinite-scroll)을 참고하세요.

<a name="rendering-links-in-views"></a>
<!-- ### Rendering links in views -->
### Rendering links in views

<!-- If your application renders HTML with [views](views.md), Laravel includes a `pagination::links` view that renders a paginator's links for you. Pass the paginator as the view's data, and include `pagination::links` where the links belong. The view renders numbered links styled with Tailwind CSS, with **Previous** and **Next** at either end, and renders nothing when every item fits on one page: -->
애플리케이션에서 [views](views.md)로 HTML을 렌더링하는 경우, Laravel에 포함된 `pagination::links` 뷰를 사용하면 페이지네이터의 링크를 렌더링할 수 있습니다. 페이지네이터를 뷰의 데이터로 전달하고, 링크가 들어갈 위치에 `pagination::links`을 포함하세요. 이 뷰는 Tailwind CSS로 스타일을 적용한 번호 링크를 양쪽 끝의 **이전** 및 **다음** 링크와 함께 렌더링하며, 모든 항목이 한 페이지에 들어가면 아무것도 렌더링하지 않습니다:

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
[`SimplePaginate`](#paginating-query-results) 또는 [`CursorPaginate`](#cursor-pagination)에서 생성한 페이지네이터는 페이지 수를 세지 않으므로 번호 링크를 렌더링할 수 없습니다. 대신 `pagination::simple`을 포함하세요. 이는 **이전**과 **다음**만 렌더링하며 모든 종류의 페이지네이터에서 작동합니다:

```html
{{template "pagination::simple" .}}
```

<!-- Tailwind CSS generates only the classes it finds in your own files, so `resources/css/app.css` in new applications names the classes that these links use. If your application's stylesheet doesn't have this line, add it, or the links render unstyled: -->
Tailwind CSS는 애플리케이션의 파일에서 찾은 클래스만 생성하므로, 새 애플리케이션의 `resources/css/app.css`에는 이 링크들이 사용하는 클래스가 명시되어 있습니다. 애플리케이션의 스타일시트에 이 줄이 없으면 추가하세요. 그렇지 않으면 링크에 스타일이 적용되지 않은 채 렌더링됩니다:

```css
@source inline("flex items-center justify-between gap-1 rounded-md border border-gray-200 border-gray-300 border-gray-900 bg-gray-900 hover:bg-gray-50 px-3 py-1.5 text-sm text-white text-gray-400 text-gray-700");
```

<!-- You may also write the pagination markup yourself. For example, to link to the pages around the current one, call the paginator's `PreviousPageURL` and `NextPageURL` methods, which return `""` on the first and last pages: -->
페이지네이션 마크업을 직접 작성할 수도 있습니다. 예를 들어, 현재 페이지의 앞뒤 페이지로 연결하려면 페이지네이터의 `PreviousPageURL` 및 `NextPageURL` 메서드를 호출하세요. 이 메서드들은 첫 페이지와 마지막 페이지에서 `""`을 반환합니다:

```html
<nav>
    {{with .PreviousPageURL}}<a href="{{.}}" rel="prev">Previous</a>{{end}}
    <span>Page {{.CurrentPage}} of {{.LastPage}}</span>
    {{with .NextPageURL}}<a href="{{.}}" rel="next">Next</a>{{end}}
</nav>
```

<!-- For numbered links, loop over `.Links`. Each link has a `URL`, a `Label`, a `Page` number, and an `Active` flag that marks the current page. The labels are plain text, such as `« Previous`, `2`, and `Next »`, and a gap's label is `...`: -->
번호 링크를 표시하려면 `.Links`을 순회하세요. 각 링크에는 `URL`, `Label`, `Page` 번호, 현재 페이지를 표시하는 `Active` 플래그가 있습니다. 레이블은 `« Previous`, `2`, `Next »`과 같은 일반 텍스트이며, 생략 구간의 레이블은 `...`입니다:

```html
<nav>
    {{range .Links}}
        {{if .URL}}<a href="{{.URL}}" class="{{if .Active}}active{{end}}">{{.Label}}</a>{{else}}<span>{{.Label}}</span>{{end}}
    {{end}}
</nav>
```

<!-- If you'd like to restyle the links that `pagination::links` and `pagination::simple` render across your application, copy Laravel's pagination views into your application with `vendor:publish`, then edit `resources/views/vendor/pagination/link.html`: -->
애플리케이션 전체에서 `pagination::links`과 `pagination::simple`이 렌더링하는 링크의 스타일을 변경하려면, `vendor:publish`으로 Laravel의 페이지네이션 뷰를 애플리케이션에 복사한 다음 `resources/views/vendor/pagination/link.html`을 수정하세요:

```shell
go run . vendor:publish pagination
```

<a name="paginator-methods"></a>
<!-- ## Paginator methods -->
## Paginator methods

<!-- Besides encoding as JSON, a paginator has methods your handlers and views may call. Every kind of paginator has these methods: -->
페이지네이터는 JSON으로 인코딩하는 기능 외에도 핸들러와 뷰에서 호출할 수 있는 메서드를 제공합니다. 모든 종류의 페이지네이터에는 다음 메서드가 있습니다:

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
| 메서드 | 설명 |
| --- | --- |
| `Items()` | 현재 페이지의 항목. |
| `PerPage()` | 한 페이지에 포함되는 항목 수. |
| `HasMorePages()` | 현재 페이지 다음에 다른 페이지가 있는지 여부. |
| `PreviousPageURL()`, `NextPageURL()` | 이전 페이지와 다음 페이지의 URL이며, 양쪽 끝에서는 `""`입니다. |
| `Map(fn)` | 각 항목이 `fn`의 반환값으로 대체된 페이지네이터입니다. |
| `WithQueryString()`, `Appends(values)`, `WithPath(path)` | 다른 페이지 URL이 있는 페이지네이터입니다. |

<!-- Each kind of paginator also adds a few methods of its own: -->
각 종류의 페이지네이터는 자체 메서드도 몇 가지 추가합니다:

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
| 메서드 | 페이지네이터 | 설명 |
| --- | --- | --- |
| `CurrentPage()` | `Paginator`, `SimplePaginator` | 1부터 시작하는 현재 페이지 번호. |
| `URL(page)` | `Paginator`, `SimplePaginator` | 페이지의 URL. |
| `LastPage()` | `Paginator` | 마지막 페이지의 번호. |
| `Total()` | `Paginator` | 모든 페이지에서 조건에 일치하는 행의 수. |
| `Links()` | `Paginator` | `links`에 담긴 렌더링할 링크. |
| `OnEachSide(count)` | `Paginator` | `Links`에서 현재 페이지의 양쪽에 각각 `count`개의 페이지 링크가 있는 페이지네이터입니다. |
| `PreviousCursor()`, `NextCursor()` | `CursorPaginator` | 이전 페이지와 다음 페이지의 커서이며, 양쪽 끝에서는 제로 커서입니다. |
| `OnFirstPage()` | `CursorPaginator` | 현재 페이지가 첫 번째 페이지인지 여부. |
