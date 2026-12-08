# Console

- [Introduction](#introduction)
- [Serving your application](#serving-your-application)
    - [Stopping gracefully](#stopping-gracefully)
    - [Logging](#logging)
    - [Serving the application yourself](#serving-the-application-yourself)
- [Listing routes](#listing-routes)
- [Generating an encryption key](#generating-an-encryption-key)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
    - [Command structs](#command-structs)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Validating answers](#validating-answers)
    - [Menus](#menus)
    - [Autocomplete and multiline answers](#autocomplete-and-multiline-answers)
    - [Running unattended](#running-unattended)
- [Showing progress](#showing-progress)
    - [Processing collections](#processing-collections)
    - [Running work with a spinner](#running-work-with-a-spinner)
- [Handling signals](#handling-signals)
    - [Long-running commands](#long-running-commands)
- [Background work](#background-work)
- [Testing commands](#testing-commands)

<a name="introduction"></a>
## Introduction

Not every job in your application starts with a web request. You may need to import a CSV file every night, delete stale drafts, or fix a few rows in production. Console commands handle these jobs. They're part of your application's own binary, so a command sees the same configuration, services, and models as your routes.

Run the binary without a command and it serves your application. Name a command and it runs that command instead:

```shell
cargo run                        # serve the application
cargo run -- route:list          # run a command
cargo run -- list                # list every command
cargo run -- help route:list     # show a command's help
```

The `--` passes the rest of the arguments to your application rather than to Cargo.

Every command boots your application and runs in an [application context](context.md), so `config`, `resolve`, and the URL helpers work as they do in a handler. A command has no HTTP request, so it can't use the session or the other request helpers.

<a name="serving-your-application"></a>
## Serving your application

The `serve` command runs when you don't name one. It serves your application on `127.0.0.1:8000` until you press Ctrl+C:

```shell
cargo run
cargo run -- serve --host=0.0.0.0 --port=8080
```

The host and port come from the `SERVER_HOST` and `SERVER_PORT` [environment variables](configuration.md#the-built-in-sections), and the options override them. In a container, listen on every interface with `SERVER_HOST=0.0.0.0`. On Laravel Cloud, the server listens on Cloud's `PORT` unless you set `SERVER_HOST` or `SERVER_PORT`.

<a name="stopping-gracefully"></a>
### Stopping gracefully

When you deploy, your process manager stops the old server with `SIGTERM`. The server stops accepting connections and gives the requests in progress time to finish. Ctrl+C does the same:

```text
● Stopping. Waiting up to 20s for requests in progress.
```

`SERVER_SHUTDOWN_TIMEOUT` sets how long the server waits, 20 seconds by default. Requests still running at the deadline get a `503` response. Keep the timeout below your process manager's grace period, so the server finishes stopping before the process manager kills it.

[Event streams](responses.md#event-streams) end right away, and browsers reconnect to the new server. [Ticks](tasks.md#ticks) stop repeating, and the ones marked `run_on_shutdown` run once more after requests and [background work](tasks.md#managed-background-work) finish.

<a name="logging"></a>
### Logging

The server logs each request with its status and duration, along with any failures. `LOG_LEVEL` sets which lines it shows, and defaults to `info`:

```shell
LOG_LEVEL=debug cargo run
```

Every command, not only `serve`, writes to your application's [log channels](logging.md).

<a name="serving-the-application-yourself"></a>
### Serving the application yourself

To serve your application from your own `main`, such as alongside other services in one process, call `serve`. It still reads `.env` for your configuration. Unlike `run`, it doesn't load `.env` into the process environment or [install the logger](logging.md#installing-the-logger-yourself):

```rust
#[tokio::main]
async fn main() -> std::io::Result<()> {
    app::create().serve("0.0.0.0:8080").await
}
```

You may also take the underlying Axum router and serve it yourself. Boot the application first, so its services are ready before the first request:

```rust
let app = app::create();
app.boot().await?;

let router = app.into_router();
```

When you serve the router yourself, shutting down is up to you too. Drain your own work, then call `shutdown` on the `DatabaseManager` to close the database pools.

<a name="listing-routes"></a>
## Listing routes

`route:list` shows every route your application defines, including the routes its packages add:

```shell
cargo run -- route:list
```

| Option | What it does |
| --- | --- |
| `-v` | Shows each route's middleware. |
| `-vv` | Shows full handler and middleware paths. |
| `--path=admin` | Lists only routes whose URI contains `admin`. |
| `--handler=users` | Lists only routes whose handler's path contains `users`. |
| `--json` | Prints the routes as JSON, for other tools to read. |

<a name="generating-an-encryption-key"></a>
## Generating an encryption key

Your application [encrypts](encryption.md) its cookies and sessions with the key in `APP_KEY`, so every copy of your application needs one. The `key:generate` command sets `APP_KEY` in your `.env` file to a new, random key. If you don't have a `.env` file yet, it starts from your `.env.example`:

```shell
cargo run -- key:generate
```

If a key is already set, the command refuses to replace it, because everything encrypted with the old key, such as your users' sessions, would become unreadable. To replace it anyway, pass `--force`, or see [Gracefully rotating encryption keys](encryption.md#gracefully-rotating-encryption-keys) to keep the old key working. To print a new key without writing it anywhere, pass `--show`.

<a name="writing-commands"></a>
## Writing commands

Besides the built-in commands, you may write your own. The skeleton keeps them in `src/console/`, one file per command. A command is an async function marked with `#[command]` and named as you'd type it. Its arguments are the command's input, which [clap](https://docs.rs/clap/latest/clap/_derive/) parses into typed values. This command publishes a draft post:

```rust
use laravel::console::{Console, command};
use laravel::model::update;

use crate::models::Post;

/// Publish a draft post.
#[command("posts:publish")]
pub async fn publish_post(
    /// The ID of the post to publish.
    id: i64,
    /// Publish the post again if it's already published.
    #[arg(long)]
    force: bool,
    console: &mut Console,
) -> laravel::Result<()> {
    let mut post = Post::find_or_fail(id).await?;

    if post.published_at.is_some() && !force {
        console.info(format!("Post `{id}` is already published."));

        return Ok(());
    }

    update!(post { published_at: laravel::now() }).await?;

    console.success(format!("Post `{id}` published."));

    Ok(())
}
```

The function's doc comment becomes the command's description in `list` and `--help`, and each argument's doc comment describes that argument. Your application [finds the command](#registering-commands) on its own, so you may run it right away:

```shell
cargo run -- posts:publish 42 --force
cargo run -- posts:publish --help
```

Besides its input, a command may take a `&mut Console` for output and prompts, [services](container.md) as `Inject<T>`, [config sections](configuration.md#your-own-config-sections) as `Section<T>`, and the `&Application`, in any order. These parameters aren't command-line arguments. The skeleton's `inspire` command, for example, takes an `Inject<Inspiring>` to get its quotes.

<a name="arguments-and-options"></a>
### Arguments and options

A plain argument, like `id` above, is a positional argument. `#[arg(..)]` takes any of clap's [argument options](https://docs.rs/clap/latest/clap/_derive/#arg-attributes), such as `long` to make the argument an option, `short` to add a one-letter flag, and `default_value_t` to give it a default. This version of `posts:publish` takes several posts and an option with a value:

```rust
/// Publish draft posts.
#[command("posts:publish")]
pub async fn publish_posts(
    /// The IDs of the posts to publish.
    #[arg(required = true)]
    ids: Vec<i64>,
    /// Publish posts that are already published again.
    #[arg(short, long)]
    force: bool,
    /// Publish only the posts with at least this many votes.
    #[arg(long, value_name = "VOTES", default_value_t = 0)]
    min_votes: i64,
    console: &mut Console,
) -> laravel::Result<()> {
    // ...

    Ok(())
}
```

Clap names the option after the argument, with dashes, so you may run it like this:

```shell
cargo run -- posts:publish 3 7 12 -f --min-votes=10
```

The argument's type decides how it appears on the command line:

| Type | On the command line |
| --- | --- |
| `i64`, `String`, `PathBuf`, and other parsed types | A required value |
| `Option<T>` | An optional value |
| `bool` with `#[arg(long)]` | A switch, such as `--force` |
| `Vec<T>` | A repeated value, such as `--tag rust --tag laravel` |
| An enum deriving `clap::ValueEnum`, with `#[arg(value_enum)]` | One of its variants, listed in `--help` |
| A struct deriving `clap::Args`, with `#[command(flatten)]` | A group of options several commands share |

Options for the command itself, such as an alias, follow its name. Any of clap's [command options](https://docs.rs/clap/latest/clap/_derive/#command-attributes) work there:

```rust
#[command("posts:publish", visible_alias = "publish")]
```

To derive clap's traits, import `clap` from `laravel::console`. You don't need your own clap dependency.

<a name="exit-status"></a>
### Exit status

A command that returns `()` or `Ok(())` exits with status `0`. To exit with another status, return a `u8` or a `laravel::Result<u8>`. This version of `posts:publish` fails with status `1` when the post is already published:

```rust
/// Publish a draft post.
#[command("posts:publish")]
pub async fn publish_post(id: i64, console: &mut Console) -> laravel::Result<u8> {
    let mut post = Post::find_or_fail(id).await?;

    if post.published_at.is_some() {
        console.error(format!("Post `{id}` is already published."));

        return Ok(1);
    }

    update!(post { published_at: laravel::now() }).await?;

    Ok(0)
}
```

A command that returns an error, or panics, prints the error to stderr, reports it to your [exception handler](errors.md#reporting-errors), and exits with status `1`. In `posts:publish`, `find_or_fail` returns an error when no post has the ID, so the `?` after it is all the command needs.

<a name="command-structs"></a>
### Command structs

If you'd rather keep a command's input in a struct, a command may be a struct that derives `clap::Parser`, with `#[command]` on the impl that holds its `handle` method. The struct's fields are the input, and `handle` takes the same parameters as a command function:

```rust
use laravel::console::{Console, clap};
use laravel::model::update;

use crate::models::Post;

/// Publish a draft post.
#[derive(clap::Parser)]
#[command(name = "posts:publish")]
pub struct PublishPost {
    /// The ID of the post to publish.
    id: i64,
}

#[laravel::console::command]
impl PublishPost {
    async fn handle(self, console: &mut Console) -> laravel::Result<()> {
        let mut post = Post::find_or_fail(self.id).await?;

        update!(post { published_at: laravel::now() }).await?;

        console.success(format!("Post `{}` published.", self.id));

        Ok(())
    }
}
```

Unlike command functions, command structs need [registering](#registering-commands).

<a name="registering-commands"></a>
## Registering commands

Laravel registers every `#[command]` function in your application's `app` crate for you. Put them in any module, as long as you declare it with `mod`.

Register [command structs](#command-structs) in `src/app.rs` with `add`:

```rust
Application::configure()
    .with_commands(|commands, _config| {
        commands.add::<PublishPost>();
    })
```

Registering a name again replaces the earlier command, so your application may replace a package's command or a framework command this way. Packages register their commands from their [service provider](packages.md#commands).

To run a command on a schedule, see [Task scheduling](scheduling.md).

<a name="writing-output"></a>
## Writing output

A command writes messages and results to separate streams, so its results stay clean when you pipe them to another program. Messages go to stderr, each with a colored marker:

```rust
console.info("Importing users...");
console.warn("Skipping a duplicate.");
console.error("Could not read users.csv.");
console.step("Installing dependencies...");
console.success("Imported.");
```

Results go to stdout. `line` writes a plain line, and `new_line` writes a blank one:

```rust
console.line("Import complete.");
console.new_line();
console.line("Next steps...");
```

`table` also writes to stdout, and wraps to the terminal's width. The header and each row are arrays of the same length:

```rust
let users = User::all().await?;

console.table(["Name", "Email"], users.iter().map(|user| [&user.name, &user.email]));
```

To show a titled message on stderr, such as the next steps after an install, use `note`:

```rust
console.note("Next steps", "Review your configuration, then run the import.");
```

<a name="styled-text"></a>
### Styled text

To color part of a line, write it with `markup`. Tags take `fg`, `bg`, and `options`, separated by semicolons, and `</>` closes a tag:

```rust
use laravel::console::escape_markup;

console.markup("<fg=black;bg=cyan> Notice </> <fg=emerald-400;options=bold>Ready</>");

let name = console.ask("What is your name?").await?;

console.markup(format!("<fg=sky-400>Hello, {}.</>", escape_markup(&name)));
```

Colors may be ANSI names such as `red`, Tailwind CSS shades such as `emerald-400`, or hex values such as `#ff8800`. Wrap text you didn't write, such as the answer above, in `escape_markup`, so a `<` in it isn't read as a tag.

<a name="quiet-and-verbose-output"></a>
### Quiet and verbose output

Every command accepts the global `--quiet` (`-q`) and `--verbose` (`-v`) options. You may repeat `-v` up to three times for more detail:

```shell
cargo run -- users:import -v
cargo run -- users:import -vvv
cargo run -- users:import --quiet
```

Write detail lines with `verbose`, `very_verbose`, and `debug`. Each one shows only at its level or higher:

```rust
console.info("Importing users...");
console.verbose("Reading users.csv");
console.very_verbose("Checking each user record");
console.debug("Using the CSV importer");
```

| Option | Shows |
| --- | --- |
| `-q`, `--quiet` | `console.error` and command failures |
| None | Ordinary messages, results, and progress |
| `-v` | Also `verbose` lines |
| `-vv` | Also `very_verbose` lines |
| `-vvv` | Also `debug` lines |

When a detail is expensive to produce, check the level first:

```rust
if console.is_verbose() {
    let count = User::query().count().await?;

    console.verbose(format!("{count} users before the import"));
}
```

`is_very_verbose`, `is_debug`, and `is_quiet` check the other levels.

<a name="prompting-for-input"></a>
## Prompting for input

Some commands need answers from the person running them, such as the name and email of a user to create. `ask` asks a question, `password` asks for hidden input, and `confirm` asks a yes-or-no question:

```rust
use laravel::console::{Console, command};
use laravel::model::create;

use crate::models::User;

/// Create a user.
#[command("user:create")]
pub async fn create_user(console: &mut Console) -> laravel::Result<()> {
    let name = console.ask("What is the user's name?").required(true).await?;
    let email = console.ask("What is their email address?").required(true).await?;
    let password = console.password("Choose a password").required(true).await?;

    if !console.confirm("Create the user?").default(true).await? {
        return Ok(());
    }

    create!(User { name: &name, email: &email, password: &password }).await?;

    console.success("User created.");

    Ok(())
}
```

`ask` and `password` return a `String`, and `confirm` returns a `bool`. A prompt may have a `default`, which the user accepts by pressing Enter:

```rust
let queue = console.ask("Which queue?").default("default").await?;
```

When the user presses Ctrl+C, the prompt returns `PromptError::Cancelled`. If you pass that error on with `?`, the command exits with status `130` without reporting a failure.

<a name="validating-answers"></a>
### Validating answers

`required(true)` rejects an empty answer. For other checks, add a `validate` callback that returns an error message to show the user:

```rust
let email = console.ask("What is their email address?")
    .placeholder("you@example.com")
    .required(true)
    .validate(|email: &String| {
        if email.contains('@') { Ok(()) } else { Err("Enter an email address.") }
    })
    .await?;

let password = console.password("Choose a password")
    .required(true)
    .validate(|password: &String| {
        if password.len() >= 8 { Ok(()) } else { Err("Use at least eight characters.") }
    })
    .await?;
```

On a terminal, the user corrects the answer and tries again. The callback can't be async, so load anything it checks against, such as the emails already taken, before you ask. `placeholder` shows a hint in the empty field without making it the default.

<a name="menus"></a>
### Menus

`choice` shows a menu that the user picks from with the arrow keys, and `multiselect` lets them pick several with the space bar. With string options, `choice` returns a `String` and `multiselect` returns a `Vec<String>`:

```rust
let queue = console.choice("Which queue?", ["default", "high"]).default("default").await?;

let roles = console.multiselect("Which roles?", ["admin", "editor", "viewer"])
    .default(["editor"])
    .await?;
```

A default is one of the options, not an index. Add `.searchable()` to either menu to filter the options as the user types, and `.required(true)` to require at least one selection from a `multiselect`.

When an option's label should differ from the value you get back, pass `Choice` options. Each one may also carry a hint. A `Choice` keeps its value's type, so a menu may return your own enum:

```rust
use laravel::console::Choice;

#[derive(Clone, Debug, PartialEq, Eq)]
enum Environment {
    Production,
    Staging,
}

let environment = console.choice("Which environment?", [
    Choice::new(Environment::Production, "Production").hint("Live customer traffic"),
    Choice::new(Environment::Staging, "Staging").hint("Testing environment"),
])
    .default(Environment::Staging)
    .await?;
```

Defaults, validation, and test answers all use the values, never the labels.

<a name="autocomplete-and-multiline-answers"></a>
### Autocomplete and multiline answers

`ask` may suggest answers as the user types, from a list or from a closure that receives what they've typed so far:

```rust
let language = console.ask("Which language?")
    .autocomplete(["Rust", "Go", "TypeScript"])
    .await?;

let emails = User::query().pluck(User::email).await?;

let email = console.ask("Which user?")
    .autocomplete(move |input: &str| {
        emails.iter().filter(|email| email.starts_with(input)).cloned().collect()
    })
    .await?;
```

Suggestions don't restrict the answer, so add validation if the answer must be one of them. The closure runs on every keystroke, so keep it fast.

For a longer answer, add `multiline`. Enter inserts a newline, then **Escape** previews the answer and **Enter** submits it:

```rust
let description = console.ask("Describe your project").multiline().await?;
```

<a name="running-unattended"></a>
### Running unattended

When a deploy script or a cron job runs your command, no one is there to answer its prompts. Pass `--no-interaction`, or `-n`, to answer every prompt with its default. The console does the same when no one is at a terminal. Every prompt needs a `.default(..)` in this mode, including confirmations. Otherwise, the command fails with `PromptError::NonInteractive`.

Quiet mode doesn't skip prompts, so pass both options for unattended runs:

```shell
cargo run -- user:create --quiet --no-interaction
```

<a name="showing-progress"></a>
## Showing progress

When a command works through thousands of rows, a progress bar tells the person running it how far along it is. Show a progress bar when you know how much work is left, or a spinner when you don't. This command deletes every unpublished draft, advancing the bar after each one:

```rust
use laravel::console::{Console, command};

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<()> {
    let drafts = Post::query().filter(Post::published_at.is_null()).get().await?;
    let mut progress = console.progress(drafts.len() as u64, "Deleting drafts...")?;

    for draft in drafts {
        draft.delete().await?;
        progress.advance(1);
    }

    progress.finish("Drafts deleted.")?;

    Ok(())
}
```

A spinner works the same way, without a total:

```rust
let spinner = console.spinner("Loading users...")?;

let users = User::all().await?;

spinner.finish("Users loaded.")?;
```

`message` changes a display's label, and `hint` shows subdued text below it. End a display with `finish`, `cancel`, or `fail`. These change only what's shown. To set the exit status, return a status or an error from your command.

A progress display borrows the console until it ends, so ask your prompts before you start one.

<a name="processing-collections"></a>
### Processing collections

`progress_each` runs a callback for each item in a collection, and advances the bar after each one. It returns the callbacks' results, in order. This loop does the same work as `posts:prune` above:

```rust
let drafts = Post::query().filter(Post::published_at.is_null()).get().await?;

console.progress_each("Deleting drafts", drafts, async |draft, mut progress| {
    progress.message(format!("Deleting {}", draft.title));

    draft.delete().await
}).await?;
```

The collection must know its length, such as a `Vec`, an array, or a range. The first error stops the loop, and `progress_each` returns it.

<a name="running-work-with-a-spinner"></a>
### Running work with a spinner

`spin` shows a spinner while an async closure runs, and returns the closure's result:

```rust
let users = console.spin("Loading users...", async || User::all().await).await?;
```

If the closure fails, the spinner shows the failure, and `spin` returns the error.

To show several bars and spinners at once, under one heading, use `progress_group`.

<a name="handling-signals"></a>
## Handling signals

The operating system sends your command a signal when someone presses Ctrl+C, or when a process manager asks it to stop with `SIGTERM`. By default, the command stops at once. To finish the current piece of work first, `trap` the signal and stop when the work is done. This version of `posts:prune` deletes drafts a page at a time, and stops after the page it's on:

```rust
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use laravel::console::{Console, Signal, command};
use laravel::stream::TryStreamExt;

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<u8> {
    let stopping = Arc::new(AtomicBool::new(false));
    let stop = Arc::clone(&stopping);

    console.trap([Signal::Interrupt, Signal::Terminate], move |_| stop.store(true, Ordering::Relaxed))?;

    let mut pages = Post::query().filter(Post::published_at.is_null()).chunk_by_id(100);

    while let Some(drafts) = pages.try_next().await? {
        for draft in drafts {
            draft.delete().await?;
        }

        if stopping.load(Ordering::Relaxed) {
            console.info("Stopped. Run the command again to delete the rest.");

            return Ok(130);
        }
    }

    Ok(0)
}
```

The callback runs on the command's task while the command awaits, so keep it short: set a flag, and do the cleanup in the command. A trapped signal doesn't stop the command or set its exit status. This command returns `Ok(130)` when it stops early, the status a shell gives a command that Ctrl+C stops, so a script that runs it can tell the drafts aren't all deleted.

`Signal::Interrupt` is Ctrl+C on every platform. On Unix, you may also trap `Terminate`, `Hangup`, `Quit`, `User1`, and `User2`.

To stop waiting on a single piece of work instead, `select!` on `console.shutdown()`, which completes on Ctrl+C or `SIGTERM`.

<a name="long-running-commands"></a>
### Long-running commands

Some commands never finish on their own. A command that fetches your feeds every five minutes runs until you stop it, as `serve` and `queue:work` do. Laravel runs every command inside a `command` [span](logging.md#command-context) that lasts as long as the command does. Under a command that never ends, the span stays open for the life of the process, and everything the command does becomes part of one [trace](tracing.md) that never finishes. Add `long_running` to the attribute and the command runs without the span:

```rust
use laravel::console::command;
use laravel::prelude::*;
use laravel::task;

use crate::feeds;

/// Fetch new posts from every feed until stopped.
#[command("feeds:watch", long_running)]
pub async fn watch_feeds() -> laravel::Result<()> {
    loop {
        feeds::refresh().await?;

        task::sleep(5.minutes()).await;
    }
}
```

On a [command struct](#command-structs), write `#[laravel::console::command(long_running)]` on the impl.

<a name="background-work"></a>
## Background work

A command, or a [scheduled callback](scheduling.md), may start [background work](tasks.md#managed-background-work) with `task::background` or `event::dispatch_background`, as a handler does. When the command finishes, the application waits for that work before the process exits. This `posts:announce` command tells a webhook about a post in the background, so the command reports back right away:

```rust
use laravel::console::{Console, command};
use laravel::http::client;
use laravel::task;
use serde_json::json;

use crate::models::Post;

/// Announce a published post to the newsletter service.
#[command("posts:announce")]
pub async fn announce_post(id: i64, console: &mut Console) -> laravel::Result<()> {
    let post = Post::find_or_fail(id).await?;
    let title = post.title.clone();

    task::background(async move {
        client::post("https://example.com/webhooks/announcements")
            .json(json!({ "post_id": post.id, "title": post.title }))
            .ensure_successful()
            .await?;

        Ok(())
    })?;

    console.success(format!("Announcing `{title}`."));

    Ok(())
}
```

The wait lasts up to `SERVER_SHUTDOWN_TIMEOUT`, 20 seconds by default, and Ctrl+C or `SIGTERM` cuts it short. Background failures go to your [exception handler](errors.md#reporting-errors), but don't change the command's exit status.

<a name="testing-commands"></a>
## Testing commands

To run a command in a test, call `command` with the command line, as you'd type it after `cargo run --`:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

use app::models::{Post, User};

#[laravel::test]
async fn it_publishes_a_post(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;
    let post = create!(Post { title: "My first post", user: &user }).await?;

    app.command(&format!("posts:publish {}", post.id))
        .await
        .assert_successful()
        .assert_error_output_contains("published.");

    Ok(())
}
```

The command runs in the test's process, and the result captures stdout and stderr separately. `line` and tables go to stdout, so check them with `assert_output_contains`. Messages, notes, and progress go to stderr, so check them with `assert_error_output_contains`. `assert_exit_code` and `assert_failed` check the exit status.

The test splits the command line as a shell would, without running one. To pass exact arguments, use `command_args(["posts:publish", "42", "--force"])`.

To answer prompts, script the answers before you await the command. The answers must match the questions, in the order the command asks them:

```rust
#[laravel::test]
async fn it_creates_a_user(app: Application) {
    app.command("user:create")
        .expects_question("What is the user's name?", "Taylor")
        .expects_question("What is their email address?", "taylor@laravel.com")
        .expects_password("Choose a password", "secret-password")
        .expects_confirmation("Create the user?", true)
        .await
        .assert_successful();
}
```

Use `expects_choice` and `expects_multiselect` for menus, with the menu's values, such as `Environment::Staging`. Once you script one answer, script them all. The test fails on an unanswered expectation, a prompt you didn't expect, or an answer that fails validation. Without any scripted answers, each prompt uses its default.

To test a trap, send a simulated signal with `sends_signal`:

```rust
use laravel::console::Signal;

app.command("posts:prune")
    .sends_signal(Signal::Interrupt)
    .await
    .assert_successful();
```

Tests don't wait for a command's [background work](#background-work).

> [!WARNING]
> Commands do their real work in tests. `key:generate` without `--show` writes the `.env` file in the working directory, for example. `serve` can't run in a test, so test your routes with [HTTP tests](testing.md#making-requests) instead.
