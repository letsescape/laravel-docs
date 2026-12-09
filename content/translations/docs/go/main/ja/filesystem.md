<!-- # File storage -->
# File storage

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The public disk](#the-public-disk)
    - [Laravel Cloud Object Storage](#laravel-cloud-object-storage)
    - [S3-compatible disks](#s3-compatible-disks)
        - [AWS credentials](#aws-credentials)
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
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [The public disk](#the-public-disk)
    - [Laravel Cloud Object Storage](#laravel-cloud-object-storage)
    - [S3-compatible disks](#s3-compatible-disks)
        - [AWS credentials](#aws-credentials)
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
<!-- ## Introduction -->
## Introduction

<!-- Applications store all kinds of files, such as avatars that users upload, invoices you generate, and exports for a nightly report. The `storage` package gives you one API for files on your server's disk and in S3-compatible object storage, so the code that reads and writes a file doesn't change when the file moves. To move from local storage in development to S3 in production, you change only your `.env` file. -->
アプリケーションは、ユーザーがアップロードするアバター、生成した請求書、夜間レポート用のエクスポートなど、さまざまな種類のファイルを保存します。`storage` パッケージは、サーバーのディスク上のファイルと S3 互換のオブジェクトストレージ内のファイルを扱うための共通の API を提供するため、ファイルの保存先が変わっても、ファイルを読み書きするコードは変わりません。開発環境のローカルストレージから本番環境の S3 に移行するには、`.env` ファイルを変更するだけです。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Files live on named disks. Each disk is a directory on your server or a bucket in S3-compatible storage. The `FILESYSTEM_DISK` variable names the default disk, which the `storage` package's functions use. Laravel defines these disks for you: -->
ファイルは、名前付きのディスクに保存されます。各ディスクは、サーバー上のディレクトリ、または S3 互換ストレージ内のバケットです。`FILESYSTEM_DISK` 変数は、`storage` パッケージの関数が使用するデフォルトディスクの名前を指定します。Laravel では、次のディスクがあらかじめ定義されています。

<!--
| Disk | Keeps files | Who may download them |
| --- | --- | --- |
| `local` | In `storage/app/private`. This is the default disk | Your handlers, and anyone with a [temporary URL](#temporary-urls) |
| `public` | In `storage/app/public` | Anyone, from `/storage` |
| `s3` | In the bucket that the `AWS_*` variables configure. It's there once you set `AWS_BUCKET` | Whoever your bucket's policy allows |
-->
| ディスク | ファイルの保存先 | ダウンロードできるユーザー |
| --- | --- | --- |
| `local` | `storage/app/private` 内。これがデフォルトのディスクです | アプリケーションのハンドラー、および [temporary URL](#temporary-urls) を持つすべての人 |
| `public` | `storage/app/public` 内 | 誰でも、`/storage` から |
| `s3` | `AWS_*` 変数で設定されたバケット内。`AWS_BUCKET` を設定すると利用できます | バケットのポリシーで許可されている人 |

<!-- Most applications only need these disks. To add another disk, such as a directory for documents, add the disk to `cfg.Filesystems.Disks` in your options' [`configure` function](configuration.md#changing-laravels-configuration), which Laravel runs for your application and its tests. A local disk's root is relative to your application's [base path](configuration.md#the-base-path): -->
ほとんどのアプリケーションでは、これらのディスクだけで十分です。ドキュメント用のディレクトリなど、別のディスクを追加するには、オプションの [`configure` function](configuration.md#changing-laravels-configuration) 内で `cfg.Filesystems.Disks` にディスクを追加します。Laravel は、アプリケーションとそのテストのためにこの関数を実行します。ローカルディスクのルートは、アプリケーションの [base path](configuration.md#the-base-path) からの相対パスです。

```go
// bootstrap/app.go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Filesystems.Disks["documents"] = config.LocalDisk{Root: "storage/app/documents"}
}
```

<a name="the-public-disk"></a>
<!-- ### The public disk -->
### The public disk

<!-- The `public` disk is for files that anyone may download, such as avatars. Your application serves its files at `/storage`, so a file stored at `avatars/1.png` is at `https://example.com/storage/avatars/1.png`. -->
`public` ディスクは、アバターなど、誰でもダウンロードできるファイル用です。アプリケーションはこのディスクのファイルを `/storage` で配信するため、`avatars/1.png` に保存されたファイルは `https://example.com/storage/avatars/1.png` にあります。

<!-- A local disk that you add isn't served at all until you give it a `Mount`, which is the URL path that serves the disk's files. With a mount alone, only [temporary URLs](#temporary-urls) can download the disk's files. Set `Public` to let anyone download them: -->
追加したローカルディスクは、そのディスクのファイルを配信する URL パスである `Mount` を指定するまで、まったく配信されません。マウントだけを指定した場合、ディスクのファイルは [temporary URLs](#temporary-urls) 経由でのみダウンロードできます。誰でもダウンロードできるようにするには、`Public` を設定します。

```go
cfg.Filesystems.Disks["images"] = config.LocalDisk{Root: "storage/app/images", Mount: "/images", Public: true}

cfg.Filesystems.Disks["documents"] = config.LocalDisk{Root: "storage/app/documents", Mount: "/documents"}
```

<!-- With this configuration, anyone may download a file stored at `banners/hero.png` on the `images` disk from `https://example.com/images/banners/hero.png`. Files on the `documents` disk download from `/documents` only through temporary URLs. -->
この設定では、`images` ディスクの `banners/hero.png` に保存されたファイルを、誰でも `https://example.com/images/banners/hero.png` からダウンロードできます。`documents` ディスクのファイルは、一時 URL 経由でのみ `/documents` からダウンロードできます。

<!-- A mount serves files only to requests that match none of your routes, so if one of your routes uses the same path as a file, the route wins. `route:list` shows each mount as a route named after its disk, such as `storage.public`. -->
マウントは、どのルートにも一致しないリクエストに対してのみファイルを配信するため、ルートのいずれかがファイルと同じパスを使用している場合は、そのルートが優先されます。`route:list` は、各マウントを `storage.public` のようにディスクにちなんだ名前のルートとして表示します。

<a name="laravel-cloud-object-storage"></a>
<!-- ### Laravel Cloud Object Storage -->
### Laravel Cloud Object Storage

<!-- When you deploy to [Laravel Cloud](https://laravel.com/cloud), keep uploaded and generated files in [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) buckets rather than on the server's disk, because each deploy starts with a fresh disk and your instances don't share one. Laravel talks to the buckets without an AWS SDK, so there's nothing to install. -->
[Laravel Cloud](https://laravel.com/cloud) にデプロイする場合、アップロードされたファイルや生成されたファイルは、サーバーのディスクではなく [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) のバケットに保存してください。デプロイのたびに新しいディスクで開始され、インスタンス間でディスクが共有されないためです。Laravel は AWS SDK を使わずにバケットと通信するため、インストールするものはありません。

<!-- When you attach a bucket to an environment in the Laravel Cloud dashboard, Laravel adds a disk for the bucket under the disk name you chose there. That disk replaces any disk with the same name, such as `local` or `public`, so your application may use local disks in development and Cloud buckets in production without changing your code. If you mark a bucket as the environment's default disk, the `storage` package's functions use that bucket. -->
Laravel Cloud ダッシュボードで環境にバケットを接続すると、Laravel はそこで選択したディスク名で、そのバケット用のディスクを追加します。このディスクは、`local` や `public` などの同じ名前のディスクを置き換えるため、コードを変更せずに、開発環境ではローカルディスクを、本番環境では Cloud バケットを使用できます。バケットを環境のデフォルトディスクに指定すると、`storage` パッケージの関数はそのバケットを使用します。

<!-- A bucket's visibility applies to all of its files. A public bucket's files have [public URLs](#file-urls) on the bucket's public domain, and a private bucket's files download only through [temporary URLs](#temporary-urls), for up to a week. If your application keeps both public and private files, attach a private bucket as the default disk, and a public bucket named `public`. -->
バケットの公開設定は、そのバケット内のすべてのファイルに適用されます。公開バケットのファイルには、バケットの公開ドメイン上に [public URLs](#file-urls) があり、非公開バケットのファイルは、最長 1 週間有効な [temporary URLs](#temporary-urls) 経由でのみダウンロードできます。アプリケーションで公開ファイルと非公開ファイルの両方を保存する場合は、非公開バケットをデフォルトディスクとして接続し、`public` という名前の公開バケットも接続してください。

<!-- To reach a bucket from somewhere else, such as your own machine, add a `config.CloudDisk` in your options' [`configure` function](configuration.md#changing-laravels-configuration). Copy the bucket's name, endpoint, and access key from the dashboard, and leave out `URL` for a private bucket: -->
自分のマシンなど、別の場所からバケットにアクセスするには、オプションの[`configure` function](configuration.md#changing-laravels-configuration)に`config.CloudDisk`を追加します。ダッシュボードからバケットの名前、エンドポイント、アクセスキーをコピーし、プライベートバケットの場合は`URL`を省略します:

```go
cfg.Filesystems.Disks["avatars"] = config.CloudDisk{
	Bucket:   "avatars",
	Endpoint: env.String("CLOUD_BUCKET_ENDPOINT", ""),
	URL:      "https://avatars.laravel.cloud",
	Credentials: config.AWSCredentials{
		AccessKeyID:     env.String("CLOUD_BUCKET_KEY", ""),
		SecretAccessKey: env.String("CLOUD_BUCKET_SECRET", ""),
	},
}
```

<a name="s3-compatible-disks"></a>
<!-- ### S3-compatible disks -->
### S3-compatible disks

<!-- To store files in Amazon S3, fill in the `AWS_*` variables in your `.env` file. Setting `AWS_BUCKET` adds the `s3` disk: -->
Amazon S3にファイルを保存するには、`.env`ファイルの`AWS_*`変数を設定します。`AWS_BUCKET`を設定すると、`s3`ディスクが追加されます:

```ini
FILESYSTEM_DISK=s3

AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your-bucket
```

<!-- Laravel talks to S3 over its HTTP API and signs each request itself, so you don't need an AWS SDK. On a server that runs with an IAM role, such as an EC2 instance, an ECS task, or an EKS pod, leave out the keys, and Laravel finds the role's credentials, as [AWS credentials](#aws-credentials) describes. -->
LaravelはHTTP API経由でS3と通信し、各リクエストに自ら署名するため、AWS SDKは必要ありません。EC2インスタンス、ECSタスク、EKSポッドなど、IAMロールを使用して動作するサーバーでは、キーを省略すると、[AWS credentials](#aws-credentials)の説明に従ってLaravelがロールの認証情報を見つけます。

<!-- The `s3` disk also works with other S3-compatible services, such as Cloudflare R2, DigitalOcean Spaces, and MinIO. Set `AWS_ENDPOINT` to the service's endpoint. MinIO and some other services also need `AWS_USE_PATH_STYLE_ENDPOINT`: -->
`s3`ディスクは、Cloudflare R2、DigitalOcean Spaces、MinIOなど、ほかのS3互換サービスでも動作します。`AWS_ENDPOINT`にサービスのエンドポイントを設定します。MinIOや一部のサービスでは、`AWS_USE_PATH_STYLE_ENDPOINT`も必要です:

```ini
AWS_ENDPOINT=https://objects.example.com
AWS_USE_PATH_STYLE_ENDPOINT=true
AWS_URL=https://cdn.example.com
```

<!-- `AWS_URL` is the start of the disk's [public URLs](#file-urls), such as your CDN's URL. Your bucket's policy decides who may download its files. Laravel never changes a file's permissions, so a public URL to a file in a private bucket doesn't make the file downloadable. -->
`AWS_URL`は、CDNのURLなど、ディスクの[public URLs](#file-urls)の先頭部分です。バケット内のファイルを誰がダウンロードできるかは、バケットのポリシーによって決まります。Laravelはファイルの権限を一切変更しないため、プライベートバケット内のファイルに公開URLがあっても、そのファイルをダウンロードできるようにはなりません。

<!-- For Cloudflare R2, set `AWS_ENDPOINT` to your account's endpoint, `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`, and `AWS_DEFAULT_REGION` to `auto`. -->
Cloudflare R2の場合は、`AWS_ENDPOINT`にアカウントのエンドポイントである`https://<ACCOUNT_ID>.r2.cloudflarestorage.com`を、`AWS_DEFAULT_REGION`に`auto`を設定します。

<!-- To add another S3 disk, such as a second bucket, add a `config.S3Disk` in your options' [`configure` function](configuration.md#changing-laravels-configuration), and read the disk's keys from the `env` that `configure` receives: -->
2つ目のバケットなど、別のS3ディスクを追加するには、オプションの[`configure` function](configuration.md#changing-laravels-configuration)に`config.S3Disk`を追加し、`configure`が受け取る`env`からディスクのキーを読み取ります:

```go
cfg.Filesystems.Disks["documents"] = config.S3Disk{
	Bucket: "acme-documents",
	Region: "eu-west-1",
	URL:    "https://documents.example.com",
	Credentials: config.AWSCredentials{
		AccessKeyID:     env.String("DOCUMENTS_ACCESS_KEY_ID", ""),
		SecretAccessKey: env.String("DOCUMENTS_SECRET_ACCESS_KEY", ""),
	},
}
```

<a name="aws-credentials"></a>
<!-- #### AWS credentials -->
#### AWS credentials

<!-- Long-lived access keys in `.env` work, but on AWS you'll usually give the server an IAM role instead, so there's no secret to copy around or rotate. When a disk has no keys, Laravel finds credentials where the AWS command line tool does: the `AWS_*` environment variables, the profile that `AWS_PROFILE` names, and the role that EC2, ECS, or EKS gives the server. On those platforms, attaching the role is the only step, and Laravel refreshes the role's temporary credentials before they expire. -->
`.env`に設定した長期アクセスキーも使用できますが、AWSでは通常、代わりにサーバーにIAMロールを付与するため、シークレットをあちこちにコピーしたり、ローテーションしたりする必要がありません。ディスクにキーが設定されていない場合、LaravelはAWSコマンドラインツールと同じ場所、つまり`AWS_*`環境変数、`AWS_PROFILE`で指定されたプロファイル、EC2、ECS、EKSがサーバーに付与するロールから認証情報を見つけます。これらのプラットフォームでは、ロールをアタッチするだけで済み、Laravelはロールの一時的な認証情報を有効期限が切れる前に更新します。

<!-- On your own machine, `AWS_PROFILE` lets you work as a profile you already use with the AWS command line tool, including one you log in to with `aws sso login`: -->
自分のマシンでは、`AWS_PROFILE` を使うと、`aws sso login` でログインするプロファイルも含め、AWS コマンドラインツールですでに使用しているプロファイルで作業できます。

```ini
AWS_PROFILE=acme-staging
AWS_BUCKET=acme-staging-uploads
```

<!-- When Laravel finds no credentials, or your SSO session has ended, the disk's operations fail with an error that says where Laravel looked or tells you to log in again. The application still starts, so a machine that never uses S3 doesn't need credentials. Without `AWS_DEFAULT_REGION`, Laravel looks for the region in the same places as the credentials, and uses `us-east-1` when nothing sets one. -->
Laravel が認証情報を見つけられない場合や、SSO セッションが終了している場合、ディスクの操作は失敗し、Laravel が探した場所を示すか、再ログインを促すエラーが返されます。アプリケーション自体は起動するため、S3 をまったく使用しないマシンには認証情報は必要ありません。`AWS_DEFAULT_REGION` がない場合、Laravel は認証情報と同じ場所でリージョンを探し、どこにも設定されていなければ `us-east-1` を使用します。

<a name="read-through-disks"></a>
<!-- ### Read-through disks -->
### Read-through disks

<!-- When you move your files from one disk to another, such as from local storage to S3, a read-through disk lets your application keep running while the files move. It reads each file from its primary disk, or from its fallback when the primary doesn't have the file. It writes to the primary: -->
ローカルストレージから S3 への移行など、あるディスクから別のディスクにファイルを移動する際、リードスルーディスクを使うと、ファイルの移動中もアプリケーションを稼働させ続けることができます。各ファイルをプライマリディスクから読み取り、そこにファイルがなければフォールバックから読み取ります。書き込みはプライマリに行います。

```go
cfg.Filesystems.Disks["uploads"] = config.ReadThroughDisk{Primary: "s3", Fallback: "local"}
```

<!-- When a read finds a file on the fallback, the disk copies the file to the primary, so the next read finds it there. If that copy fails, Laravel logs the failure and the read still returns the file. To fail the read instead, set `Promotion` to `config.PromoteRequired`. To leave files on the fallback, set it to `config.PromoteNever`. -->
読み取り時にフォールバックでファイルが見つかると、ディスクはそのファイルをプライマリにコピーするため、次回の読み取りではプライマリで見つかります。コピーが失敗した場合、Laravel はその失敗をログに記録し、読み取りでは引き続きファイルを返します。代わりに読み取りを失敗させるには、`Promotion` を `config.PromoteRequired` に設定します。ファイルをフォールバックに残すには、これを `config.PromoteNever` に設定します。

<!-- Deleting a file deletes it from both disks, so an old copy can't come back from the fallback. Listing a directory lists the primary's files. -->
ファイルを削除すると両方のディスクから削除されるため、古いコピーがフォールバックから戻ってくることはありません。ディレクトリの一覧を取得すると、プライマリのファイルが一覧表示されます。

<a name="obtaining-disk-instances"></a>
<!-- ## Obtaining disk instances -->
## Obtaining disk instances

<!-- The `storage` package's functions work on the default disk. In a handler, pass the request as their context. For example, this handler writes a report to the default disk: -->
`storage` パッケージの関数は、デフォルトディスクに対して動作します。ハンドラー内では、コンテキストとしてリクエストを渡します。たとえば、このハンドラーはデフォルトディスクにレポートを書き込みます。

```go
package reports

import (
	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/web"
)

func Store(r *web.Request) *web.Response {
	err := storage.Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))
	if err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- To use another disk, pass the disk's name to `storage.Use`. The disk that `storage.Use` returns has a method for each of the package's functions: -->
別のディスクを使用するには、`storage.Use` にディスク名を渡します。`storage.Use` が返すディスクには、パッケージの各関数に対応するメソッドがあります。

```go
err := storage.Use("s3").Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))
```

<!-- A call panics when no disk has the name, because disk names come from your code rather than from a request. Outside a request, such as in a [command](console.md) or a [queued job](queues.md), pass the `ctx` you received, and you reach the same disks. -->
指定した名前のディスクが存在しない場合、呼び出しはパニックを起こします。これは、ディスク名がリクエストではなくコードに由来するためです。[command](console.md) や [queued job](queues.md) など、リクエストの外部では、受け取った `ctx` を渡すことで、同じディスクにアクセスできます。

<!-- A few functions take a disk rather than a context, such as `web.DiskDownload`. For those, `storage.From(ctx)` returns the default disk itself, and the disk's `Disk` method returns another disk by its name, as in `storage.From(r).Disk("public")`. -->
`web.DiskDownload` など、一部の関数はコンテキストではなくディスクを受け取ります。その場合、`storage.From(ctx)` はデフォルトのディスク自体を返し、そのディスクの `Disk` メソッドは、`storage.From(r).Disk("public")` のように名前を指定すると別のディスクを返します。

<!-- Paths are relative to the disk's root and use slashes, so on the `local` disk, `reports/monthly.csv` is `storage/app/private/reports/monthly.csv`. -->
パスはディスクのルートからの相対パスで、スラッシュを使用します。そのため、`local` ディスクでは、`reports/monthly.csv` は `storage/app/private/reports/monthly.csv` になります。

<a name="on-demand-disks"></a>
<!-- ### On-demand disks -->
### On-demand disks

<!-- Sometimes you need a disk that your configuration doesn't define, such as a directory that a console command receives as an argument. Pass the disk's configuration to the `Build` method of `storage.From(ctx)`: -->
コンソールコマンドが引数として受け取るディレクトリなど、設定で定義されていないディスクが必要になることがあります。ディスクの設定を `storage.From(ctx)` の `Build` メソッドに渡します:

```go
imports, err := storage.From(ctx).Build(config.LocalDisk{Root: "/var/imports"})
if err != nil {
	return err
}

orders, err := imports.Get(ctx, "orders.csv")
```

<!-- Laravel doesn't serve a built local disk, so the disk has no mount and no URLs. A built disk can still send [downloads](#downloading-files). -->
Laravel は構築されたローカルディスクを配信しないため、そのディスクにはマウントも URL もありません。構築されたディスクでも [downloads](#downloading-files) を送信できます。

<a name="retrieving-files"></a>
<!-- ## Retrieving files -->
## Retrieving files

<!-- `Get` reads a file's contents as bytes, and `JSON` decodes a JSON file into a value you pass, such as a struct of your own settings: -->
`Get` はファイルの内容をバイト列として読み取り、`JSON` は JSON ファイルを、独自の設定を表す構造体など、渡された値にデコードします:

```go
type Settings struct {
	Theme         string `json:"theme"`
	Notifications bool   `json:"notifications"`
}

contents, err := storage.Get(r, "reports/monthly.csv")

var settings Settings
err = storage.JSON(r, "settings.json", &settings)
```

<!-- `Get` and `JSON` read the whole file into memory, so they refuse a file over 8 MiB with an error that matches `storage.ErrTooLarge`. To read a larger file, raise the limit with `GetWithLimit`, or [stream](#streaming-large-files) the file: -->
`Get` と `JSON` はファイル全体をメモリに読み込むため、8 MiB を超えるファイルは `storage.ErrTooLarge` に一致するエラーで拒否します。より大きなファイルを読み取るには、`GetWithLimit` で上限を引き上げるか、ファイルを [stream](#streaming-large-files) します:

```go
contents, err := storage.GetWithLimit(r, "exports/orders.csv", 32<<20)
```

<!-- `Exists` and `Missing` tell you whether a file is there: -->
`Exists` と `Missing` は、ファイルが存在するかどうかを返します:

```go
exists, err := storage.Exists(r, "reports/monthly.csv")
```

<!-- Reading a missing file fails with an error that matches `fs.ErrNotExist`. When a handler returns that error, the visitor sees a server error, because a file your application expects is usually one it stored itself. When the request names the file, answer with a `404` instead: -->
存在しないファイルの読み取りは、`fs.ErrNotExist` に一致するエラーで失敗します。ハンドラがそのエラーを返すと、訪問者にはサーバーエラーが表示されます。これは、アプリケーションが存在を想定しているファイルは、通常、そのアプリケーション自身が保存したものだからです。リクエストでファイル名が指定されている場合は、代わりに `404` で応答します:

```go
package reports

import (
	"errors"
	"io/fs"
	"net/http"

	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/web"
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

<!-- The disk that `storage.From(ctx)` returns is also an `fs.FS`, so you may pass the disk to `fs.ReadFile` or to anything else that reads from an `fs.FS`, such as a mail attachment. Reads through `fs.FS` have no deadline, so in a handler, prefer the functions above, which take the request's context. -->
`storage.From(ctx)` が返すディスクは `fs.FS` でもあるため、`fs.ReadFile` や、メールの添付ファイルなど、`fs.FS` から読み取るその他のものに渡すことができます。`fs.FS` を介した読み取りには期限がないため、ハンドラーでは、リクエストのコンテキストを受け取る上記の関数を優先して使用してください。

<a name="downloading-files"></a>
<!-- ### Downloading files -->
### Downloading files

<!-- To send a file to the user, return `web.DiskDownload` from a handler. The browser saves the file under the name you give it, or under the last segment of its path when the name is `""`. To show the file in the browser instead, such as a PDF or an image, return `web.DiskFile`. Both answer with a `404` when the file is missing: -->
ユーザーにファイルを送信するには、ハンドラーから `web.DiskDownload` を返します。ブラウザーは指定した名前でファイルを保存します。名前が `""` の場合は、パスの最後のセグメントを名前として使用します。PDF や画像などのファイルをブラウザー内に表示するには、代わりに `web.DiskFile` を返します。どちらもファイルが存在しない場合は `404` で応答します。

```go
package invoices

import (
	"fmt"

	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/web"
)

func Download(r *web.Request) *web.Response {
	// Check that the user may see the invoice...

	return web.DiskDownload(storage.From(r), fmt.Sprintf("invoices/%s.pdf", r.PathValue("invoice")), "Invoice.pdf")
}
```

<!-- Because every download goes through your handler, you may check the user's permission each time. Use a download for private files, such as invoices, rather than a URL that anyone could share. Both responses support range requests, so a browser can resume a large download or skip ahead in a video. -->
すべてのダウンロードがハンドラーを経由するため、毎回ユーザーの権限を確認できます。請求書などの非公開ファイルには、誰でも共有できる URL ではなく、ダウンロードを使用してください。どちらのレスポンスも範囲リクエストをサポートしているため、ブラウザーは大きなファイルのダウンロードを再開したり、動画の先の位置に移動したりできます。

<a name="file-urls"></a>
<!-- ### File URLs -->
### File URLs

<!-- When anyone may download a file, such as a user's avatar, you may link to the file directly. `URL` returns a file's public URL on the `public` disk, on other local disks with `Public` set, on public Laravel Cloud buckets, and on S3 disks: -->
ユーザーのアバターなど、誰でもダウンロードできるファイルには、直接リンクできます。`URL` は、`public` ディスク、`Public` が設定されたその他のローカルディスク、公開 Laravel Cloud バケット、および S3 ディスク上のファイルの公開 URL を返します。

```go
link, err := storage.Use("public").URL(r, "avatars/1.png")
```

<!-- On the `public` disk, this URL is `https://example.com/storage/avatars/1.png`, on the host the request arrived at. On a public Laravel Cloud bucket, the URL is on the bucket's public domain. On an S3 disk, the URL starts with `AWS_URL` when you set it, and with the bucket's own URL otherwise. A disk without public URLs, such as a private Laravel Cloud bucket, fails with an error that matches `errors.ErrUnsupported`. -->
`public` ディスクでは、この URL はリクエストを受信したホスト上の `https://example.com/storage/avatars/1.png` になります。公開 Laravel Cloud バケットでは、URL はバケットの公開ドメイン上にあります。S3 ディスクでは、`AWS_URL` を設定した場合、URL はその値で始まり、それ以外の場合はバケット自体の URL で始まります。非公開の Laravel Cloud バケットなど、公開 URL を持たないディスクでは、`errors.ErrUnsupported` に一致するエラーで失敗します。

<a name="temporary-urls"></a>
<!-- ### Temporary URLs -->
### Temporary URLs

<!-- To share a private file for a short time, create a temporary URL. Anyone with the URL may download the file until it expires, so check the user's permission before you give one out: -->
非公開ファイルを短時間共有するには、一時 URL を作成します。URL を知っている人は誰でも有効期限が切れるまでファイルをダウンロードできるため、URL を渡す前にユーザーの権限を確認してください。

```go
link, err := storage.TemporaryURL(r, "invoices/1.pdf", 5*time.Minute)
```

<!-- On a local disk, Laravel signs the URL with your application key and serves the file from the disk's mount, so a local disk needs a [mount](#the-public-disk) for temporary URLs. On S3 and Laravel Cloud, the URL takes the browser straight to your bucket, for up to a week. -->
ローカルディスクでは、Laravel はアプリケーションキーで URL に署名し、ディスクのマウントからファイルを配信するため、一時 URL を使用するにはローカルディスクに [mount](#the-public-disk) が必要です。S3 と Laravel Cloud では、この URL は最長 1 週間、ブラウザーをバケットに直接アクセスさせます。

<!-- A browser may also upload a file straight to a disk. On S3 and Laravel Cloud, this keeps large files, such as videos, from passing through your application. `TemporaryUploadURL` returns the URL, along with the method and headers that the browser must send unchanged: -->
ブラウザーからディスクに直接ファイルをアップロードすることもできます。S3 と Laravel Cloud では、これにより動画などの大きなファイルがアプリケーションを経由するのを防げます。`TemporaryUploadURL` は、URL とともに、ブラウザーが変更せずに送信する必要のあるメソッドとヘッダーを返します。

```go
upload, err := storage.TemporaryUploadURL(r, "incoming/video.mp4", 5*time.Minute)
if err != nil {
	return web.Fail(err)
}

return web.JSON(map[string]any{"url": upload.URL, "method": upload.Method, "headers": upload.Header})
```

<!-- On a local disk, the upload counts against the [uploads limit](routing.md#request-limits), 16 MiB by default. -->
ローカルディスクでは、アップロードは [uploads limit](routing.md#request-limits) の上限に算入されます。デフォルトでは 16 MiB です。

<a name="file-metadata"></a>
<!-- ### File metadata -->
### File metadata

<!-- `Size`, `LastModified`, and `MimeType` each return one of a file's details: -->
`Size`、`LastModified`、`MimeType` は、それぞれファイルの詳細情報を1つ返します。

```go
size, err := storage.Size(r, "reports/monthly.csv")

modified, err := storage.LastModified(r, "reports/monthly.csv")

mimeType, err := storage.MimeType(r, "reports/monthly.csv")
```

<!-- To read all three in one call, use the `Metadata` method of a disk. It returns a `storage.Metadata` with `Size`, `ContentType`, and `LastModified` fields: -->
1回の呼び出しで3つすべてを取得するには、ディスクの `Metadata` メソッドを使用します。このメソッドは、`Size`、`ContentType`、`LastModified` フィールドを持つ `storage.Metadata` を返します。

```go
metadata, err := storage.From(r).Metadata(r, "reports/monthly.csv")
```

<!-- The MIME type comes from the file's name or from the storage service, not from the file's contents, so don't trust it to tell you what the file holds. -->
MIME タイプはファイル名またはストレージサービスから取得され、ファイルの内容から取得されるわけではありません。そのため、ファイルの中身を判断する際に MIME タイプを信用しないでください。

<a name="storing-files"></a>
<!-- ## Storing files -->
## Storing files

<!-- `Put` writes a file's contents, and replaces any file already at the path: -->
`Put` はファイルの内容を書き込み、そのパスにすでにファイルがある場合は置き換えます。

```go
err := storage.Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))
```

<a name="streaming-large-files"></a>
<!-- ### Streaming large files -->
### Streaming large files

<!-- `Put` holds the whole file in memory. For a large file, such as a video or a database export, use `WriteStream`, which writes the contents of an `io.Reader` as they arrive, so the file never has to fit in memory. For example, this function, which an import command calls, [streams](http-client.md#streaming-responses) a large export from a partner's API to S3: -->
`Put` はファイル全体をメモリに保持します。動画やデータベースのエクスポートなどの大きなファイルには、`WriteStream` を使用してください。これは `io.Reader` の内容を到着次第書き込むため、ファイル全体がメモリに収まる必要はありません。たとえば、インポートコマンドから呼び出される次の関数は、パートナーの API からの大きなエクスポートを S3 に [streams](http-client.md#streaming-responses) します。

```go
package commands

import (
	"context"
	"net/http"

	"github.com/laravel/go-framework/httpclient"
	"github.com/laravel/go-framework/storage"
)

func importOrders(ctx context.Context) error {
	res, err := httpclient.EnsureSuccessful().Stream(ctx, http.MethodGet, "https://partner.example.com/exports/orders.csv")
	if err != nil {
		return err
	}
	defer res.Body.Close()

	return storage.Use("s3").WriteStream(ctx, "exports/orders.csv", res.Body)
}
```

<!-- To read a large file, open it with `ReadStream`, whatever its size. The `*storage.File` that `ReadStream` returns is an `io.ReadSeekCloser`, so you may pass the file to anything that reads an `io.Reader`, such as `csv.NewReader`, without holding the whole file in memory. Close the file when you're done: -->
大きなファイルを読み取るには、サイズにかかわらず `ReadStream` で開きます。`ReadStream` が返す `*storage.File` は `io.ReadSeekCloser` なので、ファイル全体をメモリに保持せずに、`csv.NewReader` などの `io.Reader` を読み取るものにファイルを渡せます。使い終わったらファイルを閉じてください。

```go
file, err := storage.ReadStream(ctx, "exports/orders.csv")
if err != nil {
	return err
}
defer file.Close()

orders := csv.NewReader(file)

// Read each order...
```

<a name="copying-and-moving-files"></a>
<!-- ### Copying and moving files -->
### Copying and moving files

<!-- `Copy` and `Move` copy or move a file within one disk. `CopyToDisk` and `MoveToDisk` copy or move a file to another disk, at the path you give, or at the same path when you give `""`: -->
`Copy` と `Move` は、同じディスク内でファイルをコピーまたは移動します。`CopyToDisk` と `MoveToDisk` は、別のディスクの指定したパスにファイルをコピーまたは移動します。`""` を指定した場合は、同じパスにコピーまたは移動します。

```go
err := storage.Copy(r, "reports/annual.pdf", "archive/annual.pdf")

err = storage.CopyToDisk(r, "reports/annual.pdf", storage.Use("s3"), "")
err = storage.Use("local").MoveToDisk(r, "reports/annual.pdf", storage.Use("s3"), "archive/annual.pdf")
```

<!-- Moving a file to another disk copies the file, then deletes the original. If the copy fails, the original stays where it was. -->
ファイルを別のディスクに移動すると、ファイルがコピーされてから元のファイルが削除されます。コピーに失敗した場合、元のファイルは元の場所に残ります。

<a name="file-uploads"></a>
<!-- ### File uploads -->
### File uploads

<!-- Most files that your users send you, such as avatars and documents, arrive as uploads. Declare the upload as a `*web.Upload` field of a [validated struct](validation.md#files), then call `Store` with a disk and a directory. `Store` saves the file in that directory under a random name, and gives the name an extension that matches the file's contents. `Store` returns the file's path on the disk, which you keep in your database. For example, say your `User` model has an `AvatarPath` field for an `avatar_path` column: -->
アバターやドキュメントなど、ユーザーが送信するファイルのほとんどは、アップロードとして届きます。アップロードを[validated struct](validation.md#files)の`*web.Upload`フィールドとして宣言し、ディスクとディレクトリを指定して`Store`を呼び出します。`Store`は、そのディレクトリにランダムな名前でファイルを保存し、ファイルの内容に合った拡張子を名前に付けます。`Store`はディスク上のファイルのパスを返すので、それをデータベースに保存します。たとえば、`User`モデルに`avatar_path`カラム用の`AvatarPath`フィールドがあるとします。

```go
package avatars

import (
	"github.com/laravel/go-framework/db"
	"github.com/laravel/go-framework/model"
	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/validation"
	"github.com/laravel/go-framework/validation/rule"
	"github.com/laravel/go-framework/web"

	"app/models"
)

type UpdateAvatar struct {
	Avatar *web.Upload `json:"avatar"`
}

func (UpdateAvatar) Rules() validation.Rules {
	return validation.Rules{
		"avatar": {rule.Required, rule.Image, rule.Max(2048)},
	}
}

func Update(r *web.Request) *web.Response {
	var form UpdateAvatar
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	path, err := form.Avatar.Store(r, storage.Use("public"), "avatars")
	if err != nil {
		return web.Fail(err)
	}

	user := r.User[models.User]()
	if err := model.Update(r, user, db.Values{"avatar_path": path}); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- To store the file on the default disk, pass `storage.From(r)`, and for another disk, pass `storage.Use` with the disk's name. To choose the file's name yourself, use `StoreAs`. For example, this handler, for the route `POST /users/{user}/avatar`, names each user's avatar after the user's ID: -->
ファイルをデフォルトのディスクに保存するには`storage.From(r)`を渡し、別のディスクに保存するにはディスク名を指定して`storage.Use`を渡します。ファイル名を自分で指定するには、`StoreAs`を使います。たとえば、ルート`POST /users/{user}/avatar`に対応するこのハンドラーは、各ユーザーのアバターにそのユーザーのIDを使って名前を付けます。

```go
import (
	"fmt"
	"net/http"

	"github.com/laravel/go-framework/storage"
	"github.com/laravel/go-framework/web"
)

func UpdateFor(r *web.Request) *web.Response {
	// Check that the visitor may change this user's avatar...

	id, err := r.PathInt("user")
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	var form UpdateAvatar
	if err := r.Validate(&form); err != nil {
		return web.Fail(err)
	}

	name := fmt.Sprintf("%d.%s", id, form.Avatar.Extension())
	if _, err := form.Avatar.StoreAs(r, storage.Use("public"), "avatars", name); err != nil {
		return web.Fail(err)
	}

	return web.Back()
}
```

<!-- `Extension` comes from the file's bytes, not from the name the user gave the file, so a user can't choose the extension. Once the `Image` rule passes, the extension is always an image type, such as `png` or `jpg`. -->
`Extension`は、ユーザーがファイルに付けた名前ではなく、ファイルのバイト列から決まるため、ユーザーは拡張子を選べません。`Image`ルールに合格すると、拡張子は必ず`png`や`jpg`などの画像形式になります。

<!-- Never pass the upload's `Name` to `StoreAs`. The user chooses that name, so one user could name their upload after another user's avatar and replace it. To learn more about reading an upload's other details, check out the requests guide's section on [files](requests.md#files). -->
アップロードの`Name`を`StoreAs`に渡してはいけません。この名前はユーザーが選ぶため、あるユーザーが別のユーザーのアバターと同じ名前をアップロードに付けて、そのアバターを置き換えてしまう可能性があります。アップロードのその他の詳細を読み取る方法については、リクエストガイドの[files](requests.md#files)のセクションを参照してください。

<a name="deleting-files"></a>
<!-- ## Deleting files -->
## Deleting files

<!-- `Delete` removes a file. Deleting a file that isn't there succeeds: -->
`Delete`はファイルを削除します。存在しないファイルを削除しても成功します。

```go
err := storage.Delete(r, "avatars/1.png")
```

<a name="directories"></a>
<!-- ## Directories -->
## Directories

<!-- `Files` lists the files in a directory, and `AllFiles` also lists the files in the directory's subdirectories. `Directories` lists a directory's subdirectories, and `AllDirectories` also lists the subdirectories inside them. Each function returns an iterator of paths and errors, which you range over: -->
`Files`はディレクトリ内のファイルを一覧表示し、`AllFiles`はそのディレクトリのサブディレクトリ内のファイルも一覧表示します。`Directories`はディレクトリのサブディレクトリを一覧表示し、`AllDirectories`はそれらの中にあるサブディレクトリも一覧表示します。各関数はパスとエラーのイテレーターを返すので、rangeで反復処理します。

```go
for path, err := range storage.Files(r, "reports") {
	if err != nil {
		return web.Fail(err)
	}
	// ...
}
```

<!-- `MakeDirectory` creates a directory, `DirectoryExists` tells you whether a directory is there, and `DeleteDirectory` deletes a directory with everything in it: -->
`MakeDirectory`はディレクトリを作成し、`DirectoryExists`はディレクトリが存在するかどうかを返し、`DeleteDirectory`はディレクトリをその中身すべてとともに削除します。

```go
err := storage.MakeDirectory(r, "reports/2026")

exists, err := storage.DirectoryExists(r, "reports/2026")

err = storage.DeleteDirectory(r, "reports/2025")
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- A test shouldn't touch your real files. Pass `laraveltest.FakeDisk` when you build the client, and Laravel replaces the disks you name with empty temporary directories for the test, even disks that use S3. Then `client.Disk` returns a disk with assertions about its files. For example, this test uploads an avatar to the `UpdateFor` handler from [File uploads](#file-uploads): -->
テストでは実際のファイルに触れるべきではありません。クライアントを作成するときに `laraveltest.FakeDisk` を渡すと、Laravel は指定したディスクを、テスト用の空の一時ディレクトリに置き換えます。S3 を使用するディスクも対象です。その後、`client.Disk` は、ファイルに関するアサーションを備えたディスクを返します。たとえば、このテストは [File uploads](#file-uploads) の `UpdateFor` ハンドラーにアバターをアップロードします。

```go
package feature_test

import (
	"os"
	"testing"

	"github.com/laravel/go-framework/laraveltest"
	"github.com/laravel/go-framework/webtest"

	"app/tests"
)

func TestUsersCanUploadAnAvatar(t *testing.T) {
	client := tests.New(t, laraveltest.FakeDisk("public"))

	avatar, err := os.ReadFile("testdata/avatar.png")
	if err != nil {
		t.Fatal(err)
	}

	client.Upload("/users/1/avatar", nil, webtest.File{Field: "avatar", Name: "avatar.png", Content: avatar})

	client.Disk("public").AssertExists("avatars/1.png")
}
```

<!-- `AssertMissing` checks that a file isn't there, and `AssertContents` checks a file's contents. A faked disk keeps its mount, so its URLs still work, and a faked S3 disk serves its files at `/<name>`. Each test's fake is a directory of its own, so tests that run at the same time never share files. To learn more about sending other kinds of request, check out the [testing guide](testing.md#making-requests). -->
`AssertMissing` はファイルが存在しないことを確認し、`AssertContents` はファイルの内容を確認します。フェイクのディスクはマウントを維持するため、URL は引き続き機能します。また、フェイクの S3 ディスクは `/<name>` でファイルを配信します。各テストのフェイクには専用のディレクトリがあるため、同時に実行されるテストがファイルを共有することはありません。ほかの種類のリクエストを送信する方法について詳しくは、[testing guide](testing.md#making-requests) を参照してください。
