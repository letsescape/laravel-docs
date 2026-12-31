# File Storage

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The public disk](#the-public-disk)
    - [Laravel Cloud Object Storage](#laravel-cloud-object-storage)
    - [S3-compatible disks](#s3-compatible-disks)
        - [Timeouts](#s3-timeouts)
        - [Encryption and storage class](#s3-encryption-and-storage-class)
        - [AWS credentials](#aws-credentials)
    - [Read-through disks](#read-through-disks)
- [Obtaining disk instances](#obtaining-disk-instances)
    - [On-demand disks](#on-demand-disks)
- [Retrieving files](#retrieving-files)
    - [Downloading files](#downloading-files)
    - [File URLs](#file-urls)
    - [Temporary URLs](#temporary-urls)
    - [File paths](#file-paths)
    - [File metadata](#file-metadata)
- [Storing files](#storing-files)
    - [Streaming large files](#streaming-large-files)
    - [Copying and moving files](#copying-and-moving-files)
    - [File uploads](#file-uploads)
- [Deleting files](#deleting-files)
- [Directories](#directories)
- [Custom drivers](#custom-drivers)
- [Testing](#testing)

<a name="introduction"></a>
## Introduction

Applications store all kinds of files, such as avatars that users upload, invoices you generate, and exports for a nightly report. The `storage` package gives you one API for files on your server's disk, in [Laravel Cloud Object Storage](#laravel-cloud-object-storage), and in S3-compatible object storage, so the code that reads and writes a file stays the same whether the file lives on your server or in the cloud.

<a name="configuration"></a>
## Configuration

Files live on named disks, and each disk is either a directory on your server or a bucket in S3-compatible storage. The `FILESYSTEM_DISK` environment variable names the default disk, which the `storage` package's functions use. Laravel defines three disks for you:

| Disk | Location | Access |
| --- | --- | --- |
| `local` | `storage/app/private` (the default disk). | Your handlers and [temporary URLs](#temporary-urls). |
| `public` | `storage/app/public`. | Anyone, from `/storage`. |
| `s3` | The bucket that the `AWS_*` variables configure, once you set `AWS_BUCKET`. | Whoever your bucket's policy allows. |

Most applications only need these disks. To add another disk (for example, a directory for documents), add it to `cfg.Filesystems.Disks` in the [`configure` function](configuration.md#changing-laravels-configuration) of your application's options, which Laravel runs for your application and its tests. A local disk's root is relative to your application's [base path](configuration.md#the-base-path):

```go
// bootstrap/app.go
package bootstrap

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
)

func Options() laravel.Options {
	return laravel.Options{
		Configure: configure,
		// ...
	}
}

func configure(cfg *config.Config, env *config.Env) {
	cfg.Filesystems.Disks["documents"] = config.LocalDisk{Root: "storage/app/documents"}
}
```

<a name="the-public-disk"></a>
### The public disk

The `public` disk stores files that anyone may download, like user avatars. Laravel serves its files at `/storage`, so a file stored at `avatars/1.png` is served at `https://example.com/storage/avatars/1.png`.

A local disk that you add isn't served over HTTP until you give it a `Mount`, the URL path that serves the disk's files. With only a mount, the disk's files download only through [temporary URLs](#temporary-urls). Set `Public` to let anyone download them directly:

```go
cfg.Filesystems.Disks["images"] = config.LocalDisk{
	Root:   "storage/app/images",
	Mount:  "/images",
	Public: true,
}

cfg.Filesystems.Disks["documents"] = config.LocalDisk{
	Root:  "storage/app/documents",
	Mount: "/documents",
}
```

With this configuration, anyone may download a file stored at `banners/hero.png` on the `images` disk from `https://example.com/images/banners/hero.png`, while files on the `documents` disk download from `/documents` only through temporary URLs.

If one of your application's routes matches a request for a file, your route takes precedence. For example, `/{locale}/about` handles `/storage/about`. A broader wildcard route such as `/{path...}` still leaves files under `/storage` to the disk.

<a name="laravel-cloud-object-storage"></a>
### Laravel Cloud Object Storage

When you deploy to [Laravel Cloud](https://laravel.com/cloud), keep uploaded and generated files in [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) buckets rather than on the server's disk, because each deploy starts with a fresh disk and your instances don't share one. Laravel Cloud Object Storage works out of the box, with no AWS SDK to install.

When you attach a bucket to an environment in the Laravel Cloud dashboard, Laravel adds a disk for the bucket under the disk name you chose. That disk replaces any built-in disk with the same name (`local` or `public`, for example), so your application may use local disks in development and Cloud buckets in production without changing your code. If you mark a bucket as the environment's default disk in the dashboard, the `storage` package's functions use that bucket.

A bucket's visibility applies to all of its files. Files in a public bucket have [public URLs](#file-urls) on the bucket's public domain, while files in a private bucket download only through [temporary URLs](#temporary-urls), which last up to seven days. If your application stores both public and private files, attach a private bucket as the default disk and a public bucket named `public`.

To reach a Laravel Cloud bucket from outside Laravel Cloud (during local development, for instance), add a `config.CloudDisk` in your `configure` function with the bucket's name, endpoint, and access keys from the dashboard. Leave out `URL` for a private bucket:

```go
cfg.Filesystems.Disks["avatars"] = config.CloudDisk{
	Bucket:   "avatars",
	Endpoint: env.String("CLOUD_BUCKET_ENDPOINT"),
	URL:      "https://avatars.laravel.cloud",
	Credentials: config.AWSCredentials{
		AccessKeyID:     env.String("CLOUD_BUCKET_KEY"),
		SecretAccessKey: env.String("CLOUD_BUCKET_SECRET"),
	},
}
```

<a name="s3-compatible-disks"></a>
### S3-compatible disks

To store files in Amazon S3 or another S3-compatible object store, set the `AWS_*` variables in your `.env` file. Setting `AWS_BUCKET` adds the `s3` disk, and Laravel signs its requests to S3 itself, so there's no AWS SDK to install. If you leave out the access key and secret, Laravel finds [credentials](#aws-credentials) the way the AWS command line tool does, including from an EC2 or ECS IAM role:

```ini
FILESYSTEM_DISK=s3

AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your-bucket
```

The `s3` disk works with any S3-compatible service, including Cloudflare R2, DigitalOcean Spaces, and MinIO. Set `AWS_ENDPOINT` to your provider's endpoint, and enable `AWS_USE_PATH_STYLE_ENDPOINT` for providers like MinIO that require path-style URLs. For Cloudflare R2, also set `AWS_DEFAULT_REGION` to `auto`:

```ini
AWS_ENDPOINT=https://objects.example.com
AWS_USE_PATH_STYLE_ENDPOINT=true
AWS_URL=https://cdn.example.com
```

`AWS_URL` sets the start of the disk's [public file URLs](#file-urls), like your CDN's domain. Your bucket's policy controls whether its files are publicly readable. Laravel never changes a file's permissions, so a public URL to a file in a private bucket doesn't expose the file.

To configure another S3 bucket, add a `config.S3Disk` in your `configure` function. You may also set `Credentials`, `Endpoint`, `PathStyle`, and `URL` to customize the disk:

```go
cfg.Filesystems.Disks["documents"] = config.S3Disk{
	Bucket:    "acme-documents",
	Region:    "eu-west-1",
	Endpoint:  "https://objects.example.com",
	PathStyle: true,
	URL:       "https://documents.example.com",
	Credentials: config.AWSCredentials{
		AccessKeyID:     env.String("DOCS_AWS_ACCESS_KEY_ID"),
		SecretAccessKey: env.String("DOCS_AWS_SECRET_ACCESS_KEY"),
	},
}
```

<a name="s3-timeouts"></a>
#### Timeouts

By default, an S3 disk waits up to 30 seconds to open a TCP connection and has no request timeout. To change these limits, set `ConnectTimeout` and `Timeout` on your `config.S3Disk`:

```go
cfg.Filesystems.Disks["documents"] = config.S3Disk{
	Bucket:         "acme-documents",
	Region:         "eu-west-1",
	ConnectTimeout: 5 * time.Second,
	Timeout:        30 * time.Second,
}
```

`Timeout` applies to each request, including the time it takes to send the file. For multipart uploads, each part gets its own timeout. For downloads, the timeout ends when S3 returns the response headers, so you can take longer to read the file.

<a name="s3-encryption-and-storage-class"></a>
#### Encryption and storage class

If your bucket's policy rejects uploads that don't request server-side encryption, every write from a default S3 disk fails with `AccessDenied`. To request encryption for every file a disk stores, set `ServerSideEncryption` on your `config.S3Disk`. You may also choose the KMS key that encrypts the files, and a cheaper storage class for files you rarely read:

```go
cfg.Filesystems.Disks["uploads"] = config.S3Disk{
	Bucket:               "acme-uploads",
	Region:               "eu-west-1",
	ServerSideEncryption: "aws:kms",
	KMSKeyID:             "alias/uploads",
	BucketKeyEnabled:     true,
	StorageClass:         "STANDARD_IA",
}
```

If you'd rather use keys that S3 manages, set `ServerSideEncryption` to `AES256` and leave out `KMSKeyID` and `BucketKeyEnabled`. `BucketKeyEnabled` turns on an S3 Bucket Key, which lowers your KMS costs by making fewer requests to KMS.

<a name="aws-credentials"></a>
#### AWS credentials

On AWS, you'll usually give the server an IAM role rather than copying long-lived keys into `.env`. When a disk has no keys, Laravel looks for credentials in the `AWS_*` environment variables, then the profile that `AWS_PROFILE` names, then the role that EC2, ECS, or EKS gives the server, and refreshes a role's temporary credentials before they expire. Without `AWS_DEFAULT_REGION`, Laravel looks for the region in the same places, and uses `us-east-1` when nothing sets one.

On your own machine, you may set `AWS_PROFILE` to work as a profile you already use with the AWS command line tool, including one you log in to with `aws sso login`:

```ini
AWS_PROFILE=acme-staging
AWS_BUCKET=acme-staging-uploads
```

<a name="read-through-disks"></a>
### Read-through disks

When you move your files from one disk to another, such as from local storage to S3, a read-through disk lets your application stay online during the move. Reads check the primary disk first and fall back to the secondary disk when the primary doesn't have the file, while writes always go to the primary disk:

```go
cfg.Filesystems.Disks["uploads"] = config.ReadThroughDisk{Primary: "s3", Fallback: "local"}
```

By default, when a read finds a file on the fallback disk, Laravel copies the file to the primary disk so future reads find it there. If that copy fails, Laravel logs the failure and the read still succeeds, unless you set `Promotion` to `config.PromoteRequired`. To leave files on the fallback disk, set `Promotion` to `config.PromoteNever`.

Deleting a file removes it from both disks, so a stale copy can't resurface from the fallback.

<a name="obtaining-disk-instances"></a>
## Obtaining disk instances

The `storage` package's functions work on your default disk. Each one takes a context first, and in a handler you pass the request. For example, this handler writes a CSV report to the default disk:

```go
package reports

import (
	"go.laravel.com/storage"
	"go.laravel.com/web"
)

func Store(r *web.Request) *web.Response {
	err := storage.Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

To target a specific disk, pass its name to `storage.Use`, which returns a disk with a method for each of the package's functions. A call panics when your configuration has no disk with that name:

```go
err := storage.Use("s3").Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))
```

Storage functions work anywhere your application runs, including handlers, [console commands](console.md), and [queued jobs](queues.md). Outside a handler, pass the `ctx` you received. Paths are relative to the disk's root, so `reports/monthly.csv` on the `local` disk maps to `storage/app/private/reports/monthly.csv`. A path that starts with `/` or contains a `..` segment fails with an error that matches `fs.ErrInvalid`.

A few functions take a disk rather than a disk's name, like `web.DiskDownload`. Pass `storage.From(r)` for the default disk, or `storage.Use("public")` for a named disk.

<a name="on-demand-disks"></a>
### On-demand disks

When you need a disk that isn't defined in your configuration (for example, a directory passed to a console command), build one with `storage.Build`:

```go
import (
	"go.laravel.com/config"
	"go.laravel.com/storage"
)

imports, err := storage.Build(ctx, config.LocalDisk{Root: "/var/imports"})
if err != nil {
	return err
}

orders, err := imports.Get(ctx, "orders.csv")
```

Laravel doesn't serve a built local disk, so it has no mount and can't generate URLs, though it can still send [downloads](#downloading-files). A built S3, Laravel Cloud, or custom disk generates public and temporary URLs when its driver supports them.

<a name="retrieving-files"></a>
## Retrieving files

Use `storage.Get` to read a file's bytes, or `storage.JSON` to decode a JSON file into the type you name in brackets, like a settings struct:

```go
import "go.laravel.com/storage"

type Settings struct {
	Theme         string `json:"theme"`
	Notifications bool   `json:"notifications"`
}

contents, err := storage.Get(r, "reports/monthly.csv")

settings, err := storage.JSON[Settings](r, "settings.json")
```

Because `Get` and `JSON` read the whole file into memory, they refuse a file larger than 8 MiB with an error that matches `storage.ErrTooLarge`. For a larger file, raise the limit with `GetWithLimit`, or open the file with `ReadStream` and read it as you go. The `*storage.File` that `ReadStream` returns is an `io.ReadSeekCloser`, so you may pass it to anything that reads an `io.Reader`, like `csv.NewReader`. Close the file when you're done:

```go
contents, err := storage.GetWithLimit(ctx, "exports/orders.csv", 32<<20)

file, err := storage.ReadStream(ctx, "exports/orders.csv")
if err != nil {
	return err
}
defer file.Close()

orders := csv.NewReader(file)

// Read each order...
```

Check whether a file exists with `storage.Exists` or `storage.Missing`:

```go
exists, err := storage.Exists(r, "reports/monthly.csv")
```

Reading a missing file fails with an error that matches `fs.ErrNotExist`. Returning that error from a handler with `web.Fail` produces a `500` response, since a missing internal file usually means a bug. When the request names the file, answer with a `404` instead:

```go
package reports

import (
	"errors"
	"io/fs"
	"net/http"

	"go.laravel.com/storage"
	"go.laravel.com/web"
)

func Show(r *web.Request) *web.Response {
	contents, err := storage.Get(r, "reports/"+r.PathValue("name"))
	if errors.Is(err, fs.ErrNotExist) {
		return web.Abort(http.StatusNotFound)
	}
	if err != nil {
		return web.Fail(err)
	}

	return web.Text(string(contents))
}
```

<a name="downloading-files"></a>
### Downloading files

Return `web.DiskDownload` from a handler to prompt the browser to save a file. The browser saves the file under the name you pass, or under the path's filename when you pass `""`. To display a file in the browser instead (like a PDF or an image), return `web.DiskFile`. Both answer with a `404` when the file doesn't exist:

```go
package invoices

import (
	"go.laravel.com/storage"
	"go.laravel.com/web"
)

func Download(r *web.Request) *web.Response {
	// Verify that the user is authorized to view this invoice...

	path := "invoices/" + r.PathValue("invoice") + ".pdf"

	return web.DiskDownload(storage.From(r), path, "Invoice.pdf")
}
```

Because downloads pass through your handler, you can authorize every request. Use `web.DiskDownload` for private files such as invoices rather than exposing a public URL.

<a name="file-urls"></a>
### File URLs

Call `URL` to get a file's public URL on the `public` disk, a local disk with `Public` set, a public Laravel Cloud bucket, or an S3 disk:

```go
link, err := storage.Use("public").URL(r, "avatars/1.png")
```

On the `public` disk, this returns `https://example.com/storage/avatars/1.png`. On a public Laravel Cloud bucket, it returns a URL on the bucket's public domain. On an S3 disk, it uses `AWS_URL` if you set it, or the bucket's own URL otherwise.

<a name="temporary-urls"></a>
### Temporary URLs

To grant time-limited access to a private file, generate a signed temporary URL:

```go
link, err := storage.TemporaryURL(r, "invoices/1.pdf", 5*time.Minute)
```

On a local disk, Laravel signs the URL with your application key and serves the file from the disk's [mount](#the-public-disk). On S3 and Laravel Cloud, the signed URL sends the browser straight to your bucket.

To prompt the browser to download a file instead of displaying it, pass `storage.DownloadAs` to `TemporaryURL`. You may also set the file's MIME type with `storage.ContentType`:

```go
link, err := storage.TemporaryURL(r, "invoices/1.pdf", 5*time.Minute,
	storage.DownloadAs("Invoice.pdf"),
	storage.ContentType("application/pdf"),
)
```

For an inline preview, use `storage.InlineAs("Invoice.pdf")` instead of `storage.DownloadAs("Invoice.pdf")`.

You may also let browsers upload a file straight to a disk, which keeps large files like videos from passing through your application on S3 or Laravel Cloud. `TemporaryUploadURL` returns the signed URL, along with the HTTP method and headers the browser must send:

```go
upload, err := storage.TemporaryUploadURL(r, "incoming/video.mp4", 5*time.Minute)
if err != nil {
	return web.Fail(err)
}

return web.JSON(map[string]any{
	"url":     upload.URL,
	"method":  upload.Method,
	"headers": upload.Header,
})
```

To require the browser to send a particular `Content-Type` header, use `TemporaryUploadURLWithType`:

```go
upload, err := storage.TemporaryUploadURLWithType(r, "incoming/video.mp4", 5*time.Minute, "video/mp4")
```

This URL requires the `Content-Type: video/mp4` header, but a client can send that header even when uploading a text file. If your application only accepts MP4 videos, validate the uploaded file before processing it.

<a name="file-paths"></a>
### File paths

Some tools only work with a real file on disk, like an image library or a command-line program. On a local disk, `Path` returns where a file lives on the filesystem, and an empty path returns the disk's root. For non-local disks like S3, Laravel Cloud, or custom drivers, `Path` returns an error matching `errors.ErrUnsupported`, so read the file's bytes there instead:

```go
path, err := storage.Use("local").Path(r, "imports/orders.csv")
if errors.Is(err, errors.ErrUnsupported) {
	// Read the file's bytes from the bucket instead...
} else if err != nil {
	return web.Fail(err)
}
```

A [read-through disk](#read-through-disks) returns its primary disk's path, even for a file that so far exists only on its fallback, and a [faked](#testing) disk returns a path inside its temporary directory. Neither the file nor its parent directories have to exist yet, so make sure the directory exists (for example with `MakeDirectory`) before handing the path to a program that writes to it. Laravel's own reads and writes refuse a symbolic link that leads outside the disk's root, but a program you hand the path to follows it.

<a name="file-metadata"></a>
### File metadata

Use `Size`, `LastModified`, and `MimeType` to read one of a file's details, or `Stat` to read all three in one call. `Stat` returns a `storage.Metadata` with `Size`, `ContentType`, and `LastModified` fields:

```go
size, err := storage.Size(r, "reports/monthly.csv")
modified, err := storage.LastModified(r, "reports/monthly.csv")
mimeType, err := storage.MimeType(r, "reports/monthly.csv")

metadata, err := storage.Stat(r, "reports/monthly.csv")
```

Because the MIME type comes from the file's name or from the storage service rather than from the file's bytes, don't rely on `MimeType` for security checks.

<a name="storing-files"></a>
## Storing files

Use `storage.Put` to write a file, replacing any file already at that path. For example, this stores a CSV report and an avatar fetched with the [HTTP client](http-client.md), whose response's `Body` holds the bytes:

```go
import (
	"go.laravel.com/httpclient"
	"go.laravel.com/storage"
)

err := storage.Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))

avatar, err := httpclient.EnsureSuccessful().Get(r, "https://example.com/avatars/taylor.png")
if err != nil {
	return web.Fail(err)
}

err = storage.Put(r, "avatars/1.png", avatar.Body)
```

<a name="streaming-large-files"></a>
### Streaming large files

`Put` holds the whole file in memory. For large files like videos or database exports, use `WriteStream`, which writes the contents of an `io.Reader` to storage as they arrive. For example, this function from an import command [streams](http-client.md#streaming-responses) a partner's export to S3:

```go
package commands

import (
	"context"
	"net/http"

	"go.laravel.com/httpclient"
	"go.laravel.com/storage"
)

func importOrders(ctx context.Context) error {
	export, err := httpclient.EnsureSuccessful().
		Stream(ctx, http.MethodGet, "https://partner.example.com/exports/orders.csv")
	if err != nil {
		return err
	}
	defer export.Body.Close()

	return storage.Use("s3").WriteStream(ctx, "exports/orders.csv", export.Body)
}
```

To stream a file out of storage, open it with [`ReadStream`](#retrieving-files). The file it returns is an `io.Reader`, so you may pass it straight to `WriteStream` on another disk.

<a name="copying-and-moving-files"></a>
### Copying and moving files

Use `Copy` and `Move` to copy or move a file within one disk, or `CopyToDisk` and `MoveToDisk` to transfer a file to another disk. The last argument of `CopyToDisk` and `MoveToDisk` is the path on the destination disk, or `""` to keep the same path:

```go
err := storage.Copy(r, "reports/annual.pdf", "archive/annual.pdf")

local := storage.Use("local")
s3 := storage.Use("s3")

err = local.CopyToDisk(r, "reports/annual.pdf", s3, "")

err = local.MoveToDisk(r, "reports/annual.pdf", s3, "archive/annual.pdf")
```

Moving a file to another disk copies it first and deletes the original only if the copy succeeds.

<a name="file-uploads"></a>
### File uploads

User uploads such as avatars and documents arrive as `*web.Upload` fields on a [validated struct](validation.md#files). Call `Store` with a disk and a directory to save the file under a randomly generated name, with an extension that matches its contents. `Store` returns the stored path so you can save it in your database:

```go
package avatars

import (
	"go.laravel.com/storage"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"
)

type UpdateAvatar struct {
	Avatar *web.Upload `json:"avatar"`
}

func (f *UpdateAvatar) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Avatar, rule.Required, rule.Image, rule.Max(2048)),
	)
}

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateAvatar]()
	if err != nil {
		return web.Fail(err)
	}

	path, err := form.Avatar.Store(r, storage.Use("public"), "avatars")
	if err != nil {
		return web.Fail(err)
	}

	// Save the path on the user...

	return web.Back()
}
```

To store the file on the default disk, pass `storage.From(r)`. To choose the filename yourself, use `StoreAs`. For example, this handler, on a route that requires a logged-in user, names each avatar after the user's ID:

```go
import (
	"fmt"

	"go.laravel.com/storage"
	"go.laravel.com/web"

	"app/models"
)

func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateAvatar]()
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	name := fmt.Sprintf("%d.%s", user.ID, form.Avatar.Extension())

	if _, err := form.Avatar.StoreAs(r, storage.Use("public"), "avatars", name); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

`Extension` inspects the file's bytes rather than the name the client sent, so once the `Image` rule passes, it's always an image extension like `png` or `jpg`.

Never pass the upload's `Name` to `StoreAs`, since users control that value and could overwrite another user's file. To learn more about inspecting uploaded files, check out the requests guide's section on [files](requests.md#files).

<a name="deleting-files"></a>
## Deleting files

Use `storage.Delete` to remove a file. Deleting a path that doesn't exist succeeds without error:

```go
err := storage.Delete(r, "avatars/1.png")
```

To delete several files at once, pass their paths to `storage.DeleteMany`. On S3 and Laravel Cloud disks, each request deletes up to 1,000 files:

```go
err := storage.DeleteMany(r, []string{"reports/january.csv", "reports/february.csv"})
```

If some of the files can't be deleted, Laravel still deletes the others and returns a `*storage.DeleteError`, which lists each remaining path and the reason:

```go
err := storage.DeleteMany(r, paths)
if failed, ok := errors.AsType[*storage.DeleteError](err); ok {
	for _, failure := range failed.Failures {
		slog.WarnContext(r, "file not deleted", "path", failure.Path, "error", failure.Err)
	}
}
```

<a name="directories"></a>
## Directories

Use `Files` to list the files in a directory, and `AllFiles` to include the files in nested subdirectories. Similarly, `Directories` and `AllDirectories` list subdirectories and nested subdirectories. Each returns an iterator of paths and errors that you range over:

```go
for path, err := range storage.Files(r, "reports") {
	if err != nil {
		return web.Fail(err)
	}

	// Use the path...
}
```

Use `MakeDirectory` to create a directory along with any missing parent directories, and `DirectoryExists` to check whether a directory is there. Use `DeleteDirectory` to delete a directory along with all of its contents:

```go
err := storage.MakeDirectory(r, "reports/2026")

exists, err := storage.DirectoryExists(r, "reports/2026")

err = storage.DeleteDirectory(r, "reports/2025")
```

<a name="custom-drivers"></a>
## Custom drivers

To store files in a backend without a built-in driver, such as Google Cloud Storage, Azure Blob Storage, or SFTP, implement the `storage.Driver` interface. Laravel validates paths, enforces read limits, serves downloads, and coordinates [read-through disks](#read-through-disks) for you, so your driver only needs to implement six core methods:

```go
package gcs

import (
	"context"
	"io"
	"io/fs"
	"iter"

	"go.laravel.com/storage"
)

type Driver struct {
	Bucket string
}

func (d *Driver) Open(ctx context.Context, path string) (io.ReadCloser, storage.Metadata, error) {
	// Open the object for streaming, or return an error matching fs.ErrNotExist...
	return nil, storage.Metadata{}, &fs.PathError{Op: "open", Path: path, Err: fs.ErrNotExist}
}

func (d *Driver) Write(ctx context.Context, path string, r io.Reader) error {
	// Stream r to path, replacing any existing object...
	return nil
}

func (d *Driver) Stat(ctx context.Context, path string) (storage.Metadata, error) {
	// Return storage.Metadata{Size, ContentType, LastModified}, or fs.ErrNotExist...
	return storage.Metadata{}, &fs.PathError{Op: "stat", Path: path, Err: fs.ErrNotExist}
}

func (d *Driver) Delete(ctx context.Context, path string) error {
	// Delete path, returning nil when the file is already missing...
	return nil
}

func (d *Driver) List(
	ctx context.Context,
	directory string,
	kind storage.EntryKind,
	recursive bool,
) iter.Seq2[string, error] {
	// Yield paths relative to the disk root, or nothing when missing...
	return func(yield func(string, error) bool) {}
}

func (d *Driver) DeleteDirectory(ctx context.Context, path string) error {
	// Delete path and every file inside it, returning nil when missing...
	return nil
}
```

Return an error matching `fs.ErrNotExist` from `Open` and `Stat` when a file doesn't exist, and return `*storage.DeleteError` from `DeleteDirectory` when some files couldn't be deleted. If the `io.ReadCloser` returned by `Open` also implements `io.Seeker`, Laravel delegates `Seek` calls to it directly. Otherwise, Laravel supports seeking using `Metadata.Size`.

Optional capabilities are defined as small interfaces in the `storage` package, so you only implement the ones your backend supports natively. Implement `storage.Copier`, `storage.Renamer`, `storage.BatchDeleter`, `storage.RangeReader`, `storage.DirectoryMaker`, or `storage.DirectoryChecker` when your service offers native operations instead of Laravel's streaming or sequential fallbacks. Implement `storage.URLGenerator`, `storage.TemporaryURLGenerator`, and `storage.TemporaryUploadURLGenerator` to generate public and signed URLs, and implement `storage.Locator` to give each object a canonical identifier (such as `gs://bucket/path`) that prevents moves between two disk configurations pointing at the same bucket from deleting the file:

```go
func (d *Driver) URL(ctx context.Context, path string) (string, error) {
	return "https://storage.googleapis.com/" + d.Bucket + "/" + path, nil
}

func (d *Driver) TemporaryURL(
	ctx context.Context,
	path string,
	lifetime time.Duration,
	options storage.TemporaryURLOptions,
) (string, error) {
	// Sign a download URL that expires after lifetime...
	return "", nil
}

func (d *Driver) TemporaryUploadURL(
	ctx context.Context,
	path string,
	lifetime time.Duration,
	contentType string,
) (storage.SignedRequest, error) {
	// Return storage.SignedRequest{URL, Method, Header} for a direct upload...
	return storage.SignedRequest{}, nil
}

func (d *Driver) Location(path string) string {
	return "gs://" + d.Bucket + "/" + path
}
```

Register your driver by name in the `Register` option of `bootstrap/app.go`:

```go
// bootstrap/app.go
return laravel.Options{
	Configure: configure,
	// ...

	Register: func(app *laravel.Registrar) error {
		app.StorageDriver("gcs", func(settings any) (storage.Driver, error) {
			cfg, ok := settings.(gcs.Settings)
			if !ok {
				return nil, fmt.Errorf("expected gcs.Settings, got %T", settings)
			}

			return &gcs.Driver{Bucket: cfg.Bucket}, nil
		})

		return nil
	},
}
```

A [package](packages.md#what-a-package-can-add) registers a driver inside its `Register` method with `app.StorageDriver`. Next, define a disk in your `configure` function referencing your driver name with `config.CustomDisk` and attach per-disk `Settings` when several disks share one driver:

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Filesystems.Disks["gcs"] = config.CustomDisk{
		Driver:   "gcs",
		Settings: gcs.Settings{Bucket: env.String("GCS_BUCKET")},
	}
}
```

Select the disk in `.env` to make it your default, or access it by name with `storage.Use("gcs")`:

```ini
FILESYSTEM_DISK=gcs
```

You can also create unnamed disks on demand with `storage.Build(ctx, config.CustomDisk{Driver: "gcs", Settings: ...})` once the driver is registered.

<a name="testing"></a>
## Testing

Pass `laraveltest.FakeDisk` the disks to fake when you build a test's client, and Laravel replaces each one, including `s3`, with an isolated, empty temporary directory for the duration of the test. `laraveltest.FakeDisk()` without names fakes the default disk. Then `client.Disk` returns the disk with assertions about its files:

```go
package feature_test

import (
	"fmt"
	"os"
	"testing"

	"go.laravel.com/laraveltest"
	"go.laravel.com/webtest"

	"app/database/factories"
	"app/tests"
)

func TestUsersCanUploadAnAvatar(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk("public"))
	user := client.Create(factories.User)

	avatar, err := os.ReadFile("testdata/avatar.png")
	if err != nil {
		t.Fatal(err)
	}

	client.ActingAs(&user).Upload("/avatar", nil, webtest.File{
		Field:   "avatar",
		Name:    "avatar.png",
		Content: avatar,
	})

	client.Disk("public").AssertExists(fmt.Sprintf("avatars/%d.png", user.ID))
}
```

The faked disk also provides `AssertMissing` and `AssertContents` for checking that a file is absent or has exact contents. A faked disk keeps its mount, so its URLs still work, and a faked S3 or custom disk serves its files at `/<name>`. Each test's fake is a directory of its own, so tests that run at the same time never share files. To learn more about sending files in tests, check out the testing guide's section on [uploading files](testing.md#uploading-files).
