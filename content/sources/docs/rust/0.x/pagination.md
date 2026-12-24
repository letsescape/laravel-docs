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
## Introduction

Returning an entire database table in a single response quickly becomes impractical as your application grows. Laravel's paginator integrates directly with the [query builder](queries.md) and [models](models.md) with no extra setup. It reads the current page from the request's `page` query parameter, fetches only the rows for that page, and builds the links to the surrounding pages. You may return a paginator directly from an API handler, pass it to an Inertia page, or render its links inside a view.

<a name="basic-usage"></a>
## Basic usage

<a name="paginating-query-results"></a>
### Paginating query results

To paginate a query, call `paginate` with the number of items you want per page. Laravel calculates the limit and offset from the request's `page` query parameter. Always include an explicit `order_by` clause so rows stay on consistent pages across requests. For example, this handler returns 15 subscribers per page as JSON:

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

In addition to returning a `Paginator` as JSON or passing it to a view, you may inspect the paginator directly in Rust to access the current page's records, totals, and navigation URLs (check out [Paginator methods](#paginator-methods) for the full list):

```rust
let subscribers = db::table("subscribers").order_by("email").paginate::<Subscriber>(15).await?;

for subscriber in subscribers.items() {
    println!("{}", subscriber.email);
}

let page = subscribers.current_page();
let total = subscribers.total();
let next_url = subscribers.next_page_url();
```

Because `paginate` computes total page counts, it executes a second query to count all matching rows. If your UI only needs "Previous" and "Next" links, use `simple_paginate` instead. It skips the count query on large tables and returns a `SimplePaginator`:

```rust
let subscribers = db::table("subscribers")
    .order_by("id")
    .simple_paginate::<Subscriber>(15)
    .await?;
```

<a name="paginating-models"></a>
### Paginating models

You may also paginate model queries directly without specifying a row type, because the query is already typed to the model:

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

Paginated model queries eager-load any relationships passed to [`with`](model-relationships.md), like `get`. If you want to expose only selected fields, call `map` and return the resulting paginator as JSON. Using the same `Post` model and imports, the handler becomes:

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

Each item in `data` now contains only `id` and `title`. Pagination fields such as `current_page` and `total` stay alongside `data` at the top level, and the pagination links are preserved.

<a name="cursor-pagination"></a>
### Cursor pagination

Offset-based pagination (`paginate` and `simple_paginate`) skips rows with a SQL `OFFSET` clause. On deep pages, the database still has to scan and discard every skipped row, and if new records are inserted while a user is paging through results, rows shift downward and may appear twice across adjacent pages.

`cursor_paginate` avoids both issues by encoding the ordered column values of the last row into an opaque `cursor` query parameter so the next request resumes directly after that row. It returns a `CursorPaginator`:

```rust
let posts = Post::query()
    .order_by(Post::created_at.desc())
    .order_by(Post::id.desc())
    .cursor_paginate(15)
    .await?;
```

For example, on page 500, `paginate` forces the database to scan and discard 7,485 rows:

```sql
SELECT * FROM posts ORDER BY created_at DESC, id DESC LIMIT 15 OFFSET 7485
```

By contrast, `cursor_paginate` queries directly for rows after the previous page's cursor, taking advantage of an index on the ordered columns. It fetches one extra row to determine whether another page exists:

```sql
SELECT * FROM posts
WHERE (created_at, id) < (?, ?)
ORDER BY created_at DESC, id DESC
LIMIT 16
```

We recommend cursor pagination for feeds, infinite scroll, and large tables. Because cursor pagination only provides previous and next links, use `paginate` when your UI requires numbered page links.

Order by a combination of columns that uniquely identifies every row, such as a timestamp followed by the primary key. Model queries without an `order_by` default to ordering by their primary key. Ordered columns must be non-nullable, and `db::table` queries must select them so the paginator can construct the cursor from the final row.

<a name="paginator-methods"></a>
### Paginator methods

Every paginator (`Paginator`, `SimplePaginator`, and `CursorPaginator`) provides these methods:

| Method | Description |
| --- | --- |
| `items()`, `into_items()` | Returns a slice (`&[T]`) or owned `Vec<T>` of the items on the current page. |
| `per_page()` | Returns the number of items per page. |
| `has_more_pages()` | Returns whether another page follows the current page. |
| `previous_page_url()`, `next_page_url()` | Returns the URL for the previous or next page, or `None` at either end. |
| `map(f)` | Transforms each item on the current page using the closure `f`. |
| `with_query_string()`, `appends(query)`, `with_path(path)` | Customizes the generated pagination URLs. |

Offset-based paginators (`Paginator` and `SimplePaginator`) also provide:

| Method | Description |
| --- | --- |
| `current_page()` | Returns the current 1-based page number. |
| `url(page)` | Generates the URL for a given page number. |

`Paginator` (returned by `paginate`) adds methods based on the total row count:

| Method | Description |
| --- | --- |
| `total()` | Returns the total number of matching rows across all pages. |
| `last_page()` | Returns the page number of the final page. |
| `on_each_side(count)` | Sets how many page links appear on each side of the current page in `links`. |

`CursorPaginator` (returned by `cursor_paginate`) adds cursor helpers:

| Method | Description |
| --- | --- |
| `previous_cursor()`, `next_cursor()` | Returns the encoded cursor for the previous or next page, or `None` at either end. |
| `on_first_page()` | Returns whether the current page is the first page. |

<a name="customizing-pagination-urls"></a>
### Customizing pagination URLs

By default, pagination URLs inherit the current request path and append only the `page` parameter, such as `https://example.com/users?page=2`. Other query parameters are omitted, so navigating to page 2 drops active search or sort filters. Call `with_query_string` to preserve the entire query string:

```rust
let users = User::query().order_by(User::name).paginate(15).await?.with_query_string();
```

To preserve only specific parameters, pass them to `appends`. It accepts key-value pairs such as `[("view", "grid")]` or a serializable struct such as your query filters, omitting `None` fields. Using [`#[laravel::query]`](requests.md#query-string-input) ensures an invalid bookmark parameter such as `?sort=bogus` is ignored instead of failing the page:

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

To build page URLs from another path, such as `https://example.com/admin/users?page=2`, call `with_path`:

```rust
let users = User::query().order_by(User::name).paginate(15).await?.with_path("/admin/users");
```

<a name="multiple-paginators-per-page"></a>
### Multiple paginators per page

When rendering multiple paginated lists on the same page, assign each one a distinct query parameter with `page_name`, or `cursor_name` for cursor pagination, and call `with_query_string` so paginating one list preserves the other's position:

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
### Fetching a specific page

By default, paginators read the page number or cursor from the request's query string. When the page comes from somewhere else, such as a JSON request body, pass it explicitly with `page` (or `cursor` for cursor pagination). Both accept an `Option`, falling back to the request query string when given `None`:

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
### Manually creating a paginator

Sometimes items come from a source outside the query builder, such as raw SQL or an external API. Fetch one page of items yourself, then construct a `Paginator` from the page's items, total count, page size, and current page. `pagination::current_page` reads the current page number from the request query string:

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
## Displaying pagination results

<a name="converting-results-to-json"></a>
### Converting results to JSON

Paginators implement `Serialize`, encoding items under `data` alongside pagination metadata and URLs. Return a paginator directly with `Json`; page 2 of `paginate(15)` serializes as follows:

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

When there are many pages, `links` includes the first two pages, three pages on each side of the current page, and the last two pages, inserting `{ "url": null, "label": "...", "active": false }` entries for any omitted gaps. Call `on_each_side` on the paginator to adjust how many pages appear on each side of the current page:

```rust
let users = User::query()
    .order_by(User::name)
    .paginate(15)
    .await?
    .on_each_side(1);
```

For example, on page 10 of 20 with `on_each_side(1)`, the `links` array produces entries for `1`, `2`, `...`, `9`, `10`, `11`, `...`, `19`, and `20`:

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

`SimplePaginator` omits `last_page`, `last_page_url`, `links`, and `total` from its JSON output and includes `current_page_url`. `CursorPaginator` serializes `data`, `path`, `per_page`, `next_cursor`, `next_page_url`, `prev_cursor`, and `prev_page_url`.

<a name="rendering-links-in-views"></a>
### Rendering links in views

In a [view](views.md), pass the paginator in your template data, such as `data! { users }`, then loop over its `links` array. Mark each label with the `safe` filter so the HTML entities in "Previous" and "Next" render properly:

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

When multiple views render pagination links, you can extract this markup into a [template macro](templates.md#components-with-macros):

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

Then import and call the macro from any view:

```html
{% from "components.pagination" import pagination %}

{{ pagination(users) }}
```

<a name="rendering-links-with-inertia"></a>
### Rendering links with Inertia

Pass the paginator as a prop, such as `props! { users }`, and render its `links` with Inertia's `Link` component. The "Previous" and "Next" labels contain HTML entities, so render labels as HTML:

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

If you render pagination links on multiple pages, extract this into a reusable component (such as `<Pagination links={users.links} />`) so your pagination markup and styling stay in one place.

<a name="infinite-scroll"></a>
### Infinite scroll

A feed often reads better as one long list that grows as the user scrolls than as numbered pages. Inertia's `<InfiniteScroll>` component loads the next page when the user nears the end of the list. Pass the paginator through `inertia::scroll_with`, which takes a callback that fetches the page:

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

To load the next page, the component requests only the `posts` prop. Because Inertia evaluates prop closures only for requested props, scroll requests execute the posts query while skipping the authors query.

`inertia::scroll(posts)` wraps an already-fetched paginator. Because eagerly evaluated props run before Inertia inspects which props were requested, prefer `scroll_with` whenever the page includes other props.

On the page, wrap the items in `<InfiniteScroll>` with `data` set to the prop's name, and optionally pass a `loading` prop to render an indicator while the next page is being fetched:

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

If you prefer a "Load more" button instead of automatic scrolling, add the `manual` prop and pass a `next` render prop receiving `loading`, `fetch`, and `hasMore`:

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

For additional options such as reverse scrolling, scroll buffers, and table layouts, check out [Inertia's infinite scroll documentation](https://laravel.com/inertia/docs/infinite-scroll).
