<!-- # File Storage -->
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
<!-- ## Introduction -->
## Introduction

<!-- Applications store all kinds of files, such as avatars that users upload, invoices you generate, and exports for a nightly report. The `storage` package gives you one API for files on your server's disk, in [Laravel Cloud Object Storage](#laravel-cloud-object-storage), and in S3-compatible object storage, so the code that reads and writes a file stays the same whether the file lives on your server or in the cloud. -->
アプリケーションは、ユーザーがアップロードするアバター、生成した請求書、夜間レポート用のエクスポートなど、さまざまなファイルを保存します。`storage`パッケージは、サーバーのディスク、[Laravel Cloud Object Storage](#laravel-cloud-object-storage)、S3互換オブジェクトストレージのファイルを単一のAPIで扱います。そのため、ファイルがサーバーとクラウドのどちらにあっても、読み書きするコードは変わりません。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- Files live on named disks, and each disk is either a directory on your server or a bucket in S3-compatible storage. The `FILESYSTEM_DISK` environment variable names the default disk, which the `storage` package's functions use. Laravel defines three disks for you: -->
ファイルは名前付きのディスクに保存されます。各ディスクは、サーバー上のディレクトリか、S3互換ストレージのバケットです。`FILESYSTEM_DISK`環境変数は、`storage`パッケージの関数が使用するデフォルトディスクの名前を指定します。Laravelは次の3つのディスクを用意しています。

<!--
| Disk | Location | Access |
| --- | --- | --- |
| `local` | `storage/app/private` (the default disk). | Your handlers and [temporary URLs](#temporary-urls). |
| `public` | `storage/app/public`. | Anyone, from `/storage`. |
| `s3` | The bucket that the `AWS_*` variables configure, once you set `AWS_BUCKET`. | Whoever your bucket's policy allows. |
-->
| ディスク | 場所 | アクセス |
| --- | --- | --- |
| `local` | `storage/app/private`（デフォルトのディスク）。 | アプリケーションのハンドラーと[temporary URLs](#temporary-urls)。 |
| `public` | `storage/app/public`。 | 誰でも`/storage`からアクセス可能。 |
| `s3` | `AWS_BUCKET` を設定すると、`AWS_*` 変数によって構成されるバケット。 | バケットのポリシーで許可されているすべてのユーザー。 |

<!-- Most applications only need these disks. To add another disk (for example, a directory for documents), add it to `cfg.Filesystems.Disks` in the [`configure` function](configuration.md#changing-laravels-configuration) of your application's options, which Laravel runs for your application and its tests. A local disk's root is relative to your application's [base path](configuration.md#the-base-path): -->
ほとんどのアプリケーションでは、これらのディスクだけで十分です。別のディスク（たとえば、ドキュメント用のディレクトリ）を追加するには、アプリケーションのオプションの [`configure` function](configuration.md#changing-laravels-configuration) 内で `cfg.Filesystems.Disks` に追加します。Laravel は、アプリケーションとそのテストのためにこれを実行します。ローカルディスクのルートは、アプリケーションの [base path](configuration.md#the-base-path) からの相対パスです:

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
<!-- ### The public disk -->
### The public disk

<!-- The `public` disk stores files that anyone may download, like user avatars. Laravel serves its files at `/storage`, so a file stored at `avatars/1.png` is served at `https://example.com/storage/avatars/1.png`. -->
`public` ディスクには、ユーザーのアバターなど、誰でもダウンロードできるファイルを保存します。Laravel はそのファイルを `/storage` で配信するため、`avatars/1.png` に保存されたファイルは `https://example.com/storage/avatars/1.png` で配信されます。

<!-- A local disk that you add isn't served over HTTP until you give it a `Mount`, the URL path that serves the disk's files. With only a mount, the disk's files download only through [temporary URLs](#temporary-urls). Set `Public` to let anyone download them directly: -->
追加したローカルディスクは、そのファイルを配信する URL パスである `Mount` を指定するまで、HTTP 経由で配信されません。マウントだけを指定した場合、ディスクのファイルは [temporary URLs](#temporary-urls) 経由でのみダウンロードできます。誰でも直接ダウンロードできるようにするには、`Public` を設定します:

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

<!-- With this configuration, anyone may download a file stored at `banners/hero.png` on the `images` disk from `https://example.com/images/banners/hero.png`, while files on the `documents` disk download from `/documents` only through temporary URLs. -->
この設定では、`images`ディスクの`banners/hero.png`に保存したファイルを、誰でも`https://example.com/images/banners/hero.png`からダウンロードできます。一方、`documents`ディスクのファイルは、一時URL経由でのみ`/documents`からダウンロードできます。

<!-- If one of your application's routes matches a request for a file, your route takes precedence. For example, `/{locale}/about` handles `/storage/about`. A broader wildcard route such as `/{path...}` still leaves files under `/storage` to the disk. -->
アプリケーションのルートのいずれかがファイルへのリクエストに一致する場合、そのルートが優先されます。例えば、`/{locale}/about`は`/storage/about`を処理します。`/{path...}`のような、より広範なワイルドカードルートの場合でも、`/storage`配下のファイルはディスクに任されます。

<a name="laravel-cloud-object-storage"></a>
<!-- ### Laravel Cloud Object Storage -->
### Laravel Cloud Object Storage

<!-- When you deploy to [Laravel Cloud](https://laravel.com/cloud), keep uploaded and generated files in [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) buckets rather than on the server's disk, because each deploy starts with a fresh disk and your instances don't share one. Laravel Cloud Object Storage works out of the box, with no AWS SDK to install. -->
[Laravel Cloud](https://laravel.com/cloud) にデプロイする場合は、アップロードされたファイルや生成されたファイルを、サーバーのディスクではなく [Laravel Cloud Object Storage](https://laravel.com/cloud/docs/resources/object-storage) のバケットに保存してください。デプロイのたびに新しいディスクで開始され、インスタンス間でディスクが共有されないためです。Laravel Cloud Object Storage はそのまま利用でき、AWS SDK をインストールする必要はありません。

<!-- When you attach a bucket to an environment in the Laravel Cloud dashboard, Laravel adds a disk for the bucket under the disk name you chose. That disk replaces any built-in disk with the same name (`local` or `public`, for example), so your application may use local disks in development and Cloud buckets in production without changing your code. If you mark a bucket as the environment's default disk in the dashboard, the `storage` package's functions use that bucket. -->
Laravel Cloud ダッシュボードで環境にバケットを接続すると、Laravel は選択したディスク名でそのバケット用のディスクを追加します。このディスクは、同じ名前の組み込みディスク（たとえば `local` や `public`）を置き換えるため、コードを変更せずに、開発環境ではローカルディスクを、本番環境では Cloud バケットを使用できます。ダッシュボードでバケットを環境のデフォルトディスクに指定すると、`storage` パッケージの関数はそのバケットを使用します。

<!-- A bucket's visibility applies to all of its files. Files in a public bucket have [public URLs](#file-urls) on the bucket's public domain, while files in a private bucket download only through [temporary URLs](#temporary-urls), which last up to seven days. If your application stores both public and private files, attach a private bucket as the default disk and a public bucket named `public`. -->
バケットの公開設定は、その中のすべてのファイルに適用されます。公開バケット内のファイルには、バケットの公開ドメイン上に [public URLs](#file-urls) があります。一方、非公開バケット内のファイルは、有効期間が最大7日間の [temporary URLs](#temporary-urls) 経由でのみダウンロードできます。アプリケーションで公開ファイルと非公開ファイルの両方を保存する場合は、非公開バケットをデフォルトディスクとして接続し、`public` という名前の公開バケットを接続してください。

<!-- To reach a Laravel Cloud bucket from outside Laravel Cloud (during local development, for instance), add a `config.CloudDisk` in your `configure` function with the bucket's name, endpoint, and access keys from the dashboard. Leave out `URL` for a private bucket: -->
Laravel Cloud の外部から（たとえばローカル開発中に）Laravel Cloud バケットにアクセスするには、ダッシュボードにあるバケット名、エンドポイント、アクセスキーを指定した `config.CloudDisk` を `configure` 関数内に追加します。非公開バケットの場合は `URL` を省略してください:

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
<!-- ### S3-compatible disks -->
### S3-compatible disks

<!-- To store files in Amazon S3 or another S3-compatible object store, set the `AWS_*` variables in your `.env` file. Setting `AWS_BUCKET` adds the `s3` disk, and Laravel signs its requests to S3 itself, so there's no AWS SDK to install. If you leave out the access key and secret, Laravel finds [credentials](#aws-credentials) the way the AWS command line tool does, including from an EC2 or ECS IAM role: -->
Amazon S3 または他の S3 互換オブジェクトストアにファイルを保存するには、`.env` ファイルで `AWS_*` 変数を設定します。`AWS_BUCKET` を設定すると `s3` ディスクが追加されます。Laravel 自体が S3 へのリクエストに署名するため、AWS SDK をインストールする必要はありません。アクセスキーとシークレットを省略すると、Laravel は AWS コマンドラインツールと同じ方法で [credentials](#aws-credentials) を検索します。これには、EC2 または ECS の IAM ロールからの取得も含まれます:

```ini
FILESYSTEM_DISK=s3

AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret
AWS_DEFAULT_REGION=us-east-1
AWS_BUCKET=your-bucket
```

<!-- The `s3` disk works with any S3-compatible service, including Cloudflare R2, DigitalOcean Spaces, and MinIO. Set `AWS_ENDPOINT` to your provider's endpoint, and enable `AWS_USE_PATH_STYLE_ENDPOINT` for providers like MinIO that require path-style URLs. For Cloudflare R2, also set `AWS_DEFAULT_REGION` to `auto`: -->
`s3`ディスクは、Cloudflare R2、DigitalOcean Spaces、MinIOなど、あらゆるS3互換サービスで動作します。`AWS_ENDPOINT`をプロバイダーのエンドポイントに設定し、MinIOのようにパス形式のURLを必要とするプロバイダーでは`AWS_USE_PATH_STYLE_ENDPOINT`を有効にしてください。Cloudflare R2では、`AWS_DEFAULT_REGION`も`auto`に設定してください:

```ini
AWS_ENDPOINT=https://objects.example.com
AWS_USE_PATH_STYLE_ENDPOINT=true
AWS_URL=https://cdn.example.com
```

<!-- `AWS_URL` sets the start of the disk's [public file URLs](#file-urls), like your CDN's domain. Your bucket's policy controls whether its files are publicly readable. Laravel never changes a file's permissions, so a public URL to a file in a private bucket doesn't expose the file. -->
`AWS_URL`は、CDNのドメインなど、ディスクの[public file URLs](#file-urls)の先頭部分を設定します。ファイルを誰でも読み取れるかどうかは、バケットのポリシーによって制御されます。Laravelはファイルの権限を変更しないため、非公開バケット内のファイルに公開URLがあっても、そのファイルが公開されることはありません。

<!-- To configure another S3 bucket, add a `config.S3Disk` in your `configure` function. You may also set `Credentials`, `Endpoint`, `PathStyle`, and `URL` to customize the disk: -->
別のS3バケットを設定するには、`configure`関数に`config.S3Disk`を追加します。`Credentials`、`Endpoint`、`PathStyle`、`URL`を設定して、ディスクをカスタマイズすることもできます:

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
<!-- #### Timeouts -->
#### Timeouts

<!-- By default, an S3 disk waits up to 30 seconds to open a TCP connection and has no request timeout. To change these limits, set `ConnectTimeout` and `Timeout` on your `config.S3Disk`: -->
デフォルトでは、S3 ディスクは TCP 接続の確立を最大30秒待機し、リクエストのタイムアウトは設定されていません。これらの制限を変更するには、`config.S3Disk`に`ConnectTimeout`と`Timeout`を設定します。

```go
cfg.Filesystems.Disks["documents"] = config.S3Disk{
	Bucket:         "acme-documents",
	Region:         "eu-west-1",
	ConnectTimeout: 5 * time.Second,
	Timeout:        30 * time.Second,
}
```

<!-- `Timeout` applies to each request, including the time it takes to send the file. For multipart uploads, each part gets its own timeout. For downloads, the timeout ends when S3 returns the response headers, so you can take longer to read the file. -->
`Timeout`はファイルの送信にかかる時間を含め、各リクエストに適用されます。マルチパートアップロードでは、各パートにそれぞれタイムアウトが設定されます。ダウンロードでは、S3 がレスポンスヘッダを返すとタイムアウトが終了するため、ファイルの読み取りにはさらに時間をかけることができます。

<a name="s3-encryption-and-storage-class"></a>
<!-- #### Encryption and storage class -->
#### Encryption and storage class

<!-- If your bucket's policy rejects uploads that don't request server-side encryption, every write from a default S3 disk fails with `AccessDenied`. To request encryption for every file a disk stores, set `ServerSideEncryption` on your `config.S3Disk`. You may also choose the KMS key that encrypts the files, and a cheaper storage class for files you rarely read: -->
バケットのポリシーがサーバー側の暗号化を要求しないアップロードを拒否する場合、デフォルトの S3 ディスクからのすべての書き込みは `AccessDenied` で失敗します。ディスクに保存するすべてのファイルに対して暗号化を要求するには、`config.S3Disk` の `ServerSideEncryption` を設定します。ファイルの暗号化に使用する KMS キーや、読み取る頻度の低いファイル向けの安価なストレージクラスを選択することもできます：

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

<!-- If you'd rather use keys that S3 manages, set `ServerSideEncryption` to `AES256` and leave out `KMSKeyID` and `BucketKeyEnabled`. `BucketKeyEnabled` turns on an S3 Bucket Key, which lowers your KMS costs by making fewer requests to KMS. -->
S3 が管理するキーを使用する場合は、`ServerSideEncryption` を `AES256` に設定し、`KMSKeyID` と `BucketKeyEnabled` を省略します。`BucketKeyEnabled` は S3 Bucket Key を有効にします。これにより KMS へのリクエストが減り、KMS のコストが削減されます。

<a name="aws-credentials"></a>
<!-- #### AWS credentials -->
#### AWS credentials

<!-- On AWS, you'll usually give the server an IAM role rather than copying long-lived keys into `.env`. When a disk has no keys, Laravel looks for credentials in the `AWS_*` environment variables, then the profile that `AWS_PROFILE` names, then the role that EC2, ECS, or EKS gives the server, and refreshes a role's temporary credentials before they expire. Without `AWS_DEFAULT_REGION`, Laravel looks for the region in the same places, and uses `us-east-1` when nothing sets one. -->
AWSでは、通常、長期キーを`.env`にコピーする代わりに、サーバーにIAMロールを付与します。ディスクにキーがない場合、Laravelは`AWS_*`環境変数、`AWS_PROFILE`が指定するプロファイル、EC2・ECS・EKSがサーバーに付与するロールの順に認証情報を探します。ロールの一時認証情報は、有効期限が切れる前に更新します。`AWS_DEFAULT_REGION`がない場合、同じ場所からリージョンを探し、指定がなければ`us-east-1`を使用します。

<!-- On your own machine, you may set `AWS_PROFILE` to work as a profile you already use with the AWS command line tool, including one you log in to with `aws sso login`: -->
自分のマシンでは、AWSコマンドラインツールで使用しているプロファイルで動作するように、`AWS_PROFILE`を設定できます。`aws sso login`でログインするプロファイルも利用できます。

```ini
AWS_PROFILE=acme-staging
AWS_BUCKET=acme-staging-uploads
```

<a name="read-through-disks"></a>
<!-- ### Read-through disks -->
### Read-through disks

<!-- When you move your files from one disk to another, such as from local storage to S3, a read-through disk lets your application stay online during the move. Reads check the primary disk first and fall back to the secondary disk when the primary doesn't have the file, while writes always go to the primary disk: -->
ローカルストレージからS3への移行など、ディスク間でファイルを移す場合、リードスルーディスクを使えば移行中もアプリケーションを稼働できます。読み取りではプライマリディスクを先に確認し、ファイルがなければセカンダリディスクにフォールバックします。書き込みは常にプライマリディスクに行います。

```go
cfg.Filesystems.Disks["uploads"] = config.ReadThroughDisk{Primary: "s3", Fallback: "local"}
```

<!-- By default, when a read finds a file on the fallback disk, Laravel copies the file to the primary disk so future reads find it there. If that copy fails, Laravel logs the failure and the read still succeeds, unless you set `Promotion` to `config.PromoteRequired`. To leave files on the fallback disk, set `Promotion` to `config.PromoteNever`. -->
デフォルトでは、読み取りでフォールバックディスクにファイルが見つかると、Laravelは以降の読み取りでプライマリディスクから取得できるように、そのファイルをコピーします。コピーに失敗した場合、Laravelは失敗をログに記録しますが、`Promotion`を`config.PromoteRequired`に設定していなければ、読み取りは成功します。ファイルをフォールバックディスクに残すには、`Promotion`を`config.PromoteNever`に設定してください。

<!-- Deleting a file removes it from both disks, so a stale copy can't resurface from the fallback. -->
ファイルを削除すると両方のディスクから削除されるため、フォールバックにある古いコピーが再び現れることはありません。

<a name="obtaining-disk-instances"></a>
<!-- ## Obtaining disk instances -->
## Obtaining disk instances

<!-- The `storage` package's functions work on your default disk. Each one takes a context first, and in a handler you pass the request. For example, this handler writes a CSV report to the default disk: -->
`storage`パッケージの関数は、デフォルトディスクを操作します。どの関数も最初の引数にコンテキストを取り、ハンドラではリクエストを渡します。たとえば、次のハンドラはデフォルトディスクにCSVレポートを書き込みます。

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

<!-- To target a specific disk, pass its name to `storage.Use`, which returns a disk with a method for each of the package's functions. A call panics when your configuration has no disk with that name: -->
特定のディスクを対象にするには、その名前を`storage.Use`に渡してください。パッケージの各関数に対応するメソッドを持つディスクを返します。設定にその名前のディスクがない場合、呼び出しはパニックを起こします。

```go
err := storage.Use("s3").Put(r, "reports/monthly.csv", []byte("name,total\nTaylor,42\n"))
```

<!-- Storage functions work anywhere your application runs, including handlers, [console commands](console.md), and [queued jobs](queues.md). Outside a handler, pass the `ctx` you received. Paths are relative to the disk's root, so `reports/monthly.csv` on the `local` disk maps to `storage/app/private/reports/monthly.csv`. A path that starts with `/` or contains a `..` segment fails with an error that matches `fs.ErrInvalid`. -->
ストレージ関数は、ハンドラー、[console commands](console.md)、[queued jobs](queues.md)など、アプリケーションが実行されるあらゆる場所で動作します。ハンドラーの外では、受け取った`ctx`を渡してください。パスはディスクのルートからの相対パスなので、`local`ディスク上の`reports/monthly.csv`は`storage/app/private/reports/monthly.csv`に対応します。`/`で始まるパスや`..`セグメントを含むパスは、`fs.ErrInvalid`に一致するエラーで失敗します。

<!-- A few functions take a disk rather than a disk's name, like `web.DiskDownload`. Pass `storage.From(r)` for the default disk, or `storage.Use("public")` for a named disk. -->
`web.DiskDownload`のように、ディスク名ではなくディスクを受け取る関数もあります。デフォルトのディスクには`storage.From(r)`を、名前付きディスクには`storage.Use("public")`を渡してください。

<a name="on-demand-disks"></a>
<!-- ### On-demand disks -->
### On-demand disks

<!-- When you need a disk that isn't defined in your configuration (for example, a directory passed to a console command), build one with `storage.Build`: -->
設定で定義されていないディスク（たとえば、コンソールコマンドに渡されたディレクトリ）が必要な場合は、`storage.Build`で作成します:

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

<!-- Laravel doesn't serve a built local disk, so it has no mount and can't generate URLs, though it can still send [downloads](#downloading-files). A built S3, Laravel Cloud, or custom disk generates public and temporary URLs when its driver supports them. -->
Laravel は構築されたローカルディスクを配信しないため、マウント先がなく、URL を生成できません。ただし、ダウンロード（[downloads](#downloading-files)）を送信することはできます。構築された S3、Laravel Cloud、またはカスタムディスクは、ドライバが対応していれば公開 URL と一時 URL を生成します。

<a name="retrieving-files"></a>
<!-- ## Retrieving files -->
## Retrieving files

<!-- Use `storage.Get` to read a file's bytes, or `storage.JSON` to decode a JSON file into the type you name in brackets, like a settings struct: -->
ファイルのバイト列を読み取るには`storage.Get`を使用します。JSONファイルを、設定用の構造体など、角括弧内で指定した型にデコードするには`storage.JSON`を使用します:

```go
import "go.laravel.com/storage"

type Settings struct {
	Theme         string `json:"theme"`
	Notifications bool   `json:"notifications"`
}

contents, err := storage.Get(r, "reports/monthly.csv")

settings, err := storage.JSON[Settings](r, "settings.json")
```

<!-- Because `Get` and `JSON` read the whole file into memory, they refuse a file larger than 8 MiB with an error that matches `storage.ErrTooLarge`. For a larger file, raise the limit with `GetWithLimit`, or open the file with `ReadStream` and read it as you go. The `*storage.File` that `ReadStream` returns is an `io.ReadSeekCloser`, so you may pass it to anything that reads an `io.Reader`, like `csv.NewReader`. Close the file when you're done: -->
`Get` と `JSON` はファイル全体をメモリに読み込むため、8 MiB を超えるファイルは拒否し、`storage.ErrTooLarge` に一致するエラーを返します。より大きなファイルの場合は、`GetWithLimit` で上限を引き上げるか、`ReadStream` でファイルを開いて逐次読み込んでください。`ReadStream` が返す `*storage.File` は `io.ReadSeekCloser` なので、`csv.NewReader` など、`io.Reader` を読み込むものに渡せます。処理が終わったらファイルを閉じてください:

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

<!-- Check whether a file exists with `storage.Exists` or `storage.Missing`: -->
ファイルの有無を確認するには、`storage.Exists`または`storage.Missing`を使ってください。

```go
exists, err := storage.Exists(r, "reports/monthly.csv")
```

<!-- Reading a missing file fails with an error that matches `fs.ErrNotExist`. Returning that error from a handler with `web.Fail` produces a `500` response, since a missing internal file usually means a bug. When the request names the file, answer with a `404` instead: -->
存在しないファイルを読み取ると、`fs.ErrNotExist`に一致するエラーで失敗します。内部ファイルがない場合は通常バグを意味するため、ハンドラから`web.Fail`でそのエラーを返すと、`500`レスポンスになります。リクエストでファイルを指定している場合は、代わりに`404`で応答してください。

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
<!-- ### Downloading files -->
### Downloading files

<!-- Return `web.DiskDownload` from a handler to prompt the browser to save a file. The browser saves the file under the name you pass, or under the path's filename when you pass `""`. To display a file in the browser instead (like a PDF or an image), return `web.DiskFile`. Both answer with a `404` when the file doesn't exist: -->
ハンドラから `web.DiskDownload` を返すと、ブラウザにファイルの保存を促せます。ブラウザは指定した名前でファイルを保存します。`""` を渡した場合は、パスのファイル名で保存します。代わりにブラウザ内でファイル（PDF や画像など）を表示するには、`web.DiskFile` を返してください。どちらも、ファイルが存在しない場合は `404` を返します:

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

<!-- Because downloads pass through your handler, you can authorize every request. Use `web.DiskDownload` for private files such as invoices rather than exposing a public URL. -->
ダウンロードはハンドラを経由するため、すべてのリクエストを認可できます。請求書などの非公開ファイルには、公開URLを公開する代わりに`web.DiskDownload`を使ってください。

<a name="file-urls"></a>
<!-- ### File URLs -->
### File URLs

<!-- Call `URL` to get a file's public URL on the `public` disk, a local disk with `Public` set, a public Laravel Cloud bucket, or an S3 disk: -->
`public`ディスク、`Public`を設定したローカルディスク、公開Laravel Cloudバケット、S3ディスクでファイルの公開URLを取得するには、`URL`を呼び出してください。

```go
link, err := storage.Use("public").URL(r, "avatars/1.png")
```

<!-- On the `public` disk, this returns `https://example.com/storage/avatars/1.png`. On a public Laravel Cloud bucket, it returns a URL on the bucket's public domain. On an S3 disk, it uses `AWS_URL` if you set it, or the bucket's own URL otherwise. -->
`public`ディスクでは、`https://example.com/storage/avatars/1.png`を返します。公開Laravel Cloudバケットでは、バケットの公開ドメイン上のURLを返します。S3ディスクでは、`AWS_URL`が設定されていればそれを使い、なければバケット自体のURLを使います。

<a name="temporary-urls"></a>
<!-- ### Temporary URLs -->
### Temporary URLs

<!-- To grant time-limited access to a private file, generate a signed temporary URL: -->
非公開ファイルへのアクセスを時間制限付きで許可するには、署名付き一時URLを生成してください。

```go
link, err := storage.TemporaryURL(r, "invoices/1.pdf", 5*time.Minute)
```

<!-- On a local disk, Laravel signs the URL with your application key and serves the file from the disk's [mount](#the-public-disk). On S3 and Laravel Cloud, the signed URL sends the browser straight to your bucket. -->
ローカルディスクでは、Laravel はアプリケーションキーで URL に署名し、ディスクの [mount](#the-public-disk) からファイルを配信します。S3 と Laravel Cloud では、署名付き URL によってブラウザがバケットに直接アクセスします。

<!-- To prompt the browser to download a file instead of displaying it, pass `storage.DownloadAs` to `TemporaryURL`. You may also set the file's MIME type with `storage.ContentType`: -->
ブラウザでファイルを表示する代わりにダウンロードを促すには、`TemporaryURL`に`storage.DownloadAs`を渡します。`storage.ContentType`でファイルの MIME タイプを設定することもできます。

```go
link, err := storage.TemporaryURL(r, "invoices/1.pdf", 5*time.Minute,
	storage.DownloadAs("Invoice.pdf"),
	storage.ContentType("application/pdf"),
)
```

<!-- For an inline preview, use `storage.InlineAs("Invoice.pdf")` instead of `storage.DownloadAs("Invoice.pdf")`. -->
インラインプレビューには、`storage.DownloadAs("Invoice.pdf")`の代わりに`storage.InlineAs("Invoice.pdf")`を使用します。

<!-- You may also let browsers upload a file straight to a disk, which keeps large files like videos from passing through your application on S3 or Laravel Cloud. `TemporaryUploadURL` returns the signed URL, along with the HTTP method and headers the browser must send: -->
ブラウザからディスクへ直接ファイルをアップロードすることもできます。これにより、S3 や Laravel Cloud では、動画などの大きなファイルがアプリケーションを経由せずに済みます。`TemporaryUploadURL` は、署名付き URL とともに、ブラウザが送信する必要のある HTTP メソッドとヘッダーを返します:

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

<!-- To require the browser to send a particular `Content-Type` header, use `TemporaryUploadURLWithType`: -->
ブラウザに特定の`Content-Type`ヘッダの送信を必須にするには、`TemporaryUploadURLWithType`を使用します。

```go
upload, err := storage.TemporaryUploadURLWithType(r, "incoming/video.mp4", 5*time.Minute, "video/mp4")
```

<!-- This URL requires the `Content-Type: video/mp4` header, but a client can send that header even when uploading a text file. If your application only accepts MP4 videos, validate the uploaded file before processing it. -->
この URL では`Content-Type: video/mp4`ヘッダが必須ですが、クライアントはテキストファイルをアップロードする場合でもそのヘッダを送信できます。アプリケーションが MP4 動画のみを受け付ける場合は、処理する前にアップロードされたファイルをバリデーションしてください。

<a name="file-paths"></a>
<!-- ### File paths -->
### File paths

<!-- Some tools only work with a real file on disk, like an image library or a command-line program. On a local disk, `Path` returns where a file lives on the filesystem, and an empty path returns the disk's root. For non-local disks like S3, Laravel Cloud, or custom drivers, `Path` returns an error matching `errors.ErrUnsupported`, so read the file's bytes there instead: -->
画像ライブラリやコマンドラインプログラムのように、ディスク上の実際のファイルでしか動作しないツールもあります。ローカルディスクでは、`Path` はファイルシステム上のファイルの場所を返し、空のパスを指定するとディスクのルートを返します。S3、Laravel Cloud、カスタムドライバなどの非ローカルディスクでは、`Path` は `errors.ErrUnsupported` に一致するエラーを返すため、代わりにそこでファイルのバイト列を読み取ってください。

```go
path, err := storage.Use("local").Path(r, "imports/orders.csv")
if errors.Is(err, errors.ErrUnsupported) {
	// Read the file's bytes from the bucket instead...
} else if err != nil {
	return web.Fail(err)
}
```

<!-- A [read-through disk](#read-through-disks) returns its primary disk's path, even for a file that so far exists only on its fallback, and a [faked](#testing) disk returns a path inside its temporary directory. Neither the file nor its parent directories have to exist yet, so make sure the directory exists (for example with `MakeDirectory`) before handing the path to a program that writes to it. Laravel's own reads and writes refuse a symbolic link that leads outside the disk's root, but a program you hand the path to follows it. -->
[read-through disk](#read-through-disks)は、現在フォールバックにのみ存在するファイルであっても、プライマリディスクのパスを返します。また、[faked](#testing)ディスクは一時ディレクトリ内のパスを返します。ファイルもその親ディレクトリもまだ存在している必要はないため、パスをそこに書き込むプログラムに渡す前に、ディレクトリが存在することを確認してください（例えば`MakeDirectory`を使用します）。Laravel 自体の読み書きでは、ディスクのルート外を指すシンボリックリンクは拒否されますが、パスを渡されたプログラムはそのリンクをたどります。

<a name="file-metadata"></a>
<!-- ### File metadata -->
### File metadata

<!-- Use `Size`, `LastModified`, and `MimeType` to read one of a file's details, or `Stat` to read all three in one call. `Stat` returns a `storage.Metadata` with `Size`, `ContentType`, and `LastModified` fields: -->
ファイルの詳細情報を個別に取得するには `Size`、`LastModified`、`MimeType` を使用し、3 つすべてを 1 回の呼び出しで取得するには `Stat` を使用します。`Stat` は、`Size`、`ContentType`、`LastModified` フィールドを持つ `storage.Metadata` を返します:

```go
size, err := storage.Size(r, "reports/monthly.csv")
modified, err := storage.LastModified(r, "reports/monthly.csv")
mimeType, err := storage.MimeType(r, "reports/monthly.csv")

metadata, err := storage.Stat(r, "reports/monthly.csv")
```

<!-- Because the MIME type comes from the file's name or from the storage service rather than from the file's bytes, don't rely on `MimeType` for security checks. -->
MIME タイプはファイルのバイト列ではなく、ファイル名またはストレージサービスから取得されるため、セキュリティチェックで `MimeType` に依存しないでください。

<a name="storing-files"></a>
<!-- ## Storing files -->
## Storing files

<!-- Use `storage.Put` to write a file, replacing any file already at that path. For example, this stores a CSV report and an avatar fetched with the [HTTP client](http-client.md), whose response's `Body` holds the bytes: -->
ファイルを書き込むには`storage.Put`を使います。同じパスに既存のファイルがあれば置き換えます。たとえば、次のコードはCSVレポートと、[HTTP client](http-client.md)で取得したアバターを保存します。レスポンスの`Body`にバイト列が格納されています。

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
<!-- ### Streaming large files -->
### Streaming large files

<!-- `Put` holds the whole file in memory. For large files like videos or database exports, use `WriteStream`, which writes the contents of an `io.Reader` to storage as they arrive. For example, this function from an import command [streams](http-client.md#streaming-responses) a partner's export to S3: -->
`Put` はファイル全体をメモリに保持します。動画やデータベースのエクスポートなどの大きなファイルには、`WriteStream` を使用してください。これは、`io.Reader` の内容を受け取るたびにストレージに書き込みます。たとえば、インポートコマンド内の次の関数は、パートナーのエクスポートを S3 に [streams](http-client.md#streaming-responses) します:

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

<!-- To stream a file out of storage, open it with [`ReadStream`](#retrieving-files). The file it returns is an `io.Reader`, so you may pass it straight to `WriteStream` on another disk. -->
ストレージからファイルをストリーミングするには、[`ReadStream`](#retrieving-files)で開いてください。返されるファイルは`io.Reader`なので、別のディスクの`WriteStream`に直接渡せます。

<a name="copying-and-moving-files"></a>
<!-- ### Copying and moving files -->
### Copying and moving files

<!-- Use `Copy` and `Move` to copy or move a file within one disk, or `CopyToDisk` and `MoveToDisk` to transfer a file to another disk. The last argument of `CopyToDisk` and `MoveToDisk` is the path on the destination disk, or `""` to keep the same path: -->
同じディスク内でファイルをコピーまたは移動するには、`Copy`と`Move`を使ってください。別のディスクへ転送するには、`CopyToDisk`と`MoveToDisk`を使います。`CopyToDisk`と`MoveToDisk`の最後の引数には、転送先ディスクのパスを指定します。同じパスを維持する場合は`""`を渡してください。

```go
err := storage.Copy(r, "reports/annual.pdf", "archive/annual.pdf")

local := storage.Use("local")
s3 := storage.Use("s3")

err = local.CopyToDisk(r, "reports/annual.pdf", s3, "")

err = local.MoveToDisk(r, "reports/annual.pdf", s3, "archive/annual.pdf")
```

<!-- Moving a file to another disk copies it first and deletes the original only if the copy succeeds. -->
別のディスクへファイルを移動する場合、まずコピーし、コピーが成功した場合にのみ元のファイルを削除します。

<a name="file-uploads"></a>
<!-- ### File uploads -->
### File uploads

<!-- User uploads such as avatars and documents arrive as `*web.Upload` fields on a [validated struct](validation.md#files). Call `Store` with a disk and a directory to save the file under a randomly generated name, with an extension that matches its contents. `Store` returns the stored path so you can save it in your database: -->
アバターやドキュメントなど、ユーザーがアップロードしたファイルは、[validated struct](validation.md#files)の`*web.Upload`フィールドに入ります。ディスクとディレクトリを指定して`Store`を呼び出すと、ランダムに生成した名前と、内容に合う拡張子でファイルを保存します。`Store`は保存先のパスを返すため、データベースに保存できます。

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

<!-- To store the file on the default disk, pass `storage.From(r)`. To choose the filename yourself, use `StoreAs`. For example, this handler, on a route that requires a logged-in user, names each avatar after the user's ID: -->
デフォルトディスクにファイルを保存するには、`storage.From(r)`を渡してください。ファイル名を自分で指定するには、`StoreAs`を使います。たとえば、ログイン済みユーザーを必要とするルートの次のハンドラは、ユーザーIDを各アバターの名前に使います。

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

<!-- `Extension` inspects the file's bytes rather than the name the client sent, so once the `Image` rule passes, it's always an image extension like `png` or `jpg`. -->
`Extension` はクライアントが送信した名前ではなくファイルのバイト列を調べるため、`Image` ルールに合格すれば、必ず `png` や `jpg` などの画像の拡張子になります。

<!-- Never pass the upload's `Name` to `StoreAs`, since users control that value and could overwrite another user's file. To learn more about inspecting uploaded files, check out the requests guide's section on [files](requests.md#files). -->
アップロードの `Name` を `StoreAs` に渡してはいけません。この値はユーザーが制御するため、別のユーザーのファイルを上書きする可能性があります。アップロードされたファイルの検査について詳しくは、リクエストガイドの [files](requests.md#files) に関するセクションを参照してください。

<a name="deleting-files"></a>
<!-- ## Deleting files -->
## Deleting files

<!-- Use `storage.Delete` to remove a file. Deleting a path that doesn't exist succeeds without error: -->
ファイルを削除するには、`storage.Delete`を使ってください。存在しないパスを削除しても、エラーにならず成功します。

```go
err := storage.Delete(r, "avatars/1.png")
```

<!-- To delete several files at once, pass their paths to `storage.DeleteMany`. On S3 and Laravel Cloud disks, each request deletes up to 1,000 files: -->
複数のファイルを一度に削除するには、それらのパスを`storage.DeleteMany`に渡します。S3とLaravel Cloudのディスクでは、各リクエストで最大1,000個のファイルを削除します。

```go
err := storage.DeleteMany(r, []string{"reports/january.csv", "reports/february.csv"})
```

<!-- If some of the files can't be deleted, Laravel still deletes the others and returns a `*storage.DeleteError`, which lists each remaining path and the reason: -->
一部のファイルを削除できない場合でも、Laravelは残りのファイルを削除し、削除されずに残った各パスとその理由を一覧にした`*storage.DeleteError`を返します。

```go
err := storage.DeleteMany(r, paths)
if failed, ok := errors.AsType[*storage.DeleteError](err); ok {
	for _, failure := range failed.Failures {
		slog.WarnContext(r, "file not deleted", "path", failure.Path, "error", failure.Err)
	}
}
```

<a name="directories"></a>
<!-- ## Directories -->
## Directories

<!-- Use `Files` to list the files in a directory, and `AllFiles` to include the files in nested subdirectories. Similarly, `Directories` and `AllDirectories` list subdirectories and nested subdirectories. Each returns an iterator of paths and errors that you range over: -->
ディレクトリ内のファイルを一覧表示するには`Files`を使い、入れ子のサブディレクトリ内のファイルも含めるには`AllFiles`を使ってください。同様に、`Directories`と`AllDirectories`は、それぞれサブディレクトリと入れ子のサブディレクトリを一覧表示します。どちらも、ループで処理できるパスとエラーのイテレータを返します。

```go
for path, err := range storage.Files(r, "reports") {
	if err != nil {
		return web.Fail(err)
	}

	// Use the path...
}
```

<!-- Use `MakeDirectory` to create a directory along with any missing parent directories, and `DirectoryExists` to check whether a directory is there. Use `DeleteDirectory` to delete a directory along with all of its contents: -->
ディレクトリと、存在しない親ディレクトリをまとめて作成するには`MakeDirectory`を使い、ディレクトリの有無を確認するには`DirectoryExists`を使ってください。ディレクトリとその内容をすべて削除するには、`DeleteDirectory`を使います。

```go
err := storage.MakeDirectory(r, "reports/2026")

exists, err := storage.DirectoryExists(r, "reports/2026")

err = storage.DeleteDirectory(r, "reports/2025")
```

<a name="custom-drivers"></a>
<!-- ## Custom drivers -->
## Custom drivers

<!-- To store files in a backend without a built-in driver, such as Google Cloud Storage, Azure Blob Storage, or SFTP, implement the `storage.Driver` interface. Laravel validates paths, enforces read limits, serves downloads, and coordinates [read-through disks](#read-through-disks) for you, so your driver only needs to implement six core methods: -->
Google Cloud Storage、Azure Blob Storage、SFTP など、組み込みドライバがないバックエンドにファイルを保存するには、`storage.Driver` インターフェースを実装します。Laravel がパスの検証、読み取り制限の適用、ダウンロードの配信、リードスルーディスク（[read-through disks](#read-through-disks)）の調整を行うため、ドライバにはコアとなるメソッドを6つ実装するだけで済みます。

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

<!-- Return an error matching `fs.ErrNotExist` from `Open` and `Stat` when a file doesn't exist, and return `*storage.DeleteError` from `DeleteDirectory` when some files couldn't be deleted. If the `io.ReadCloser` returned by `Open` also implements `io.Seeker`, Laravel delegates `Seek` calls to it directly. Otherwise, Laravel supports seeking using `Metadata.Size`. -->
ファイルが存在しない場合は、`Open` と `Stat` から `fs.ErrNotExist` に一致するエラーを返し、一部のファイルを削除できなかった場合は、`DeleteDirectory` から `*storage.DeleteError` を返します。`Open` が返す `io.ReadCloser` が `io.Seeker` も実装している場合、Laravel は `Seek` の呼び出しを直接それに委譲します。そうでない場合、Laravel は `Metadata.Size` を使用したシークをサポートします。

<!-- Optional capabilities are defined as small interfaces in the `storage` package, so you only implement the ones your backend supports natively. Implement `storage.Copier`, `storage.Renamer`, `storage.BatchDeleter`, `storage.RangeReader`, `storage.DirectoryMaker`, or `storage.DirectoryChecker` when your service offers native operations instead of Laravel's streaming or sequential fallbacks. Implement `storage.URLGenerator`, `storage.TemporaryURLGenerator`, and `storage.TemporaryUploadURLGenerator` to generate public and signed URLs, and implement `storage.Locator` to give each object a canonical identifier (such as `gs://bucket/path`) that prevents moves between two disk configurations pointing at the same bucket from deleting the file: -->
オプションの機能は `storage` パッケージ内で小さなインターフェースとして定義されているため、バックエンドがネイティブにサポートするものだけを実装します。サービスが Laravel のストリーミングまたは逐次処理によるフォールバックの代わりにネイティブな操作を提供する場合は、`storage.Copier`、`storage.Renamer`、`storage.BatchDeleter`、`storage.RangeReader`、`storage.DirectoryMaker`、または `storage.DirectoryChecker` を実装します。公開 URL と署名付き URL を生成するには `storage.URLGenerator`、`storage.TemporaryURLGenerator`、`storage.TemporaryUploadURLGenerator` を実装します。また、各オブジェクトに正規の識別子（`gs://bucket/path` など）を付与し、同じバケットを指す2つのディスク設定間での移動によってファイルが削除されるのを防ぐには、`storage.Locator` を実装します。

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

<!-- Register your driver by name in the `Register` option of `bootstrap/app.go`: -->
`bootstrap/app.go` の `Register` オプションで、ドライバを名前を付けて登録します。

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

<!-- A [package](packages.md#what-a-package-can-add) registers a driver inside its `Register` method with `app.StorageDriver`. Next, define a disk in your `configure` function referencing your driver name with `config.CustomDisk` and attach per-disk `Settings` when several disks share one driver: -->
パッケージ（[package](packages.md#what-a-package-can-add)）は、その `Register` メソッド内で `app.StorageDriver` を使ってドライバを登録します。次に、`configure` 関数内で `config.CustomDisk` を使ってドライバ名を参照するディスクを定義し、複数のディスクが1つのドライバを共有する場合は、ディスクごとに `Settings` を設定します。

```go
func configure(cfg *config.Config, env *config.Env) {
	cfg.Filesystems.Disks["gcs"] = config.CustomDisk{
		Driver:   "gcs",
		Settings: gcs.Settings{Bucket: env.String("GCS_BUCKET")},
	}
}
```

<!-- Select the disk in `.env` to make it your default, or access it by name with `storage.Use("gcs")`: -->
`.env` でディスクを選択してデフォルトにするか、`storage.Use("gcs")` を使って名前でアクセスします。

```ini
FILESYSTEM_DISK=gcs
```

<!-- You can also create unnamed disks on demand with `storage.Build(ctx, config.CustomDisk{Driver: "gcs", Settings: ...})` once the driver is registered. -->
ドライバを登録すると、`storage.Build(ctx, config.CustomDisk{Driver: "gcs", Settings: ...})`を使って名前のないディスクを必要に応じて作成することもできます。

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- Pass `laraveltest.FakeDisk` the disks to fake when you build a test's client, and Laravel replaces each one, including `s3`, with an isolated, empty temporary directory for the duration of the test. `laraveltest.FakeDisk()` without names fakes the default disk. Then `client.Disk` returns the disk with assertions about its files: -->
テストのクライアントを作成する際、`laraveltest.FakeDisk`にフェイクにするディスクを渡すと、Laravelは`s3`を含む各ディスクを、テスト中だけ隔離された空の一時ディレクトリに置き換えます。名前を指定しない`laraveltest.FakeDisk()`は、デフォルトディスクをフェイクにします。その後、`client.Disk`はファイルについてのアサーションを備えたディスクを返します。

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

<!-- The faked disk also provides `AssertMissing` and `AssertContents` for checking that a file is absent or has exact contents. A faked disk keeps its mount, so its URLs still work, and a faked S3 or custom disk serves its files at `/<name>`. Each test's fake is a directory of its own, so tests that run at the same time never share files. To learn more about sending files in tests, check out the testing guide's section on [uploading files](testing.md#uploading-files). -->
フェイクディスクは、ファイルが存在しないことや内容が完全に一致することを確認するための`AssertMissing`と`AssertContents`も提供します。フェイクディスクはマウントを保持するため、URLは引き続き機能します。また、フェイクの S3 ディスクやカスタムディスクは`/<name>`でファイルを配信します。各テストのフェイクはそれぞれ独自のディレクトリを持つため、同時に実行されるテスト間でファイルが共有されることはありません。テストでのファイル送信について詳しくは、テストガイドのファイルのアップロードに関するセクション（[uploading files](testing.md#uploading-files)）を参照してください。
