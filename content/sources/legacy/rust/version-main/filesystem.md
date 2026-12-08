# File Storage

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The public disk](#the-public-disk)
    - [S3-compatible disks](#s3-compatible-disks)
    - [Read-through disks](#read-through-disks)
- [Obtaining disk instances](#obtaining-disk-instances)
    - [On-demand disks](#on-demand-disks)
- [Retrieving files](#retrieving-files)
    - [Downloading files](#downloading-files)
    - [File URLs](#file-urls)
    - [Temporary URLs](#temporary-urls)
    - [File metadata](#file-metadata)
- [Storing files](#storing-files)
    - [Streaming large files](#streaming-large-files)
    - [Copying and moving files](#copying-and-moving-files)
    - [File uploads](#file-uploads)
- [Deleting files](#deleting-files)
- [Directories](#directories)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Applications store all kinds of files: avatars that users upload, invoices you generate, exports for a nightly report. The `laravel::storage` module gives you one API for files on your server's disk and in S3-compatible object storage, so your code reads and writes a file the same way wherever it lives. Once you enable the `s3` feature, moving from local storage in development to S3 in production takes only a change to your `.env` file.

<a name="configuration"></a>
## Configuration

Files live on named disks. Each disk is a directory on your server or a bucket in S3-compatible storage. `FILESYSTEM_DISK` names the default disk, which the functions in `laravel::storage` use. Laravel defines these disks for you:

| Disk | Keeps files | Who may download them |
| --- | --- | --- |
| `local` | In `storage/app/private`. This is the default disk | Your handlers, and anyone with a [temporary URL](#temporary-urls) |
| `public` | In `storage/app/public` | Anyone, from `/storage` |
| `s3` | In the bucket that the `AWS_*` variables configure | Whoever your bucket's policy allows |

Your application's `src/config/filesystems.rs` file returns its disks, and you may add disks of your own there. A local disk's root is relative to your application's base path:

```rust
// src/config/filesystems.rs
use laravel::config::filesystems::{Filesystems, LocalDisk};
use laravel::config::{self, Env};

#[config::section]
fn filesystems(env: &Env) -> Filesystems {
    let mut filesystems = Filesystems::from_env(env);

    filesystems.add_disk("documents", LocalDisk::new("storage/app/documents"));

    filesystems
}
```

<a name="the-public-disk"></a>
### The public disk

The `public` disk is for files that anyone may download, such as avatars. Your application serves its files at `/storage`, so a file stored at `avatars/1.png` is at `https://example.com/storage/avatars/1.png`. You don't need to create a symbolic link.

A local disk that you add isn't served at all until you give it a mount, the URL path that serves its files. With a mount alone, only [temporary URLs](#temporary-urls) can download its files. Add `public()` to let anyone download them:

```rust
filesystems.add_disk("images", LocalDisk::new("storage/app/images").mount("/images").public());

filesystems.add_disk("documents", LocalDisk::new("storage/app/documents").mount("/documents"));
```

If one of your routes uses the same path as a mount, the route wins.

<a name="s3-compatible-disks"></a>
### S3-compatible disks

To store files in Amazon S3, enable Laravel's `s3` feature in your `Cargo.toml`:

```toml
[dependencies]
laravel-rust = { path = "../rust-framework", features = ["s3"] }
```

Then fill in the `AWS_*` variables in your `.env` file. Without the access keys, the disk uses the AWS SDK's default credentials, such as the IAM role of the server it runs on:

```ini
FILESYSTEM_DISK=s3

AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your-bucket
```

The `s3` disk also works with other S3-compatible services, such as Cloudflare R2, DigitalOcean Spaces, and MinIO. Set `AWS_ENDPOINT` to the service's endpoint. MinIO and some other services also need `AWS_USE_PATH_STYLE_ENDPOINT`:

```ini
AWS_ENDPOINT=https://objects.example.com
AWS_USE_PATH_STYLE_ENDPOINT=true
AWS_URL=https://cdn.example.com
```

`AWS_URL` is the start of the disk's [public URLs](#file-urls), such as your CDN's URL. Your bucket's policy decides who may download its files. Laravel never changes a file's permissions, so a public URL to a file in a private bucket doesn't make the file downloadable.

To add another S3 disk, such as a second bucket, add an `S3Disk` in `src/config/filesystems.rs`:

```rust
use laravel::config::filesystems::S3Disk;

let mut documents = S3Disk::new("acme-documents", "eu-west-1");
documents.public_url = Some("https://documents.example.com".into());

filesystems.add_disk("documents", documents);
```

<a name="read-through-disks"></a>
### Read-through disks

When you move your files from one disk to another, such as from local storage to S3, a read-through disk lets your application keep running while the files move. It reads each file from its primary disk, or from its fallback when the primary doesn't have the file. It writes to the primary:

```rust
use laravel::config::filesystems::ReadThroughDisk;

filesystems.add_disk("uploads", ReadThroughDisk::new("s3", "local"));
```

When a read finds a file on the fallback, the disk copies the file to the primary, so the next read finds it there. If that copy fails, the read still returns the file. To fail the read instead, add `throw_on_promotion_failure()`. To leave files on the fallback, add `without_promotion()`.

Deleting a file deletes it from both disks, so an old copy can't come back from the fallback.

<a name="obtaining-disk-instances"></a>
## Obtaining disk instances

The functions in `laravel::storage` use the default disk. This handler writes a report to it:

```rust
use laravel::prelude::*;
use laravel::storage;

pub async fn store() -> laravel::Result<Redirect> {
    storage::put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;

    Ok(Redirect::back())
}
```

To use another disk, pass its name to `storage::disk`. The disk it returns has the same methods:

```rust
storage::disk("s3")?.put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;
```

You may use storage anywhere your application's code runs, such as handlers, commands, and jobs. Paths are relative to the disk's root, so on the `local` disk, `reports/monthly.csv` is `storage/app/private/reports/monthly.csv`. A path that starts with `/` or has a `..` segment fails with `storage::InvalidPath`.

<a name="on-demand-disks"></a>
### On-demand disks

Sometimes you need a disk that your config doesn't define, such as a directory that a console command receives as an argument. Pass its configuration to `storage::build`:

```rust
use laravel::config::filesystems::LocalDisk;
use laravel::storage;

let imports = storage::build(LocalDisk::new("/var/imports"))?;

let orders = imports.get("orders.csv").await?;
```

A disk from `build` has no mount, so it can't generate URLs. It can still send [downloads](#downloading-files).

<a name="retrieving-files"></a>
## Retrieving files

`get` reads a file's contents, and `json` reads a JSON file into any type that implements `Deserialize`:

```rust
use laravel::storage;

let contents = storage::get("reports/monthly.csv").await?;

let settings: serde_json::Value = storage::json("settings.json").await?;
```

`get` and `json` read the whole file into memory, so they refuse a file over 8 MiB with a `storage::TooLarge` error. To read a larger file, raise the limit with `get_with_limit(path, bytes)`, or [stream](#streaming-large-files) the file.

`exists` and `missing` tell you whether a file is there:

```rust
if storage::exists("reports/monthly.csv").await? {
    // ...
}
```

Reading a missing file fails with `storage::NotFound`. When a handler returns that error, the user sees a server error, because a file your application expects is usually one it stored itself. When the request names the file, respond with a `404` instead:

```rust
use laravel::prelude::*;
use laravel::storage::{self, Bytes, NotFound};

pub async fn show(Params(name): Params<String>) -> laravel::Result<Bytes> {
    match storage::get(&format!("reports/{name}")).await {
        Err(error) if error.is::<NotFound>() => Err(laravel::abort(404)),
        contents => contents,
    }
}
```

<a name="downloading-files"></a>
### Downloading files

To send a file to the user, return `download` from a handler. The browser saves the file under the last segment of its path, and `name` gives it another name. To show the file in the browser instead, such as a PDF or an image, return `response`. Both respond with a `404` when the file is missing:

```rust
use laravel::auth::Authenticated;
use laravel::prelude::*;
use laravel::storage::{self, FileResponse};

pub async fn invoice(user: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<FileResponse> {
    // Check that the user may see the invoice...

    Ok(storage::download(&format!("invoices/{id}.pdf"))?.name("Invoice.pdf"))
}
```

Because every download goes through your handler, you may check the user's permission each time. Use a download for private files, such as invoices, rather than a URL that anyone could share.

<a name="file-urls"></a>
### File URLs

`url` returns a file's public URL. It works for the `public` disk, other local disks with `public()`, and S3 disks:

```rust
use laravel::storage;

let url = storage::disk("public")?.url("avatars/1.png").await?;
```

On the `public` disk, this URL is `https://example.com/storage/avatars/1.png`. On an S3 disk, the URL starts with `AWS_URL` when you set it, and with the bucket's own URL otherwise.

<a name="temporary-urls"></a>
### Temporary URLs

To share a private file for a short time, create a temporary URL. Anyone with the URL may download the file until it expires, so check the user's permission before you give one out:

```rust
use laravel::prelude::*;
use laravel::storage;

let url = storage::temporary_url("invoices/1.pdf", 5.minutes()).await?;
```

On a local disk, Laravel signs the URL with your application key and serves the file from the disk's mount, so a local disk needs a [mount](#the-public-disk) for temporary URLs. On S3, the URL takes the browser straight to your bucket.

A browser may also upload a file straight to a disk. On S3, this keeps large files, such as videos, from passing through your application. `temporary_upload_url` returns the URL, along with the method and headers that the browser must send unchanged:

```rust
let upload = storage::temporary_upload_url("incoming/video.mp4", 5.minutes()).await?;

// Send upload.url, upload.method, and upload.headers to the browser...
```

<a name="file-metadata"></a>
### File metadata

`size`, `last_modified`, and `mime_type` return a file's details, and `metadata` returns all three at once:

```rust
use laravel::storage;

let bytes = storage::size("reports/monthly.csv").await?;

let modified = storage::last_modified("reports/monthly.csv").await?;
```

The MIME type comes from the file's name or from the storage service, not from the file's contents, so don't trust it to tell you what the file holds.

<a name="storing-files"></a>
## Storing files

`put` writes a file, and replaces any file already at the path. It takes text or bytes, owned or borrowed. This stores a report, then an avatar that the [HTTP client](http-client.md) downloads:

```rust
use laravel::http::client;
use laravel::storage;

storage::put("reports/monthly.csv", "name,total\nTaylor,42\n").await?;

let avatar = client::get("https://example.com/avatars/taylor.png").ensure_successful().await?;

storage::put("avatars/1.png", avatar.bytes()).await?;
```

<a name="streaming-large-files"></a>
### Streaming large files

`put` holds the whole file in memory. For a large file, such as a video or a database export, use `write_stream`, which writes the file as its bytes arrive. This saves a large export from a partner's API to S3:

```rust
use laravel::http::client;
use laravel::storage;
use laravel::stream::TryStreamExt;

let export = client::get("https://partner.example.com/exports/orders.csv").stream().await?;

let chunks = export.chunks().map_err(laravel::Error::from);

storage::disk("s3")?.write_stream("exports/orders.csv", Box::pin(chunks)).await?;
```

`read_stream` reads a file the same way. Its `stream` field yields the file's bytes, which you may pass to `write_stream` on another disk.

<a name="copying-and-moving-files"></a>
### Copying and moving files

`copy` and `move_to` copy or move a file within a disk. `copy_to_disk` and `move_to_disk` copy or move a file to the same path on another disk, and `to` gives it a new path there:

```rust
use laravel::storage;

storage::copy("reports/annual.pdf", "archive/annual.pdf").await?;

let local = storage::disk("local")?;
let s3 = storage::disk("s3")?;

local.copy_to_disk(&s3, "reports/annual.pdf").await?;
local.move_to_disk(&s3, "reports/annual.pdf").to("archive/annual.pdf").await?;
```

Moving a file to another disk copies it, then deletes the original. If the copy fails, the original stays where it was.

<a name="file-uploads"></a>
### File uploads

Most files that your users send you, such as avatars and documents, arrive as uploads. Declare the upload as an `UploadedFile` field of a [validated form](validation.md#files), then call `store` with a directory. `store` saves the file in that directory under a random name, with an extension that matches its contents. It returns the file's path on the disk, for you to keep in your database:

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;
use laravel::validation::Valid;

#[laravel::form]
#[validate(authenticated)]
pub struct UpdateAvatar {
    #[validate(required, image, max_kilobytes = 2048)]
    avatar: UploadedFile,
}

pub async fn update(Valid(form): Valid<UpdateAvatar>) -> laravel::Result<Redirect> {
    let path = form.avatar.store("avatars").disk("public").await?;

    // Save the path on the user...

    Ok(Redirect::back())
}
```

Without `disk`, `store` uses the default disk. To choose the file's name, use `store_as`. This handler names each user's avatar after their ID:

```rust
use laravel::auth::Authenticated;

pub async fn update(user: Authenticated<User>, Valid(form): Valid<UpdateAvatar>) -> laravel::Result<Redirect> {
    let extension = form.avatar.extension().unwrap_or("png");

    form.avatar
        .store_as("avatars", format!("{}.{extension}", user.id))
        .disk("public")
        .await?;

    Ok(Redirect::back())
}
```

`extension` comes from the file's bytes, not from the name the user gave it, so a user can't choose it. Once the `image` rule passes, it's always an image type, such as `png` or `jpg`.

Never pass the upload's `client_name` to `store_as`. The user chooses that name, so one user could name their upload after another user's avatar and replace it. [Requests](requests.md#files) describes the other details of an `UploadedFile`.

<a name="deleting-files"></a>
## Deleting files

`delete` removes a file. Deleting a file that isn't there succeeds:

```rust
use laravel::storage;

storage::delete("avatars/1.png").await?;
```

<a name="directories"></a>
## Directories

`files` lists the files in a directory, and `all_files` also lists the files in its subdirectories. `directories` and `all_directories` list directories the same way. Each returns a stream of paths, which `try_collect` collects into a `Vec`:

```rust
use laravel::storage;
use laravel::stream::TryStreamExt;

let reports: Vec<String> = storage::files("reports")?.try_collect().await?;
```

`make_directory` creates a directory, and `delete_directory` deletes a directory with everything in it.

<a name="testing"></a>
## Testing

`storage::fake` replaces a disk with an empty temporary directory for the rest of the test, even when the disk uses S3. Fake the disk at the start of the test, before any request uses it. This test uploads an avatar to the `store_as` handler from [File uploads](#file-uploads):

```rust
use laravel::http::client::Attachment;
use laravel::model::create;
use laravel::storage;
use laravel::testing::prelude::*;

#[laravel::test]
async fn users_can_upload_an_avatar(app: Application) -> laravel::Result<()> {
    let disk = storage::fake("public")?;

    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;

    app.post("/avatar")
        .acting_as(&user)
        .attach("avatar", Attachment::from_path("tests/fixtures/avatar.png"))
        .await
        .assert_redirect();

    disk.assert_exists(&format!("avatars/{}.png", user.id)).await;

    Ok(())
}
```

`assert_missing` checks that a file isn't there, and `assert_contents` checks a file's bytes. Each test's fake belongs to its own application, so tests that run at the same time never share files. [Testing](testing.md) describes how to send other kinds of request.
