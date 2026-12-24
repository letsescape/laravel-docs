# Console

- [Introduction](#introduction)
- [Writing commands](#writing-commands)
    - [Arguments and options](#arguments-and-options)
    - [Exit status](#exit-status)
    - [Command structs](#command-structs)
    - [Isolatable commands](#isolatable-commands)
- [Registering commands](#registering-commands)
- [Writing output](#writing-output)
    - [Styled text](#styled-text)
    - [Quiet and verbose output](#quiet-and-verbose-output)
- [Prompting for input](#prompting-for-input)
    - [Validating answers](#validating-answers)
    - [Menus](#menus)
    - [Searching](#searching)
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

Not every task in your application begins with an HTTP request. You may need to import a CSV file nightly, prune stale drafts, or repair data in production. Console commands handle these tasks directly from your application's binary, with full access to your configuration, services, and models.

Running your application binary with no command starts the HTTP server. Passing a command name executes that command instead. While you develop, run commands through the [Laravel CLI](installation.md#installing-the-laravel-cli), which compiles your application and then runs the command you name. It shows the compiler's output only when the build fails:

```shell
laravel serve                # serve the application
laravel route:list           # run a command
laravel list                 # list every command
laravel help route:list      # show a command's help
```

In production, you run the binary you built with the same arguments (`./app migrate --force`).

Every command boots your application and executes inside an [application context](context.md), so `config`, `resolve`, URL helpers, and your [log channels](logging.md) work as they do in HTTP handlers. Because there is no incoming HTTP request, session and request helpers are not available.

<a name="writing-commands"></a>
## Writing commands

Beyond the built-in commands, you can write your own. New applications place each command in its own file under `src/console/`. Define a command by annotating an async function with `#[command]` and its name. Its parameters define the command's input, parsed into typed values by [clap](https://docs.rs/clap/latest/clap/_derive/). For example, this command publishes a draft post:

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

The function's doc comment becomes the description shown in `list` and `--help`, and each argument's doc comment documents that argument. Laravel [discovers command functions](#registering-commands) automatically, so you can run the command immediately:

```shell
laravel posts:publish 42 --force
laravel posts:publish --help
```

In addition to CLI arguments, a command may accept `&mut Console` for output and prompts, [services](container.md) via `Inject<T>`, [config sections](configuration.md#your-own-config-sections) via `Section<T>`, and `&Application`, in any order. These injected parameters are excluded from command-line parsing. For example, the included `inspire` command takes `Inject<Inspiring>` to retrieve its quotes.

<a name="arguments-and-options"></a>
### Arguments and options

A plain parameter like `id` above defines a positional argument. `#[arg(..)]` supports any of clap's [argument attributes](https://docs.rs/clap/latest/clap/_derive/#arg-attributes), including `long` for named options, `short` for single-letter flags, and `default_value_t` for default values. This version of `posts:publish` accepts multiple IDs and a `--min-votes` option:

```rust
use laravel::console::{Console, command};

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

Clap converts snake-case parameter names into kebab-case flags:

```shell
laravel posts:publish 3 7 12 -f --min-votes=10
```

Each parameter's Rust type determines how clap parses it:

| Type | Command-line behavior |
| --- | --- |
| `i64`, `String`, `PathBuf`, and other parsed types | Required value. |
| `Option<T>` | Optional value. |
| `bool` with `#[arg(long)]` | Boolean switch (`--force`). |
| `Vec<T>` | Repeated value (`--tag rust --tag laravel`). |
| Enum deriving `clap::ValueEnum` with `#[arg(value_enum)]` | One of the enum's variants, listed in `--help`. |
| Struct deriving `clap::Args` with `#[command(flatten)]` | Shared group of options reused across commands. |

Command-level attributes, like aliases, follow the command name. Any of clap's [command attributes](https://docs.rs/clap/latest/clap/_derive/#command-attributes) are supported:

```rust
#[command("posts:publish", visible_alias = "publish")]
```

To derive clap traits, import `clap` from `laravel::console` rather than adding a separate `clap` dependency to your `Cargo.toml`.

<a name="exit-status"></a>
### Exit status

A command returning `()` or `Ok(())` exits with status `0`. To return a specific exit code, return `u8` or `laravel::Result<u8>`. For example, this command exits with status `1` if the post is already published:

```rust
use laravel::console::{Console, command};
use laravel::model::update;

use crate::models::Post;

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

If a command returns `Err` or panics, Laravel prints the error to stderr, reports it through your [error handler](errors.md#reporting-errors), and exits with status `1`. In the example above, `find_or_fail` returns an error when the post does not exist, so propagating it with `?` handles missing records cleanly.

<a name="command-structs"></a>
### Command structs

If you prefer organizing a command's input in a struct, derive `clap::Parser` on the struct and place `#[laravel::console::command]` on the `impl` block containing its `handle` method. The struct's fields define the CLI arguments, and `handle` accepts the same injected parameters as a command function:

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

Unlike command functions, command structs must be [registered explicitly](#registering-commands).

<a name="isolatable-commands"></a>
### Isolatable commands

Sometimes you may want to ensure that only one instance of a command can run at a time. To opt a command into isolation, add `isolatable` to the `#[command]` attribute on a command function or a command struct's `impl` block:

```rust
use laravel::console::command;

#[command("posts:publish", isolatable)]
async fn publish_posts() {
    // ...
}
```

> [!WARNING]
> To coordinate locks across separate processes or servers, configure a shared cache store like `database` or `redis` as your application's default cache driver. The default `memory` store only coordinates runs within a single process.

Marking a command as `isolatable` automatically adds an `--isolated` option to the command without you having to declare it yourself. When you run the command with `--isolated`, Laravel tries to acquire an [atomic lock](cache.md#atomic-locks) using your application's default cache store:

```shell
laravel posts:publish --isolated
```

If another instance of the command is already running, Laravel prints `The [posts:publish] command is already running.` and skips executing the handler. Without the `--isolated` flag, the command runs normally without checking or acquiring the lock.

If you want a command to always acquire the lock on every run without callers needing to pass `--isolated`, use `isolated` instead of `isolatable`:

```rust
use laravel::console::command;

#[command("posts:publish", isolated)]
async fn publish_posts() {
    // ...
}
```

<a name="customizing-the-exit-code"></a>
#### Customizing the exit code

By default, when an isolated command is skipped because another instance is already running, it still exits with status code `0` (success). If a script or monitoring job needs to know that the command was skipped, you can pass a custom exit code (between `0` and `255`) to the `--isolated` option:

```shell
laravel posts:publish --isolated=12
```

<a name="lock-id"></a>
#### Lock ID

By default, Laravel keys the lock on the command's name, so only one instance of the command can run at a time regardless of its arguments. Sometimes you may want to allow concurrent runs for different inputs, such as letting two different teams run `users:import` at the same time while still preventing duplicate imports for the same team.

On a command struct, define an `isolatable_id` method returning a value that scopes the lock (any type implementing `Display`):

```rust
use laravel::console::clap;

#[derive(clap::Parser)]
#[command(name = "users:import")]
struct ImportUsers {
    team: u64,
}

#[laravel::console::command(isolated)]
impl ImportUsers {
    fn isolatable_id(&self) -> u64 {
        self.team
    }

    async fn handle(self) {
        // ...
    }
}
```

<a name="lock-expiration"></a>
#### Lock expiration

Laravel automatically releases the lock as soon as your command finishes, even if it returns an error. If the process is killed or interrupted before it can release the lock, the lock expires automatically after one hour.

For a command that runs every few minutes, an hour is a long time to stay blocked after a crash. To change that fallback expiration, add `isolated_for` to the `#[command]` attribute. Choose a duration longer than the command's expected runtime, since another instance can start once the lock expires:

```rust
use laravel::console::command;

#[command("feeds:sync", isolated, isolated_for = 10.minutes())]
async fn sync_feeds() {
    // ...
}
```

If the expiration depends on the command's arguments, define an `isolated_for` method on a [command struct](#command-structs) instead. For example, you may give a full import more time than an incremental one:

```rust
use laravel::console::clap;
use laravel::time::{Span, ToSpan};

#[derive(clap::Parser)]
#[command(name = "users:import")]
struct ImportUsers {
    #[arg(long)]
    full: bool,
}

#[laravel::console::command(isolated)]
impl ImportUsers {
    fn isolated_for(&self) -> Span {
        if self.full { 2.hours() } else { 15.minutes() }
    }

    async fn handle(self) {
        // ...
    }
}
```

<a name="registering-commands"></a>
## Registering commands

Laravel automatically discovers and registers every `#[command]` function in your application's `app` crate, regardless of which module it lives in, as long as the module is declared with `mod`.

Register [command structs](#command-structs) in `src/app.rs` using `commands.add`:

```rust
Application::configure()
    .with_commands(|commands, _config| {
        commands.add::<PublishPost>();
    })
```

Registering a command with the same name replaces the previous definition, allowing your application to override package or framework commands. Packages register their commands through their [service provider](packages.md#commands).

To run console commands on a recurring schedule, configure them in the [task scheduler](scheduling.md).

<a name="writing-output"></a>
## Writing output

Commands write status messages and primary output to separate streams so piped output stays clean. Status messages go to stderr with colored markers:

```rust
console.info("Importing users...");
console.warn("Skipping a duplicate.");
console.error("Could not read users.csv.");
console.step("Installing dependencies...");
console.success("Imported.");
```

Primary output goes to stdout. Use `line` to print a plain line and `new_line` to print a blank line:

```rust
console.line("Import complete.");
console.new_line();
console.line("Next steps...");
```

`table` also writes to stdout and wraps cells to fit the terminal width. Pass a header array and rows of matching length:

```rust
let users = User::all().await?;

console.table(
    ["Name", "Email"],
    users.iter().map(|user| [&user.name, &user.email]),
);
```

To display a titled message block on stderr (post-install instructions, for example), use `note`:

```rust
console.note("Next steps", "Review your configuration, then run the import.");
```

<a name="styled-text"></a>
### Styled text

To style parts of a line, use `markup`. Tags accept `fg`, `bg`, and `options` separated by semicolons, and `</>` closes the tag:

```rust
use laravel::console::escape_markup;

console.markup(
    "<fg=black;bg=cyan> Notice </> <fg=emerald-400;options=bold>Ready</>",
);

let name = console.ask("What is your name?").await?;

console.markup(format!(
    "<fg=sky-400>Hello, {}.</>",
    escape_markup(&name),
));
```

Colors accept ANSI names (`red`), [Tailwind CSS colors](https://tailwindcss.com/docs/colors) (`emerald-400`), or hex codes (`#ff8800`). Always wrap untrusted or user-supplied text with `escape_markup` so `<` characters are not parsed as tags.

<a name="quiet-and-verbose-output"></a>
### Quiet and verbose output

Every command supports the global `--quiet` (`-q`) and `--verbose` (`-v`) flags. Repeat `-v` up to three times to increase detail:

```shell
laravel users:import -v
laravel users:import -vvv
laravel users:import --quiet
```

Write verbosity-gated messages using `verbose`, `very_verbose`, and `debug`. Each line prints only when the user passes that verbosity level or higher:

```rust
console.info("Importing users...");
console.verbose("Reading users.csv");
console.very_verbose("Checking each user record");
console.debug("Using the CSV importer");
```

| Flag | Output shown |
| --- | --- |
| `-q`, `--quiet` | `console.error` and command failures only. |
| None | Standard messages, output, and progress displays. |
| `-v` | Adds `verbose` lines. |
| `-vv` | Adds `very_verbose` lines. |
| `-vvv` | Adds `debug` lines. |

When computing diagnostic output is expensive, check the verbosity level before doing the work:

```rust
if console.is_verbose() {
    let count = User::query().count().await?;

    console.verbose(format!("{count} users before the import"));
}
```

Use `is_very_verbose`, `is_debug`, and `is_quiet` to check the other levels.

<a name="prompting-for-input"></a>
## Prompting for input

When a command needs interactive input from the person running it, such as the name and email of a new user, use `ask` for text, `password` for hidden input, and `confirm` for yes-or-no questions:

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

    create!(User {
        name: &name,
        email: &email,
        password: &password,
    })
    .await?;

    console.success("User created.");

    Ok(())
}
```

`ask` and `password` return a `String`, while `confirm` returns a `bool`. You may provide a `default` that the user can accept by pressing Enter:

```rust
let queue = console.ask("Which queue?").default("default").await?;
```

If the user presses Ctrl+C during a prompt, Laravel returns `PromptError::Cancelled`. Propagating it with `?` exits the command with status `130` without reporting an error.

For destructive commands that should pause before running in production, call `confirm_to_proceed` with your command's `--force` flag. When `APP_ENV` is `production` and `force` is `false`, Laravel warns that the application is in production and asks for confirmation with a default of no, returning `false` after printing `"Command cancelled."` if the user declines:

```rust
if !console.confirm_to_proceed(force).await? {
    return Ok(1);
}
```

<a name="validating-answers"></a>
### Validating answers

Passing `.required(true)` rejects empty answers. For custom validation rules, attach a `validate` closure that returns an error message when the input is invalid:

```rust
let email = console
    .ask("What is their email address?")
    .placeholder("you@example.com")
    .required(true)
    .validate(|email: &String| {
        if email.contains('@') {
            Ok(())
        } else {
            Err("Enter an email address.")
        }
    })
    .await?;

let password = console
    .password("Choose a password")
    .required(true)
    .validate(|password: &String| {
        if password.len() >= 8 {
            Ok(())
        } else {
            Err("Use at least eight characters.")
        }
    })
    .await?;
```

In an interactive terminal, validation errors re-prompt the user until they provide a valid answer. Because `validate` is synchronous, load any data it needs (existing emails, for example) before displaying the prompt. `placeholder` renders dimmed hint text in an empty input without setting a default value.

<a name="menus"></a>
### Menus

Use `choice` to present a single-select menu navigated with arrow keys, and `multiselect` to allow toggling multiple options with the space bar. When given string options, `choice` returns a `String` and `multiselect` returns a `Vec<String>`:

```rust
let queue = console
    .choice("Which queue?", ["default", "high"])
    .default("default")
    .await?;

let roles = console
    .multiselect("Which roles?", ["admin", "editor", "viewer"])
    .default(["editor"])
    .await?;
```

Defaults match an option's value rather than its index. Chain `.searchable()` on either menu to let users filter options by typing, and `.required(true)` on `multiselect` to require at least one selection. To pick from a large table without loading every row up front, use a [search prompt](#searching) instead.

When you want an option's display label to differ from its returned value, pass `Choice` items. Each `Choice` can also include a hint and preserves your value's Rust type, like an enum:

```rust
use laravel::console::Choice;

#[derive(Clone, Debug, PartialEq, Eq)]
enum Environment {
    Production,
    Staging,
}

let environment = console
    .choice(
        "Which environment?",
        [
            Choice::new(Environment::Production, "Production")
                .hint("Live customer traffic"),
            Choice::new(Environment::Staging, "Staging")
                .hint("Testing environment"),
        ],
    )
    .default(Environment::Staging)
    .await?;
```

Defaults, validation callbacks, and scripted test answers all operate on the underlying choice values rather than their display labels.

<a name="searching"></a>
### Searching

A `searchable` menu filters options you've already loaded into memory, which isn't practical when picking from a large table. Instead, use `search` to query matching options as the user types. Laravel calls your closure with the current search text (starting with an empty string when the prompt opens) and displays the `Choice` items you return:

```rust
use laravel::console::Choice;

let user_id = console
    .search("Which user?", |query: String| async move {
        let users = User::query()
            .filter(User::name.contains(&query))
            .limit(10)
            .get()
            .await?;

        Ok(users.into_iter().map(|user| Choice::new(user.id, user.name)))
    })
    .placeholder("Search by name")
    .await?;
```

Laravel waits for each query to finish before redrawing the list, so keep the query fast and limit the number of rows returned. If your closure returns an error, the prompt fails with `PromptError::Search`.

You may also chain `.validate(...)` to check the chosen value before the prompt accepts it:

```rust
let user_id = console
    .search("Which user?", search_users)
    .validate(|&id| {
        if id == 1 {
            Err("That user is protected.")
        } else {
            Ok(())
        }
    })
    .await?;
```

Because a search prompt can't define a default value, it fails with `PromptError::NonInteractive` when the command [runs unattended](#running-unattended). Accept the value as a command argument as well, and only prompt when the caller omits it.

<a name="autocomplete-and-multiline-answers"></a>
### Autocomplete and multiline answers

`ask` can suggest completions as the user types, using either a static list or a closure that receives the current input:

```rust
let language = console
    .ask("Which language?")
    .autocomplete(["Rust", "Go", "TypeScript"])
    .await?;

let emails = User::query().pluck(User::email).await?;

let email = console
    .ask("Which user?")
    .autocomplete(move |input: &str| {
        emails
            .iter()
            .filter(|email| email.starts_with(input))
            .cloned()
            .collect()
    })
    .await?;
```

Autocomplete suggestions do not restrict what the user may enter, so add `.validate(..)` if the input must match a known option. Keep autocomplete closures fast since they run on every keystroke.

For longer responses, chain `.multiline()`. Pressing Enter inserts a newline; pressing **Escape** previews the text and **Enter** submits it:

```rust
let description = console.ask("Describe your project").multiline().await?;
```

<a name="running-unattended"></a>
### Running unattended

When a deploy script or cron job runs your command, nobody is present to answer interactive prompts. Pass `--no-interaction` (`-n`) to automatically answer every prompt with its default value. Laravel also enters non-interactive mode automatically when stdin is not attached to a terminal. Every prompt that runs in non-interactive mode (including confirmations) needs a `.default(..)`, or the command fails with `PromptError::NonInteractive`. Because `search` prompts can't have a default, skip them when the caller supplies the value on the command line.

Because `--quiet` does not disable prompts on its own, pass both flags for fully unattended runs:

```shell
laravel user:create --quiet --no-interaction
```

<a name="showing-progress"></a>
## Showing progress

When a command processes thousands of records, displaying a progress bar shows how far along the work is. Use a progress bar when you know the total number of items, or a spinner when the total is unknown. For example, this command deletes unpublished drafts while advancing a progress bar:

```rust
use laravel::console::{Console, command};

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<()> {
    let drafts = Post::query()
        .filter(Post::published_at.is_null())
        .get()
        .await?;

    let mut progress = console.progress(drafts.len() as u64, "Deleting drafts...")?;

    for draft in drafts {
        draft.delete().await?;
        progress.advance(1);
    }

    progress.finish("Drafts deleted.")?;

    Ok(())
}
```

A spinner follows the same lifecycle without a total count:

```rust
let spinner = console.spinner("Loading users...")?;

let users = User::all().await?;

spinner.finish("Users loaded.")?;
```

Call `message` to update the display's label and `hint` to render dimmed text underneath it. End any progress bar or spinner with `finish`, `cancel`, or `fail`. These methods only update the visual display; return an exit code or error from your command to control its exit status.

Because a progress display holds a mutable borrow of `Console` until finished, complete any interactive prompts before starting one.

<a name="processing-collections"></a>
### Processing collections

`progress_each` iterates over a collection, runs an async closure for each item, and advances the progress bar automatically, returning the collected outputs in order. Here is `posts:prune` written with `progress_each`:

```rust
let drafts = Post::query()
    .filter(Post::published_at.is_null())
    .get()
    .await?;

console
    .progress_each("Deleting drafts", drafts, async |draft, mut progress| {
        progress.message(format!("Deleting {}", draft.title));

        draft.delete().await
    })
    .await?;
```

The collection must have a known length (a `Vec`, array, or range). If any iteration returns an error, `progress_each` stops immediately and returns that error.

<a name="running-work-with-a-spinner"></a>
### Running work with a spinner

Use `spin` to show a spinner while an async closure executes and return its output:

```rust
let users = console
    .spin("Loading users...", async || User::all().await)
    .await?;
```

If the closure returns an error, the spinner marks itself as failed and `spin` propagates the error.

To render multiple progress bars and spinners together under a shared heading, use `progress_group`.

<a name="handling-signals"></a>
## Handling signals

The operating system sends your command a signal when someone presses Ctrl+C or when a process manager sends `SIGTERM`. By default, the command terminates immediately. To finish the current unit of work before exiting, call `console.trap_shutdown` and check `is_requested` at a safe checkpoint. For example, this command deletes drafts in pages and stops after finishing the current page:

```rust
use laravel::console::{Console, command};
use laravel::stream::TryStreamExt;

use crate::models::Post;

/// Delete every unpublished draft.
#[command("posts:prune")]
pub async fn prune_drafts(console: &mut Console) -> laravel::Result<u8> {
    let shutdown = console.trap_shutdown()?;

    let mut pages = Post::query()
        .filter(Post::published_at.is_null())
        .chunk_by_id(100);

    while let Some(drafts) = pages.try_next().await? {
        for draft in drafts {
            draft.delete().await?;
        }

        if shutdown.is_requested() {
            console.info("Stopped. Run the command again to delete the rest.");

            return Ok(130);
        }
    }

    Ok(0)
}
```

`trap_shutdown` traps Ctrl+C (`Signal::Interrupt`) on all platforms and `SIGTERM` (`Signal::Terminate`) on Unix. Trapping a signal does not exit the command or change its exit status. Returning `Ok(130)` when interrupted follows the standard shell convention for Ctrl+C so calling scripts know the work did not finish.

The `Shutdown` handle returned by `trap_shutdown` is `Clone` and provides `wait`, so you can race an async operation against shutdown using `task::select!`:

```rust
use laravel::task;

task::select! {
    result = sync_feeds() => result?,
    _ = shutdown.wait() => {
        console.info("Shutting down...");
    }
}
```

To handle other signals, such as `Signal::Hangup` to reload configuration on Unix, register a callback with `console.trap`. Signal callbacks execute on the command's task while it awaits, so keep them brief and handle cleanup in your main loop:

```rust
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};

use laravel::console::Signal;

let reload = Arc::new(AtomicBool::new(false));
let flag = Arc::clone(&reload);

console.trap(Signal::Hangup, move |_| {
    flag.store(true, Ordering::Relaxed);
})?;
```

`Signal::Interrupt` handles Ctrl+C on all platforms. On Unix, you may also trap `Terminate`, `Hangup`, `Quit`, `User1`, and `User2`.

<a name="long-running-commands"></a>
### Long-running commands

Commands like `serve`, `queue:work`, or a custom feed poller run indefinitely until stopped. By default, Laravel wraps each command in a `command` [span](logging.md#command-context) for its entire lifetime. On a command that never exits, that span stays open forever and groups all work into a single unfinished [trace](tracing.md). Add `long_running` to the attribute so the command runs without an enclosing span:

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

For a [command struct](#command-structs), write `#[laravel::console::command(long_running)]` on the `impl` block.

If a long-running command keeps state in memory that needs periodic upkeep, such as counters you flush to the database, you may enable your application's [ticks](tasks.md#ticks) for that command by adding `with_ticks` (for example, `#[command("feeds:watch", long_running, with_ticks)]`). Inside those ticks, the process host is `Host::Command("feeds:watch")`, and any tick marked with `run_on_shutdown` runs one final time when the command exits.

<a name="background-work"></a>
## Background work

Console commands and [scheduled callbacks](scheduling.md) can start [background work](tasks.md#managed-background-work) with `task::background` or `event::dispatch_background`, like HTTP handlers do. When the command returns, Laravel waits for in-flight background work to finish before exiting. For example, this command announces a post to a webhook in the background:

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

Laravel waits up to `SERVER_SHUTDOWN_TIMEOUT` (20 seconds by default), and Ctrl+C or `SIGTERM` cuts the wait short. Background task failures are sent to your [error handler](errors.md#reporting-errors) without changing the command's exit status.

<a name="testing-commands"></a>
## Testing commands

To test a command, pass the command string (the part after `laravel`) to `app.command`:

```rust
use laravel::model::create;
use laravel::testing::prelude::*;

use app::models::{Post, User};

#[laravel::test]
async fn it_publishes_a_post(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    let post = create!(Post {
        title: "My first post",
        user: &user,
    })
    .await?;

    app.command(&format!("posts:publish {}", post.id))
        .await
        .assert_successful()
        .assert_error_output_contains("published.");

    Ok(())
}
```

The command executes in the test's process, and the returned assertion helper captures stdout and stderr separately. `line` and `table` output go to stdout (`assert_output_contains`), while status messages, notes, and progress go to stderr (`assert_error_output_contains`). Use `assert_output_missing`, `assert_error_output_missing`, and `assert_no_output` to check absent output, and `assert_exit_code` or `assert_failed` to verify exit codes.

`app.command` splits the string using shell-like quoting without invoking a shell. To pass exact argument strings directly, use `app.command_args(["posts:publish", "42", "--force"])`.

To test interactive prompts, script the answers in the order the command asks them before awaiting:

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

Use `expects_choice` and `expects_multiselect` for menus, passing the underlying choice values (like `Environment::Staging`). For search prompts, call `expects_search` with the prompt text, search query, and selected value (for example, `.expects_search("Which user?", "tay", 1)`). Laravel runs your search closure with that query and fails the test if the selected value isn't among the results.

Once you script any answer, you must script every prompt the command asks; the test fails on an unused expectation, an unexpected prompt, or an answer rejected by validation. Without scripted answers, each prompt uses its default.

To test signal traps, send a simulated signal with `sends_signal`:

```rust
use laravel::console::Signal;

app.command("posts:prune")
    .sends_signal(Signal::Interrupt)
    .await
    .assert_successful();
```

Tests do not wait for a command's [background work](#background-work).

> [!WARNING]
> Commands execute their real side effects in tests. For example, running `key:generate` without `--show` modifies `.env` in your working directory. `serve` cannot run inside a test; test your routes with [HTTP tests](testing.md#making-requests) instead.
