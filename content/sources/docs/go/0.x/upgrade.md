# Upgrade guide

This guide records breaking API changes, default behavior changes, and notable migrations between releases of Laravel for Go (`go.laravel.com`).

When upgrading across multiple versions, apply each version section between your previous version and your target version in order from oldest to newest.

---

<a name="v0-7-0"></a>
## v0.7.0

### Breaking API changes

#### Decimals can't be compared with `==`

`numeric.Decimal` no longer supports `==`, because it could report two equal amounts as different. Code that compares two decimals this way, or uses one as a map key, no longer compiles. The same goes for any struct that has a `Decimal` field. Compare decimals with `Equal` or `Cmp` instead:

| Before | After |
| --- | --- |
| `order.Total == refund.Total` | `order.Total.Equal(refund.Total)` |
| `order.Total != refund.Total` | `!order.Total.Equal(refund.Total)` |

To use an amount as a map key, use its text, as in `totals[order.Total.String()]`. Amounts with different scales, such as `1.5` and `1.50`, have different text, so call `Round` first if you need them to match.

The compiler can't find a comparison between two `any` values that hold decimals. That comparison now panics, so check any code that compares values of type `any`.

**What to search for:** `numeric.Decimal` in structs that you compare or use as map keys, and `map[numeric.Decimal]`.

#### Chain callbacks need a `Catch` method

If you pass a job without a `Catch` method to a chain's [`Catch`](queues.md#chain-failures), `Dispatch` now returns an error and queues nothing. Earlier versions dispatched the chain, but couldn't run the callback when a job failed. Add the method to the job:

```go
func (j NotifyImportFailed) Catch(ctx context.Context, err error) error {
	// Notify the import's owner...
	return nil
}
```

**What to search for:** `queue.NewChain(` followed by `.Catch(`.

<a name="v0-7-0-behavioral-changes"></a>
### Behavioral changes and optional cleanups

- **Asset URLs.** If your environment sets `ASSET_URL`, your pages now load their built Vite assets from that URL. Earlier versions ignored the variable at runtime. Before you deploy, upload `public/build` to [your CDN](vite.md#serving-assets-from-a-cdn), or remove `ASSET_URL`.
- **Boolean select menus.** When the current value passed to `selected` is a `bool`, only the option with the same boolean value is selected. Earlier versions selected every option when the value was `true`, and none when it was `false`. An option such as `"pro"` isn't a boolean, so `selected "plan" "pro" .IsPro` now always returns `false` for the current value. Pass the plan's name as the current value instead. A single checkbox with `checked` works as before.
- **Prompt defaults.** A [prompt](console.md#running-unattended) now checks its default against `console.Required` and `console.Validate`. If a scheduled or deployed command runs unattended with a default that doesn't pass, it now fails. Run those commands once with `--no-interaction` before you deploy.
- **Missing users.** Your own `Users` provider and request guards may now return a query's error as it is, and Laravel treats a missing row as [no user](authentication.md#stateless-authentication). You may remove calls to `auth.Found` from them. To turn away a user that does exist, return `auth.ErrUserNotFound`. If your own code calls the provider directly, keep `auth.Found` around that call.
- **Deadlocks on MySQL and MariaDB.** A [deadlock](database.md#handling-deadlocks) rolls back the whole transaction. If your code ignores that error and continues, later queries and `db.Transaction` now return the deadlock instead of saving only the writes that came after it. To retry the transaction, use `db.TransactionWithAttempts`.
- **Files in AI conversations.** A stored conversation now keeps a reference to each file you attach from a storage disk or a local path, and reads the file again on later turns. If your application deletes those files after the first reply, keep them for as long as the [conversation](ai.md#attachments-in-stored-conversations) may continue. Uploads are still saved with the message.
- **Files sent to OpenAI-compatible providers.** Laravel now sends PDFs, audio, and other files to these providers. Earlier versions left out everything except images without telling you. A file that isn't an image can't be attached by URL, so `ai.FromURL` now returns an error for one. Attach the file's contents instead.
- **AI provider options.** Gemini and OpenAI-compatible providers now receive the options you set with `Option`, as OpenAI and Anthropic already did. Earlier versions left them out. If an agent may use several providers, put an option that only one of them accepts under that provider's name, as in `Option("openai", map[string]any{"store": true})`.
- **Web search domains.** OpenAI and xAI now follow `ai.AllowedDomains` and `ai.BlockedDomains`. Gemini can't filter by domain, so a request that includes a domain filter now fails instead of searching every site. Remove the filter from agents that use Gemini.
- **Interrupted tool approvals.** Laravel now runs an approved tool call only once, even if two requests approve it. If your server stops while the tool is running, or your database can't save the tool's result, Laravel can't tell whether the tool finished, so the conversation returns a `409` for every new message. To reopen it, check whether the tool did its work. Then replace the conversation's `pending_state` in `agent_conversations` with the JSON under its `running` key, and deny the call if the tool already ran.
- **Null search filters.** Typesense can't filter by `nil`, so those searches now return an error. Index a boolean field, such as `has_author`, and filter by it instead. On Meilisearch, `WhereEq` and `WhereNe` now find documents with and without a value when you pass `nil`, and a range or a list that contains `nil` returns an error.
- **Workflow recovery.** `workflow:recover` now waits until a run is 15 minutes overdue before it queues the run again, so it doesn't repeat jobs that are still in a busy queue. If you run the command by hand after you clear a queue, run it again after 15 minutes.
- **SQS region.** If your environment already sets `SQS_REGION`, the `sqs` connection now uses it instead of `AWS_DEFAULT_REGION`.
- **Agent skills.** New applications now come with updated agent skills. The authentication skill covers two-factor authentication, personal access tokens, and password confirmation. Upgrading the framework doesn't change the skills in your repository, so ask your coding agent to update them:

    ```text
    Update the skills in .agents/skills to match https://github.com/laravel/go/tree/v0.7.0/.agents/skills. Keep any changes and skills we added ourselves, and add any new skills to the Skills section of AGENTS.md.
    ```

---

<a name="v0-6-0"></a>
## v0.6.0

### Breaking API changes

#### Some table names and route parameters have changed

Laravel has new rules for forming English plurals and singulars. Most names stay the same, but a few models now read from a different table by default, and a few [resource routes](routing.md#resource-routes) have a different parameter name. Your code still compiles, so check these names before you deploy:

| Model | Table before | Table after |
| --- | --- | --- |
| `Feedback` | `feedbacks` | `feedback` |
| `Medium` | `mediums` | `media` |
| `Schema` | `schemata` | `schemas` |
| `CameraLens` | `camera_lens` | `camera_lenses` |
| `Travel` | `travels` | `travel` |
| `Energy` | `energy` | `energies` |

| Resource | Parameter before | Parameter after |
| --- | --- | --- |
| `caches` | `{cach}` | `{cache}` |
| `media` | `{media}` | `{medium}` |
| `data` | `{datum}` | `{data}` |
| `lenses` | `{lense}` | `{lens}` |

These are examples, so also check your other models whose names are uncountable or irregular. If a table name changed, keep the existing table by naming it on the model:

```go
func (Feedback) TableName() string {
	return "feedbacks"
}
```

The `Constrained` method in migrations follows the same rules. If a migration calls `table.ForeignID("feedback_id").Constrained()`, name the table with `table.ForeignID("feedback_id").References("feedbacks")` instead. To keep a route parameter's name, set the resource's `Parameter` field. The `str.Plural` and `str.Singular` helpers also return the new spellings.

**What to search for:** models without a `TableName` method, `.Constrained()`, `route.Resource(`, `str.Plural(`, and `str.Singular(`.

#### `Middleware.Proxies` is now `TrustedProxies`

If you list your load balancer's addresses in `bootstrap/app.go`, rename the field. Its value doesn't change:

| Before | After |
| --- | --- |
| `m.Proxies = []string{"10.0.0.0/8"}` | `m.TrustedProxies = []string{"10.0.0.0/8"}` |

You may also set the new `m.TrustedHeaders` field to choose [which forwarded headers](middleware.md#trusting-proxies) Laravel accepts from those proxies.

**What to search for:** `m.Proxies` in `bootstrap/`.

#### Laravel rejects optional methods it can't call

Commands, jobs, workflows, and broadcast events may define optional methods, such as `Aliases`, `JobOptions`, or `BroadcastAs`. Earlier versions ignored some of these methods when they had the wrong signature, or when they had a pointer receiver but you registered the type by value. Laravel now returns an error that names the method and tells you how to fix it. A command, job, or workflow stops your application from starting, and a broadcast event fails when you dispatch it.

A command that defines `WithTicks` must also define `LongRunning`.

To find these methods, run your application's tests and dispatch each broadcast event in a test.

#### `laravel.BuildServices` stores pointers as they are

New applications return a `Services` value from `services.New`, and nothing changes for them. If your constructor returns a pointer or an interface, Laravel now stores it as returned instead of a pointer to it. Read it with the type the constructor returns. For example, change `laravel.ServicesOf[**Services](ctx)` to `laravel.ServicesOf[*Services](ctx)`.

**What to search for:** `laravel.BuildServices(` and `laravel.ServicesOf[`.

#### Two structs can't be compared with `==`

`ai.StreamChunk` and `mail.QueuedEmail` now hold slices, so code that compares two of them with `==` or uses one as a map key no longer compiles. Compare the fields you need instead.

<a name="v0-6-0-behavioral-changes"></a>
### Behavioral changes and optional cleanups

- **Login throttling.** `auth.Attempt` and `auth.Validate` now allow [five attempts per minute](authentication.md#throttling-login-attempts) for each login and client network. If you count attempts yourself with `rate.Attempt`, remove that code. To allow a different number, call `auth.AttemptThrottled`. When a login is throttled, JSON clients now receive a `429` response instead of a `422`.
- **Skipped unique jobs.** Dispatching a [unique job](queues.md#unique-jobs) that is already waiting or running now returns an empty `queue.JobID`. If you store the ID, check for `""` first.
- **Upserts on MySQL and MariaDB.** If a row passed to [`Upsert`](queries.md#upserts) conflicts with an existing row on a unique index other than the columns you named, the upsert now fails with a unique violation. Earlier versions updated the other row.
- **Limits in relationship filters.** A `Limit` or `Offset` in the function you pass to `HasWhere`, `DoesntHaveWhere`, `HasCountWhere`, `WithRequiredWhere`, or `WithCountWhere` now applies to each parent's related rows. Earlier versions applied it once across every parent, so these queries may return different results.
- **Route constraints.** When a value doesn't fit a route's `Where` constraint, Laravel now tries your other routes, public files, and fallback before it responds with a `404`.
- **Encoded slashes.** `r.Is` now treats `%2F` as part of a path segment, as routing does. The paths you exclude from CSRF protection and the paths you allow for CORS follow the same rule.
- **Workflow URLs.** `workflow.Expires` with a zero or negative duration now creates a URL that has already expired. Earlier versions created a URL that never expired. To create a URL without an expiration date, leave the option out.
- **Multipart bodies.** `Limits.Uploads` now applies only when Laravel reads the request as a form. If a handler reads a multipart body itself, `Limits.Body` applies.
- **Large numbers.** Request fields of type `big.Int`, `big.Rat`, and `big.Float` accept up to 1,000 significant digits.
- **Traditional Chinese.** Visitors whose language is `zh_TW` or `zh_HK` no longer see translations from `lang/zh.json`, because `zh` is Simplified Chinese. To translate your application for them, add `lang/zh_Hant.json`.

---

<a name="v0-5-0"></a>
## v0.5.0

<a name="mailables-and-notifications-receive-the-context"></a>
### Mailables and notifications receive the context

A mailable's `Build` method and a notification's `Messages` method now take a `context.Context` first, so they can [translate their text](localization.md#queued-jobs-and-emails) and build URLs. Add the argument to each one:

| Before | After |
| --- | --- |
| `func (m OrderShipped) Build() mail.Message` | `func (m OrderShipped) Build(ctx context.Context) mail.Message` |
| `func (n InvoicePaid) Messages(user *models.User) (notification.Messages, error)` | `func (n InvoicePaid) Messages(ctx context.Context, user *models.User) (notification.Messages, error)` |

If a test calls `Build` or `Messages` itself, pass `client.Context()`.

### `Input.Mismatches` takes the context

If you call `Mismatches` on a `validation.Input` yourself, pass the context whose language the messages should use: `input.Mismatches(ctx)`.

<a name="v0-5-0-behavioral-changes"></a>
### Behavioral changes and optional cleanups

- **Lost database connections.** If the connection drops while a query runs, Laravel reconnects and runs the query once more. This includes writes, but not queries inside a transaction. If the database committed a write before the connection dropped, the retry can apply it twice. Protect writes that must not repeat, such as creating an order, with a unique index.
- **IPv6 rate limits.** Guest limits and login throttling now count every address in an IPv6 `/64` network together. IPv4 limits still apply per address. If you build your own rate limit keys from the client's IP address, use `r.IPNetwork()` to get the same behavior.

---

<a name="v0-4-0"></a>
## v0.4.0

### Renamed relationship methods and functions

The [relationship methods](model-relationships.md#filtering-by-related-models) that accept a query callback now end in `Where`. Rename these calls without changing their arguments. The callback still accepts the same builder, so you can keep any ordering and limits on eager loads.

| Previous name | New name |
| --- | --- |
| `WithQuery` | `WithWhere` |
| `WithCountQuery` | `WithCountWhere` |
| `model.LoadQuery` | `model.LoadWhere` |
| `model.LoadManyQuery` | `model.LoadManyWhere` |
| `WhereHas` | `HasWhere` |
| `OrWhereHas` | `OrHasWhere` |
| `WhereDoesntHave` | `DoesntHaveWhere` |
| `OrWhereDoesntHave` | `OrDoesntHaveWhere` |
| `WhereHasCount` | `HasCountWhere` |

Leave `WithQuery` on redirect responses and `WhereDoesntHaveRelation` on model queries unchanged.

If you already chain `Has("posts").With("posts")`, you may replace both calls with `WithRequired("posts")`. When both queries use the same filter, `HasWhere("posts", published).WithWhere("posts", published)` becomes [`WithRequiredWhere("posts", published)`](model-relationships.md#constraining-eager-loads).

### Move relationship names to the end

Move the relationship name to the last argument in these [model](model-relationships.md#creating-related-models) and [factory](factories.md#factory-relationships) calls. If exactly one compatible relationship matches the model type, you may omit the name. If several match, Laravel panics and lists the choices.

| Previous call | Explicit name | Inferred name |
| --- | --- | --- |
| `model.CreateRelated(r, &post, "comments", &comment)` | `model.CreateRelated(r, &post, &comment, "comments")` | `model.CreateRelated(r, &post, &comment)` |
| `model.CreateManyRelated(r, &post, "comments", comments)` | `model.CreateManyRelated(r, &post, comments, "comments")` | `model.CreateManyRelated(r, &post, comments)` |
| `model.Relate(&post, "comments", &comment)` | `model.Relate(&post, &comment, "comments")` | `model.Relate(&post, &comment)` |
| `model.Associate(&post, "user", &user)` | `model.Associate(&post, &user, "user")` | `model.Associate(&post, &user)` |
| `WhereBelongsTo("user", &user)` | `WhereBelongsTo(&user, "user")` | `WhereBelongsTo(&user)` |
| `OrWhereBelongsTo("user", &user)` | `OrWhereBelongsTo(&user, "user")` | `OrWhereBelongsTo(&user)` |
| `For("user", user)` | `For(user, "user")` | `For(user)` |
| `Has("posts", 3, posts)` | `Has(3, posts, "posts")` | `Has(3, posts)` |
| `HasOne("profile", profiles)` | `HasOne(profiles, "profile")` | `HasOne(profiles)` |
| `HasWith("tags", 2, tags, pinned)` | `HasWith(2, tags, pinned, "tags")` | `HasWith(2, tags, pinned)` |

In interfaces and explicit function types, move the name to the end and change its type from `string` to `...string`. The query builder's `Has("posts")` hasn't changed.

<a name="attaching-and-detaching-models"></a>
### Attaching and detaching models

When you pass models or pointers to [attach or detach](model-relationships.md#attaching-and-syncing-join-rows), omit the name if only one join-table relationship matches. For IDs, UUIDs, or multiple matching relationships, use the named form:

| Before | With a name | With models alone |
| --- | --- | --- |
| `model.Attach(r, &post, "tags", tag)` | `model.AttachTo(r, &post, "tags", tag)` | `model.Attach(r, &post, tag)` |
| `model.Detach(r, &post, "tags", tag)` | `model.DetachFrom(r, &post, "tags", tag)` | `model.Detach(r, &post, tag)` |
| `posts.Attach("tags", tags...)` | `posts.AttachTo("tags", tags...)` | `posts.Attach(tags...)` |

Check calls with string IDs even if your code compiles. `model.Attach(r, &post, "tags", "abc")` now treats both strings as related values and panics before writing. Use `model.AttachTo(r, &post, "tags", "abc")` instead.

If you already use `AttachMissing` on the development branch, use `model.AttachMissing(r, &post, tags...)` or `model.AttachMissingTo(r, &post, "tags", ids...)`. Move the name to the end in `model.AttachMissingWith(r, &post, links, "tags")`.

Move the name to the end in `model.AttachWith(r, &post, links, "tags")`, `posts.AttachWith(links, "tags")`, and `model.UpdateJoinRow(r, &post, tag.ID, values, "tags")`. You may omit it when the map keys or the argument to `UpdateJoinRow` are models that identify one relationship. `Sync`, `SyncWith`, and `Toggle` still take the name first.

### Optional column, relationship, and route parameter names

Existing calls to `Latest`, `Oldest`, and `FromRoute` still work. If you declare these methods in an interface or store them in a variable with an explicit function type, change the final `string` parameter to `...string`. The same applies to `model.FromRoute` and `model.Related`.

If `User` has only one relationship to `Post`, you may shorten `model.Related[Post](&user, "posts")` to [`model.Related[Post](&user)`](model-relationships.md#querying-related-models). If several relationships match, keep the name.

### Optional environment defaults

Existing calls to `env.String`, `env.Int`, and `env.Bool` still work. You may [omit the fallback](configuration.md#reading-environment-variables) when you want `""`, `0`, or `false`. If you declare these methods in an interface or use an explicit function type, make the fallback variadic. For example, change `String(string, string) string` to `String(string, ...string) string`.

### Renamed validation method

Replace `r.ValidateInInto(bag, &form, rules...)` with `r.ValidateIntoBag(bag, &form, rules...)`. The arguments and behavior are unchanged.

### Renamed request cleanup method

Replace `r.OnFinish(fn)` with [`r.AfterResponse(fn)`](context.md#running-work-after-the-response) for quick cleanup that runs after the HTTP response is flushed. Use [`laravel.OnFinish`](context.md#finish-callbacks) or `laravel.OnFinishFor` when you need a context-aware finish callback that runs before the response is sent or across commands, jobs, and scheduled tasks.

<a name="v0-4-0-behavioral-changes"></a>
### Behavioral changes and optional cleanups

<a name="tracking-loaded-relationships"></a>
#### Embed `model.Model` to track loaded relationships

Embed `model.Model` by value in each model in `models/`, including `models.User`. You may upgrade one model at a time. Plain structs keep their previous behavior, and no database migration is required.

For example, add the `go.laravel.com/model` import and the embedded field to `models/post.go`. Keep your existing columns, relationships, and tags:

```go
package models

import "go.laravel.com/model"

type Post struct {
	model.Model

	ID       int64  `json:"id"`
	EditorID *int64 `json:"editor_id"`
	Editor   *User  `json:"editor,omitzero" model:"belongs_to"`
}
```

If you construct models by position, switch to named fields before adding the embed. For example, replace `Post{1, nil, nil}` with `Post{ID: 1}`.

**What to search for:** `LoadMissing`, `LoadManyMissing`, `Refresh`, `model.Is`, and tests that assert which relationships appear in JSON or Inertia responses.

- If you check `post.Editor == nil` to decide whether to load the editor, use [`!post.RelationLoaded("editor")`](model-relationships.md#checking-whether-a-relationship-is-loaded) instead. A nil `post.Editor` can also mean the query found no editor.
- `LoadMissing` and `LoadManyMissing` skip relationships that returned no match, even after you change the foreign key. If you relied on a second query, use `Load` or `LoadMany` instead. `Refresh` now queries those relationships again when it reloads the model.
- With `json:"editor,omitzero"`, `web.JSON` and Inertia still omit an unloaded editor but now send `"editor": null` when no editor matched. Update clients to accept `null`. Go's `json.Marshal` still omits both nil values.
- [`model.Is`](models.md#comparing-models) now compares connections as well as primary keys. If a test compares a database record with `Post{ID: 1}`, compare the IDs directly or fetch both models from the same connection.

---

<a name="v0-3-0"></a>
## v0.3.0

### Breaking API changes

#### CSRF token mismatches return `403` with `middleware.ErrCSRFTokenMismatch`

`middleware.ValidateCSRFToken` now rejects missing or mismatched CSRF tokens with `403 Forbidden`, `middleware.ErrCSRFTokenMismatch`, and an `X-CSRF-Error: token-mismatch` response header instead of the non-standard `419 Page Expired` status code. The built-in `419` "Page Expired" reason phrase override has also been removed because IETF `draft-ietf-httpbis-pre-denied` assigns `419` to `Purpose Declined`.

**What to search for:** `419` and `Page Expired` across `bootstrap/`, `handlers/`, and `tests/`.

If you handle expired Inertia forms in `bootstrap/app.go`, match `middleware.ErrCSRFTokenMismatch` with `errors.Is` in `Errors.Render` (or `Errors.Respond`) instead of checking `res.Status == 419` so other `403` responses, such as authorization denials, are not redirected:

```go
func renderError(r *web.Request, err error) *web.Response {
	if errors.Is(err, middleware.ErrCSRFTokenMismatch) && r.Header.Get("X-Inertia") != "" {
		return web.Back().
			WithStatus(http.StatusSeeOther).
			With("status", "The page expired. Please try again.")
	}

	return nil
}
```

Frontend code that checked for `status === 419` (such as an Inertia `httpException` listener or `fetch` handler) should check the `X-CSRF-Error` response header (`headers["x-csrf-error"] === "token-mismatch"`) instead.

---

#### Maintenance mode has been removed

Laravel no longer has a maintenance mode. The `down` and `up` commands, `laravel.IsDownForMaintenance`, and `middleware.PreventRequestsDuringMaintenance` have been removed, and the default global middleware no longer reads the down file on every request.

**What to search for:** `IsDownForMaintenance`, `PreventRequestsDuringMaintenance`, and `down` or `up` commands in deploy scripts and CI.

Remove `middleware.PreventRequestsDuringMaintenance{}` if you listed it in your own middleware stack, and remove `down` and `up` from your deploy scripts. To take an application offline during a deploy, use your load balancer or hosting platform instead.

---

#### Your user type implements `auth.Authenticatable`

Authentication no longer reads your user type's `ID`, `Password`, `RememberToken`, `Email`, and `EmailVerifiedAt` fields by name. Your user type implements `auth.Authenticatable` instead, and `auth.MustVerifyEmail` if it uses [email verification](verification.md). The compiler now checks these methods wherever authentication logs a user in, so a user type that lacks one stops the build rather than panicking at the first login. `auth.RequireVerifiedEmail` is the exception: it checks for `auth.MustVerifyEmail` when a logged-in user reaches it, and panics if the type lacks it.

**What to search for:** the user type passed to `auth.Session`, `auth.ModelUsers`, and `laravel.Users`, usually `models.User`.

Add these methods to `models/user.go`, and import `strconv`:

```go
func (u User) AuthIdentifier() string {
	return strconv.FormatInt(u.ID, 10)
}

func (u User) AuthPassword() string {
	return u.Password
}

func (u User) AuthRememberToken() string {
	if u.RememberToken == nil {
		return ""
	}

	return *u.RememberToken
}
```

If your application uses email verification, also implement `auth.MustVerifyEmail` on `User`:

```go
func (u User) HasVerifiedEmail() bool {
	return u.EmailVerifiedAt != nil
}

func (u User) EmailForVerification() string {
	return u.Email
}
```

Keep the value receivers. A pointer receiver doesn't satisfy the interface. If your `Password` is a `*string`, as it is for [social login](social-login.md), return `""` when it's nil.

`AuthIdentifier` must return the same text for an ID as before, `fmt.Sprint` of the `ID` field, or existing sessions and remember cookies stop matching their users. `strconv.FormatInt` gives that text for an `int64` ID.

Laravel also no longer recognizes an `EmailVerified` bool field, or an `EmailVerifiedAt` of type `time.Time` or `sql.NullTime`. Whatever your fields are, `HasVerifiedEmail` now decides.

### Behavioral changes and optional cleanups

- **Fallbacks handle only `GET` and `HEAD`.** Any other request to an unknown path, such as a form posted to a page that doesn't exist, now gets a `404` without running the fallback or its middleware, so it no longer gets a `403` from `ValidateCSRFToken`. Under the API prefix, that `404` is JSON. If a fallback must accept other methods, such as one that forwards requests to another application, register it with `route.Any("/{path...}", ..)` instead.
- **Mounted storage disks are regular routes.** `route:list` now shows each mounted local disk as `GET|HEAD|PUT /storage/{path...}` instead of an `ANY` fallback. The route names, such as `storage.public`, don't change.
- **Generated ULIDs are now lowercase.** `str.ULID`, `factory.Faker.ULID`, and auto-generated `db:",ulid"` model keys now produce lowercase ULIDs such as `01arz3ndektsv4rrffq69g5fav` instead of uppercase. Existing uppercase keys still pass `routing.ULID` and `rule.ULID`, and they still match `model.Find`, `model.FromRoute`, and `WhereEq` when queried with their stored uppercase string. Update any tests or regular expressions that expect uppercase ULIDs. Existing rows remain uppercase while new rows are lowercase. On PostgreSQL and SQLite, text comparisons and sorting are case-sensitive, so a lowercased lookup doesn't match an uppercase row. To make all keys lowercase, run a migration that lowercases both the keys and the columns that reference them, such as `UPDATE posts SET id = lower(id)` and `UPDATE comments SET post_id = lower(post_id)`. Where a foreign key constraint checks those columns, drop it before the updates and add it back after them.
- **Remove the CSRF workaround on the web fallback (optional).** If you added `.Without(middleware.ValidateCSRFToken{})` to the fallback in `routes/web.go`, remove it:

```go
// Before
route.Fallback(func(*web.Request) *web.Response {
	return web.Abort(http.StatusNotFound)
}).Without(middleware.ValidateCSRFToken{})

// After
route.Fallback(func(*web.Request) *web.Response {
	return web.Abort(http.StatusNotFound)
})
```

---

<a name="v0-2-0"></a>
## v0.2.0

### Breaking API changes

#### `auth.Ability` and `auth.GuestAbility` receive `context.Context`

`auth.Ability[U]` and `auth.GuestAbility[U]` in `go.laravel.com/auth` now receive `ctx context.Context` as their first parameter. `auth.Allows` and `auth.AuthorizeFor` also take `ctx` as their first argument.

**What to search for:** `auth.Ability`, `auth.GuestAbility`, `auth.Allows(`, `auth.AuthorizeFor(`.

```go
// Before
func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return func(user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	}
}

func DeletePost(ctx context.Context, post *models.Post) auth.Ability[models.User] {
	return func(user *models.User) error {
		commented, err := model.Query[models.Comment]().WhereEq("post_id", post.ID).Exists(ctx)
		if err != nil {
			return err
		}

		return auth.Allow(user.ID == post.UserID && !commented)
	}
}

// Handlers and callers
auth.Authorize(r, policies.DeletePost(r, &post))
auth.AuthorizeFor(&team, policies.CreateProject())
auth.Allows(&team, policies.CreateProject())
```

```go
// After
func UpdatePost(post *models.Post) auth.Ability[models.User] {
	return func(_ context.Context, user *models.User) error {
		return auth.Allow(user.ID == post.UserID)
	}
}

func DeletePost(post *models.Post) auth.Ability[models.User] {
	return func(ctx context.Context, user *models.User) error {
		commented, err := model.Query[models.Comment]().WhereEq("post_id", post.ID).Exists(ctx)
		if err != nil {
			return err
		}

		return auth.Allow(user.ID == post.UserID && !commented)
	}
}

// Handlers and callers
auth.Authorize(r, policies.DeletePost(&post))
auth.AuthorizeFor(r, &team, policies.CreateProject())
auth.Allows(r, &team, policies.CreateProject())
```

Update any policy wrappers (such as `orAdmin`), direct ability invocations in tests (`policies.UpdatePost(&post)(t.Context(), &user)`), and policy snippets in `.agents/skills/auth-and-authorization/SKILL.md`.

---

#### `channel.Private` and `channel.Presence` are typed to a user and reject guests automatically

In `go.laravel.com/routing`, `channel.Private` and `channel.Presence` now accept callbacks that receive the authenticated user pointer (`*U`). Unauthenticated guests are rejected with `403 Forbidden` before the callback runs, so `user` is never `nil`.

**What to search for:** `.Private(`, `.Presence(` in `routes/channels.go` and any packages calling `app.Channels`.

```go
// Before
func Channels(channel *routing.Channels) {
	channel.Private("orders.{order}", func(r *web.Request) (bool, error) {
		user := r.User[models.User]()
		if user == nil {
			return false, nil
		}
		order, err := model.FromRoute[models.Order](r, "order")
		if err != nil {
			return false, err
		}

		return order.UserID == user.ID, nil
	})

	channel.Presence("teams.{team}", func(r *web.Request) (*broadcast.Member, error) {
		user := r.User[models.User]()
		if user == nil || strconv.FormatInt(user.TeamID, 10) != r.PathValue("team") {
			return nil, nil
		}

		return &broadcast.Member{ID: strconv.FormatInt(user.ID, 10)}, nil
	})
}
```

```go
// After
func Channels(channel *routing.Channels) {
	channel.Private("orders.{order}", func(r *web.Request, user *models.User) (bool, error) {
		order, err := model.FromRoute[models.Order](r, "order")
		if err != nil {
			return false, err
		}

		return order.UserID == user.ID, nil
	})

	channel.Presence("teams.{team}", func(r *web.Request, user *models.User) (*broadcast.Member, error) {
		if strconv.FormatInt(user.TeamID, 10) != r.PathValue("team") {
			return nil, nil
		}

		return &broadcast.Member{ID: strconv.FormatInt(user.ID, 10)}, nil
	})
}
```

If a channel authenticates without a typed user model (for example, a reusable package that doesn't know the application's user type, or a signed token), switch to `channel.PrivateRequest` or `channel.PresenceRequest`, which keep the `func(r *web.Request)` signature and leave guest checks to the callback.

---

#### Lazy `cache.Use`, `cache.Memo`, `cache.Lock`, and `cache.RestoreLock`

In `go.laravel.com/cache`, store and lock selectors no longer take `ctx` up front, eliminating redundant context arguments:

- `cache.Named(ctx, name)` → `cache.Use(name)`
- `cache.Memo(ctx)` → `cache.Memo()`
- `cache.Lock(ctx, name, ttl)` → `cache.Lock(name, ttl)`
- `cache.RestoreLock(ctx, name, owner)` → `cache.RestoreLock(name, owner)`
- `cache.RestoreLock(ctx, name, "").ForceRelease(ctx)` → `cache.ForceReleaseLock(ctx, name)`

**What to search for:** `cache.Named(`, `cache.Memo(`, `cache.Lock(`, `cache.RestoreLock(`, `s.UseCache(`.

```go
// Before
reports := cache.Named(r, "database")
total, err := reports.Remember[int](r, "reports:total", time.Hour, countOrders)

theme, ok, err := cache.Memo(r).Get[string](r, "settings:theme")
acquired, err := cache.Lock(r, "reports", 10*time.Second).Run(r, generateReport)
_, err = cache.RestoreLock(ctx, "processing", j.Owner).Release(ctx)
err = cache.RestoreLock(r, "processing", "").ForceRelease(r)
s.UseCache(cache.Named(ctx, "database"))
```

```go
// After
reports := cache.Use("database")
total, err := reports.Remember(r, "reports:total", time.Hour, countOrders)

theme, ok, err := cache.Memo().Get[string](r, "settings:theme")
acquired, err := cache.Lock("reports", 10*time.Second).Run(r, generateReport)
_, err = cache.RestoreLock("processing", j.Owner).Release(ctx)
err = cache.ForceReleaseLock(r, "processing")
s.UseCache(cache.Use("database"))
```

---

#### `storage.Stat` replaces `Disk.Metadata`, plus top-level `storage.Build`

In `go.laravel.com/storage`, `Disk.Metadata` has been renamed to `Disk.Stat`, and top-level `storage.Stat` and `storage.Build` helpers have been added.

**What to search for:** `.Metadata(`, `storage.From(`, `storage.Build`.

```go
// Before
meta, err := storage.From(r).Metadata(r, "reports/monthly.csv")
diskMeta, err := storage.Use("s3").Metadata(r, "reports/monthly.csv")
imports, err := storage.From(ctx).Build(config.LocalDisk{Root: "/var/imports"})
```

```go
// After
meta, err := storage.Stat(r, "reports/monthly.csv")
diskMeta, err := storage.Use("s3").Stat(r, "reports/monthly.csv")
imports, err := storage.Build(ctx, config.LocalDisk{Root: "/var/imports"})
```

---

#### `db.Writer` returns `context.Context`

In `go.laravel.com/db`, `db.Writer(ctx)` now returns a `context.Context` bound to the connection's primary writer (matching `db.Connection` and `db.Outside`) instead of `*db.DB`.

**What to search for:** `db.Writer(`.

```go
// Before
post, err := db.Table("posts").On(db.Writer(r)).Find[models.Post](r, id)
```

```go
// After
post, err := db.Table("posts").Find[models.Post](db.Writer(r), id)
// Also works with models and raw queries:
post, err := model.Find[models.Post](db.Writer(r), id)
```

If you need the `*db.DB` writer handle directly, call `db.From(r).Writer()`.

---

#### `redis.From` returns the default client; `redis.Manager` replaces the registry getter

In `go.laravel.com/redis`, `redis.Default(ctx)` has been removed and `redis.From(ctx)` now returns the default `redis.Client`. Dynamic connection registration (`Add` and `Remove`) moved to `redis.Manager(ctx)`.

**What to search for:** `redis.Default(`, `redis.From(`.

```go
// Before
views, err := redis.Default(r).Incr(r, "post:42:views").Result()
redis.From(ctx).Add("team:"+team.Slug, config.RedisConnection{URL: team.RedisURL})
err = redis.From(ctx).Remove("team:" + team.Slug)
```

```go
// After
views, err := redis.From(r).Incr(r, "post:42:views").Result()
redis.Manager(ctx).Add("team:"+team.Slug, config.RedisConnection{URL: team.RedisURL})
err = redis.Manager(ctx).Remove("team:" + team.Slug)
```

---

### Behavioral changes and optional cleanups

- **Sticky database connections default to `true`.** Requests, console commands, and jobs that write to a database connection with read replicas now automatically read from the primary for the rest of that unit of work. Set `DB_STICKY=false` (or `Sticky: config.NeverSticky` on a named `config.Connection`) if your application intentionally relies on non-sticky reads.
- **Trusted proxies `"*"` trusts only the immediate calling proxy.** `TRUSTED_PROXIES="*"` now trusts only the direct peer (`RemoteAddr`) rather than every hop in `X-Forwarded-For`. If your application sits behind multiple proxies, configure their IPs or CIDRs explicitly.
- **Inline rules on `r.ValidateInto`, `r.ValidateInInto`, and `r.QueryInto` (optional).** You may now pass `rule.Field(...)` arguments directly to `r.ValidateInto(&form, rules...)`, `r.ValidateInInto(bag, &form, rules...)`, and `r.QueryInto(&q, rules...)`, removing the need for single-use form structs with unexported fields when passing handler-loaded state into validation rules.
