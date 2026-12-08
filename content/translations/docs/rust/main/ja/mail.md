<!-- # Mail -->
# Mail

<!--
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Mailers](#mailers)
    - [Resend](#resend)
        - [Templates and topics](#transport-options)
    - [Amazon SES](#amazon-ses)
    - [Failing over](#failing-over)
- [Writing mailables](#writing-mailables)
    - [Building the message yourself](#building-the-message-yourself)
- [Mail views](#mail-views)
    - [Mail components](#mail-components)
    - [Plain text versions](#plain-text-versions)
    - [Customizing the layout](#customizing-the-layout)
    - [Customizing the components](#customizing-the-components)
    - [Previewing mail](#previewing-mail)
- [Sending mail](#sending-mail)
    - [Recipients](#recipients)
    - [Queueing mail](#queueing-mail)
    - [Sending in the background](#sending-in-the-background)
- [Attachments](#attachments)
    - [Inline images](#inline-images)
- [Tracing and logging](#tracing-and-logging)
- [Writing a transport](#writing-a-transport)
- [Testing](#testing)

<a name="introduction"></a>
-->
- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Mailers](#mailers)
    - [Resend](#resend)
        - [Templates and topics](#transport-options)
    - [Amazon SES](#amazon-ses)
    - [Failing over](#failing-over)
- [Writing mailables](#writing-mailables)
    - [Building the message yourself](#building-the-message-yourself)
- [Mail views](#mail-views)
    - [Mail components](#mail-components)
    - [Plain text versions](#plain-text-versions)
    - [Customizing the layout](#customizing-the-layout)
    - [Customizing the components](#customizing-the-components)
    - [Previewing mail](#previewing-mail)
- [Sending mail](#sending-mail)
    - [Recipients](#recipients)
    - [Queueing mail](#queueing-mail)
    - [Sending in the background](#sending-in-the-background)
- [Attachments](#attachments)
    - [Inline images](#inline-images)
- [Tracing and logging](#tracing-and-logging)
- [Writing a transport](#writing-a-transport)
- [Testing](#testing)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Most applications email their users, such as an order confirmation when an order ships or a link that resets a forgotten password. With `laravel::mail`, you describe each kind of email as a mailable, a struct whose fields fill in an email [view](views.md). Then you send it through Resend, Amazon SES, or a transport of your own. -->
ほとんどのアプリケーションは、注文の発送時に送る注文確認や、忘れたパスワードをリセットするためのリンクなどをユーザーにメールで送信します。`laravel::mail`では、メールの種類ごとに mailable として定義します。これは、各フィールドの値をメールの[view](views.md)に埋め込む構造体です。その後、Resend、Amazon SES、または独自のトランスポートを通じて送信します。

<!-- Laravel doesn't include an SMTP transport. A package can add one, as [Writing a transport](#writing-a-transport) describes. -->
Laravel には SMTP トランスポートが含まれていません。[Writing a transport](#writing-a-transport)で説明されているように、パッケージで追加できます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The mail configuration names the default mailer, the sender, and the mailers themselves. Most applications only set these variables in `.env`: -->
メール設定では、デフォルトのメーラー、送信者、およびメーラー自体を指定します。ほとんどのアプリケーションでは、`.env`で次の変数を設定するだけです:

<!--
| Variable | Sets | Default |
| --- | --- | --- |
| `MAIL_MAILER` | The default mailer | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | The sender of every email that doesn't set its own | `hello@example.com`, named after `APP_NAME` |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | Where [queued email](#queueing-mail) goes | The default queue connection and queue |
| `MAIL_LOGO_URL` | The image in the [email header](#mail-views) | None, so the header shows `APP_NAME` |
-->
| 変数 | 設定対象 | デフォルト |
| --- | --- | --- |
| `MAIL_MAILER` | デフォルトのメーラー | `log` |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | 送信者が個別に設定されていないすべてのメールの送信者 | `hello@example.com`、名前は `APP_NAME` に由来 |
| `MAIL_QUEUE_CONNECTION`, `MAIL_QUEUE` | [queued email](#queueing-mail) の送信先 | デフォルトのキュー接続とキュー |
| `MAIL_LOGO_URL` | [email header](#mail-views)内の画像 | なし。そのため、ヘッダーには`APP_NAME`が表示されます |

<!-- The skeleton defines its mailers in `src/config/mail.rs`, where you may add your own: -->
スケルトンでは `src/config/mail.rs` でメーラーを定義しており、ここに独自のメーラーを追加できます:

```rust
// src/config/mail.rs
use laravel::config::mail::{Mail, MailerConfig, Resend, Ses};
use laravel::config::{self, Env};

#[config::section]
fn mail(env: &Env) -> Mail {
    let mut mail = Mail::from_env(env);

    mail.add_mailer("resend", Resend::from_env(env));
    mail.add_mailer("ses", Ses::from_env(env));
    mail.add_mailer("log", MailerConfig::Log);
    mail.add_mailer("failover", MailerConfig::failover(["resend", "ses"]));

    mail
}
```

<a name="mailers"></a>
<a name="choosing-a-mailer"></a>
<!-- ### Mailers -->
### Mailers

<!-- Each mailer sends email through a transport: -->
各メーラーはトランスポートを通じてメールを送信します:

<!--
| Transport | Sends email |
| --- | --- |
| `resend` | Through [Resend's API](#resend). |
| `ses` | Through [Amazon SES](#amazon-ses). Needs the `ses` feature. |
| `log` | Nowhere. It writes each email to the log. |
| `failover` | Through the first of several other mailers that works. See [Failing over](#failing-over). |
-->
| トランスポート | メールを送信 |
| --- | --- |
| `resend` | [Resend's API](#resend) 経由。 |
| `ses` | [Amazon SES](#amazon-ses) 経由。`ses` フィーチャーが必要です。 |
| `log` | どこにも送信しません。各メールをログに書き込みます。 |
| `failover` | 複数の他のメーラーのうち、最初に動作するものを通じて送信します。[Failing over](#failing-over)を参照してください。 |

<!-- The `log` mailer is the default, so a new application sends nothing until you choose a provider. Keep it for local development. It logs each email's sender, recipients, and subject at `info`, and the bodies at `debug`, so you can read what your application would have sent. -->
`log` メーラーがデフォルトなので、新しいアプリケーションではプロバイダーを選択するまで何も送信されません。ローカル開発ではそのまま使用してください。各メールの送信者、受信者、件名を `info` レベルで、本文を `debug` レベルでログに記録するため、アプリケーションが送信するはずの内容を確認できます。

<!-- To send one email through a mailer other than the default, such as the `ses` mailer from your configuration, start with `mail::mailer` instead of `mail::to`. With the `OrderShipped` mailable from [Sending mail](#sending-mail): -->
設定内の `ses` メーラーなど、デフォルト以外のメーラーを通じてメールを1通送信するには、`mail::to` の代わりに `mail::mailer` から始めます。[Sending mail](#sending-mail) の `OrderShipped` mailable を使用すると、次のようになります。

```rust
mail::mailer("ses").to(&customer).send(OrderShipped::new(order)?).await?;
```

<a name="resend"></a>
<!-- ### Resend -->
### Resend

<!-- [Resend](https://resend.com) needs only an API key and no Cargo feature, so it's the shortest path from the `log` mailer to real email. Set `RESEND_KEY` to your API key, and select the mailer: -->
[Resend](https://resend.com) は API キーだけで利用でき、Cargo フィーチャーは不要なので、`log` メーラーから実際のメール送信に移行する最短の方法です。`RESEND_KEY` に API キーを設定し、メーラーを選択します。

```ini
MAIL_MAILER=resend
RESEND_KEY=re_123
```

<a name="transport-options"></a>
<!-- #### Templates and topics -->
#### Templates and topics

<!-- Resend can store an email's design as a hosted template, and lets recipients unsubscribe by topic. `with` adds an option that only the `resend` transport reads: -->
Resend はメールのデザインをホスト型テンプレートとして保存でき、受信者はトピックごとに配信を停止できます。`with` は、`resend` トランスポートだけが読み取るオプションを追加します。

```rust
use laravel::mail::{Message, resend};
use laravel::view::{data, view};

Message::new()
    .subject("Welcome to Acme")
    .with(resend::Template::new("welcome").variable("CTA_LINK", "https://acme.test/start"));

Message::new()
    .subject("What's new in October")
    .view(view("mail.changelog", data! { month => "October" }))
    .with(resend::Topic::new("product-updates"));
```

<!-- A Resend template supplies the body, so the first message has no `view`, `html`, or `text`. Other transports ignore Resend's options, so a template email fails on SES, which has no body to send. -->
Resend テンプレートが本文を提供するため、最初のメッセージには `view`、`html`、`text` がありません。他のトランスポートは Resend のオプションを無視するため、SES では送信する本文がなく、テンプレートを使ったメールの送信は失敗します。

<a name="amazon-ses"></a>
<!-- ### Amazon SES -->
### Amazon SES

<!-- To send through Amazon SES, enable Laravel's `ses` feature in your `Cargo.toml`: -->
Amazon SES を通じて送信するには、`Cargo.toml` で Laravel の `ses` フィーチャーを有効にします。

```toml
laravel-rust = { path = "../rust-framework", features = ["ses"] }
```

<!-- The `ses` mailer reads `AWS_DEFAULT_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN`. Without them, it uses the AWS SDK's defaults, such as a server's IAM role. `SES_CONFIGURATION_SET` sends every email with that configuration set: -->
`ses` メーラーは `AWS_DEFAULT_REGION`、`AWS_ACCESS_KEY_ID`、`AWS_SECRET_ACCESS_KEY`、`AWS_SESSION_TOKEN` を読み取ります。これらがない場合は、サーバーの IAM ロールなど、AWS SDK のデフォルトを使用します。`SES_CONFIGURATION_SET` は、その設定セットを使用してすべてのメールを送信します。

```ini
MAIL_MAILER=ses
AWS_DEFAULT_REGION=us-east-1
SES_CONFIGURATION_SET=transactional
```

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- When your provider has an outage, a failover mailer sends through a backup. `MailerConfig::failover(["resend", "ses"])` defines a mailer that tries each mailer in order, logs a warning when one fails, and moves on to the next. To use it, select it as your default mailer: -->
プロバイダーで障害が発生した場合、フェイルオーバーメーラーはバックアップを通じて送信します。`MailerConfig::failover(["resend", "ses"])` は、各メーラーを順番に試し、失敗した場合は警告をログに記録して次のメーラーに進むメーラーを定義します。使用するには、デフォルトのメーラーとして選択します。

```ini
MAIL_MAILER=failover
```

<a name="writing-mailables"></a>
<!-- ## Writing mailables -->
## Writing mailables

<!-- A mailable is a struct that describes one kind of email. You may keep your mailables in a module such as `src/mail.rs`. Derive `Mailable`, and the struct's fields become the data of its view. Say your application has an `Order` [model](models.md): -->
mailable は、1 種類のメールを記述する構造体です。mailable は `src/mail.rs` などのモジュールに配置できます。`Mailable` を derive すると、構造体のフィールドがビューのデータになります。アプリケーションに `Order` [model](models.md) があるとします。

```rust
use laravel::mail::Mailable;

#[derive(Mailable)]
#[mail(subject = "Your order has shipped")]
pub struct OrderShipped {
    pub order: Order,
    pub url: String,
}
```

<!-- The email's view is named after the struct in kebab case, so `OrderShipped` renders `resources/views/mail/order-shipped.html`. The view reads each field by its name, as in `{{ order.id }}`, so each field's type must implement `Serialize`. The derive renders the view as the HTML body, and generates a [plain text body](#plain-text-versions) from it. -->
メールのビューには構造体名をケバブケースにした名前が付けられるため、`OrderShipped` は `resources/views/mail/order-shipped.html` をレンダリングします。ビューは `{{ order.id }}` のように各フィールドを名前で読み取るため、各フィールドの型は `Serialize` を実装する必要があります。derive はビューを HTML 本文としてレンダリングし、そこから [plain text body](#plain-text-versions) を生成します。

<!-- `#[mail(..)]` on the struct takes these options: -->
構造体の `#[mail(..)]` は、次のオプションを受け取ります。

<!--
| Option | Sets | Default |
| --- | --- | --- |
| `subject` | The subject. A `{field}` placeholder shows a field of the struct, as in `subject = "Order #{order_id} has shipped"` | The struct's name as words, such as `Order Shipped` |
| `view` | The view, such as `view = "mail.shipped"` | `mail.` and the struct's name in kebab case |
| `text` | A view for the text body, instead of text generated from `view`. With `text` and no `view`, the email has only a text body | Text generated from the view |
-->
| オプション | 設定内容 | デフォルト |
| --- | --- | --- |
| `subject` | 件名。`{field}` プレースホルダーは、`subject = "Order #{order_id} has shipped"` のように構造体のフィールドを表示します | 構造体の名前を単語に分けたもの（`Order Shipped` など） |
| `view` | `view = "mail.shipped"` などのビュー | `mail.` とケバブケースの構造体名 |
| `text` | `view` から生成されるテキストの代わりに使用する、テキスト本文用のビュー。`text` があり、`view` がない場合、メールにはテキスト本文のみが含まれます | ビューから生成されるテキスト |

<!-- Values such as URLs belong in a constructor. Laravel builds the email in the code that sends it, so the constructor has the current request's configuration and context: -->
URL などの値はコンストラクタで設定します。Laravel はメールを送信するコード内でメールを構築するため、コンストラクタでは現在のリクエストの設定とコンテキストを利用できます。

```rust
use laravel::url;

impl OrderShipped {
    pub fn new(order: Order) -> laravel::Result<Self> {
        let url = url::route(orders::show, [("order", order.id)])?;

        Ok(Self { order, url })
    }
}
```

<!-- Fields may also add recipients and attachments. `#[mail(to)]`, `cc`, `bcc`, and `reply_to` take a field that converts into [recipients](#recipients), and the view still receives it. `#[mail(attach)]` takes an [`Attachment`](#attachments), which the view doesn't receive: -->
フィールドで受信者や添付ファイルを追加することもできます。`#[mail(to)]`、`cc`、`bcc`、`reply_to` は、[recipients](#recipients) に変換できるフィールドを受け取り、そのフィールドは引き続きビューにも渡されます。`#[mail(attach)]` は [`Attachment`](#attachments) を受け取りますが、これはビューには渡されません。

```rust
use laravel::mail::{Attachment, Mailable};

#[derive(Mailable)]
pub struct InvoicePaid {
    #[mail(to)]
    pub user: User,
    pub total: String,
    #[mail(attach)]
    pub pdf: Attachment,
}
```

<!-- A mailable needs no registration and no Serde derives. Even a [queued](#queueing-mail) email renders in the code that sends it, and the queue holds the rendered email. -->
mailable には登録も Serde の derive も必要ありません。[queued](#queueing-mail) のメールでも、送信するコード内でレンダリングされ、キューにはレンダリング済みのメールが保持されます。

<a name="building-the-message-yourself"></a>
<!-- ### Building the message yourself -->
### Building the message yourself

<!-- For tags, headers, or a message that changes with its data, implement `Mailable` yourself. Its `build` method returns the `Message` to send: -->
タグやヘッダーを使用する場合、またはデータに応じてメッセージが変わる場合は、`Mailable` を自分で実装します。その `build` メソッドは、送信する `Message` を返します。

```rust
use laravel::mail::{Mailable, Message};
use laravel::url;
use laravel::view::{data, view};

pub struct OrderShipped {
    pub order: Order,
}

impl Mailable for OrderShipped {
    fn build(&self) -> laravel::Result<Message> {
        let url = url::route(orders::show, [("order", self.order.id)])?;

        Ok(Message::new()
            .subject(format!("Order #{} has shipped", self.order.id))
            .view(view("mail.order-shipped", data! { order => self.order, url }))
            .tag("category", "shipping"))
    }
}
```

<!-- `Message` is a builder with these methods: -->
`Message` は、次のメソッドを持つビルダーです。

<!--
| Method | Sets |
| --- | --- |
| `from` | The sender, instead of `MAIL_FROM_ADDRESS`. |
| `reply_to` | Addresses that replies go to. |
| `to`, `cc`, `bcc` | Recipients, added to the recipients the send names. |
| `subject` | The subject. |
| `view` | The HTML body, and a text body generated from the same view. |
| `html`, `text` | The HTML or plain text body on its own, from a `View` or a string. |
| `attach` | An [attachment](#attachments). |
| `embed` | An [inline image](#inline-images). |
| `header` | A custom header, such as `List-Unsubscribe`. |
| `tag` | A name and a value that the provider stores with the email, for filtering and webhooks. |
| `with` | An option for one provider, such as a [Resend template](#transport-options). |
-->
| メソッド | 設定内容 |
| --- | --- |
| `from` | `MAIL_FROM_ADDRESS` の代わりに使用する送信者。 |
| `reply_to` | 返信先のアドレス。 |
| `to`, `cc`, `bcc` | 受信者。送信で指定される受信者に追加されます。 |
| `subject` | 件名。 |
| `view` | HTML 本文と、同じビューから生成されるテキスト本文。 |
| `html`, `text` | `View` または文字列から、HTML またはプレーンテキストの本文のみを設定します。 |
| `attach` | [attachment](#attachments)。 |
| `embed` | [inline image](#inline-images)。 |
| `header` | `List-Unsubscribe` などのカスタムヘッダー。 |
| `tag` | フィルタリングや Webhook のためにプロバイダーがメールとともに保存する名前と値。 |
| `with` | [Resend template](#transport-options) など、特定のプロバイダー向けのオプション。 |

<!-- `build` borrows the mailable, so the [mail fake](#testing) can keep it for your tests. Pass fields by reference, as in `.to(&self.user)` and `.text(&self.summary)`, and clone a field you hand to the message, as in `.attach(self.pdf.clone())`. Keep file contents in an `Attachment` field, which shares its bytes when cloned. -->
`build` は mailable を借用するため、[mail fake](#testing) はテスト用にそれを保持できます。`.to(&self.user)` や `.text(&self.summary)` のようにフィールドを参照で渡し、メッセージに渡すフィールドは `.attach(self.pdf.clone())` のようにクローンしてください。ファイルの内容は `Attachment` フィールドに保持してください。このフィールドはクローン時にバイト列を共有します。

<!-- `Message` is a mailable too, so an email that needs no struct of its own can be a message: -->
`Message` も mailable なので、専用の構造体を必要としないメールはメッセージとして作成できます:

```rust
use laravel::mail::{self, Message};

mail::to("ops@example.com")
    .send(Message::new().subject("Import finished").text("The nightly import finished."))
    .await?;
```

<a name="mail-views"></a>
<!-- ## Mail views -->
## Mail views

<!-- A mail view is an ordinary [view](views.md) in `resources/views`. Extend `laravel::mail.message` to give it Laravel's email frame: a header that shows your logo or `APP_NAME` and links to `APP_URL`, and a footer. Put the email's body in the `content` block: -->
メールビューは、`resources/views` 内の通常の [view](views.md) です。`laravel::mail.message` を継承すると、Laravel のメール用の枠組みが適用されます。これには、ロゴまたは `APP_NAME` を表示して `APP_URL` にリンクするヘッダーと、フッターが含まれます。メールの本文は `content` ブロックに記述してください:

```html
<!-- resources/views/mail/order-shipped.html -->
{% extends "laravel::mail.message" %}
{% import "laravel::mail.components" as mail %}

{% block content %}
    <h1>Your order shipped</h1>
    <p>Order #{{ order.id }} is on its way.</p>

    {% call mail.panel() %}Arriving {{ order.eta }}{% endcall %}

    {{ mail.button("Track your order", url) }}
{% endblock %}
```

<!-- Mail views render without the current request, so they don't receive the session, validation errors, or data shared with `laravel::view::share`. Data that `with_views` [shares with every view](views.md#sharing-data-with-all-views) still applies. -->
メールビューは現在のリクエストなしでレンダリングされるため、セッション、バリデーションエラー、`laravel::view::share` で共有されたデータを受け取りません。`with_views` が [shares with every view](views.md#sharing-data-with-all-views) データは引き続き適用されます。

<!-- To show your logo in the header, set `MAIL_LOGO_URL` to a public URL. Use a PNG 64 pixels tall and at most 400 pixels wide, because Gmail and Outlook don't show SVG images. -->
ヘッダーにロゴを表示するには、`MAIL_LOGO_URL` に公開 URL を設定してください。Gmail と Outlook は SVG 画像を表示しないため、高さ 64 ピクセル、幅 400 ピクセル以下の PNG を使用してください。

<a name="mail-components"></a>
<!-- ### Mail components -->
### Mail components

<!-- `laravel::mail.components` holds [macro components](templates.md#components-with-macros) for the parts most emails share. Import them in each view that uses them, as above: -->
`laravel::mail.components` には、ほとんどのメールに共通する部分のための [macro components](templates.md#components-with-macros) が含まれています。上記のように、それらを使用する各ビューでインポートしてください:

<!--
| Component | Shows |
| --- | --- |
| `mail.button(label, url, color="primary", align="left")` | A link styled as a button: black, or white with a border when `color` is `"secondary"`. `align` also takes `"center"` and `"right"` |
| `{% call mail.panel() %}..{% endcall %}` | A box that sets content apart |
| `{% call mail.table() %}..{% endcall %}` | A wrapper for an HTML `<table>` |
| `{% call mail.subcopy() %}..{% endcall %}` | Fine print below the body. Put it in the `subcopy` block |
| `mail.header(name, url, logo=none)` | The header row that `laravel::mail.message` shows |
| `{% call mail.footer() %}..{% endcall %}` | The footer row that `laravel::mail.message` shows |
-->
| コンポーネント | 表示内容 |
| --- | --- |
| `mail.button(label, url, color="primary", align="left")` | ボタンとしてスタイル設定されたリンク。黒色、または `color` が `"secondary"` の場合は枠線付きの白色。`align` は `"center"` と `"right"` も受け取ります |
| `{% call mail.panel() %}..{% endcall %}` | コンテンツを区別して表示するボックス |
| `{% call mail.table() %}..{% endcall %}` | HTML の `<table>` 用のラッパー |
| `{% call mail.subcopy() %}..{% endcall %}` | 本文の下に表示される注意書き。`subcopy` ブロックに配置します |
| `mail.header(name, url, logo=none)` | `laravel::mail.message` が表示するヘッダー行 |
| `{% call mail.footer() %}..{% endcall %}` | `laravel::mail.message` が表示するフッター行 |

<!-- `laravel::mail.message` has these blocks: -->
`laravel::mail.message` には次のブロックがあります:

<!--
| Block | Holds | Default |
| --- | --- | --- |
| `content` | The email's body | Empty |
| `subcopy` | Fine print, such as the button's URL | Empty |
| `header` | The header row | `mail.header(app_name, app_url, logo=mail_logo)` |
| `footer` | The footer row | `© {{ app_name }}. All rights reserved.` |
| `head` | Extra tags in `<head>` | Empty |
-->
| ブロック | 内容 | デフォルト |
| --- | --- | --- |
| `content` | メールの本文 | 空 |
| `subcopy` | ボタンのURLなどの補足情報 | 空 |
| `header` | ヘッダー行 | `mail.header(app_name, app_url, logo=mail_logo)` |
| `footer` | フッター行 | `© {{ app_name }}. All rights reserved.` |
| `head` | `<head>` 内の追加タグ | 空 |

<!-- Every mail view can read `app_name`, `app_url`, and `mail_logo`, from `APP_NAME`, `APP_URL`, and `MAIL_LOGO_URL`. -->
すべてのメールビューで、`APP_NAME`、`APP_URL`、`MAIL_LOGO_URL`からそれぞれ取得した`app_name`、`app_url`、`mail_logo`を参照できます。

<a name="plain-text-versions"></a>
<!-- ### Plain text versions -->
### Plain text versions

<!-- Some people read email as plain text, and spam filters trust an email more when it has a text body. `view` generates a text body for every email. It renders the view a second time with simpler markup for each component, then converts the result to text. The order email above becomes: -->
メールをプレーンテキストで読む人もいます。また、スパムフィルターはテキスト本文を含むメールをより信頼します。`view`はすべてのメールにテキスト本文を生成します。各コンポーネントに簡略化したマークアップを使ってビューをもう一度レンダリングし、その結果をテキストに変換します。上記の注文メールは次のようになります。

```text
Acme: https://acme.test

Your order shipped
==================

Order #42 is on its way.

    Arriving Friday

Track your order: https://acme.test/orders/42/track

© Acme. All rights reserved.
```

<!-- During the second render, the `mail_text` variable is true, so your own views may leave out markup that has no place in text, as in `{% if not mail_text %}<img src="..." alt="">{% endif %}`. To write the text body yourself, pass a view or a string to `text`, or set the `text` option on a derived mailable. -->
2回目のレンダリングでは`mail_text`変数がtrueになるため、独自のビューでは、`{% if not mail_text %}<img src="..." alt="">{% endif %}`のようにテキストには不要なマークアップを省略できます。テキスト本文を自分で記述するには、`text`にビューまたは文字列を渡すか、派生したmailableで`text`オプションを設定します。

<a name="customizing-the-layout"></a>
<!-- ### Customizing the layout -->
### Customizing the layout

<!-- To give every email the same footer, header, or extra CSS, write your own base view. Extend `laravel::mail.message` and override its blocks: -->
すべてのメールに同じフッター、ヘッダー、または追加のCSSを適用するには、独自のベースビューを作成します。`laravel::mail.message`を継承し、そのブロックをオーバーライドします。

```html
<!-- resources/views/mail/base.html -->
{% extends "laravel::mail.message" %}
{% import "laravel::mail.components" as mail %}

{% block footer %}
    {% call mail.footer() %}
        Acme Inc. · <a href="{{ url('/settings/email') }}">Email preferences</a>
    {% endcall %}
{% endblock %}

{% block head %}
    <style>.content h1 { font-size: 20px; }</style>
{% endblock %}
```

<!-- Then extend your base view instead of `laravel::mail.message`: -->
次に、`laravel::mail.message`の代わりに独自のベースビューを継承します。

```html
<!-- resources/views/mail/order-shipped.html -->
{% extends "mail.base" %}
{% import "laravel::mail.components" as mail %}

{% block content %}
    <h1>Your order shipped</h1>

    {{ mail.button("Track your order", url) }}
{% endblock %}
```

<!-- The generated text body uses your blocks too. CSS in the `head` block may restyle headings, paragraphs, links, lists, and tables. It can't change the components' colors, because some mail clients ignore `<style>` blocks, so the components set their styles inline. To change those, [copy the components](#customizing-the-components). -->
生成されるテキスト本文でも、独自のブロックが使われます。`head`ブロック内のCSSでは、見出し、段落、リンク、リスト、テーブルのスタイルを変更できます。コンポーネントの色は変更できません。一部のメールクライアントは`<style>`ブロックを無視するため、コンポーネントではスタイルをインラインで設定しているからです。それらを変更するには、[copy the components](#customizing-the-components)。

<a name="customizing-the-components"></a>
<!-- ### Customizing the components -->
### Customizing the components

<!-- To change the components or the frame itself, copy the framework's view from its `resources/views/mail/` directory into `resources/views/vendor/laravel/mail/`, keep the file name, and edit your copy. Laravel uses your copy in place of its own: -->
コンポーネントやフレーム自体を変更するには、フレームワークのビューをその`resources/views/mail/`ディレクトリから`resources/views/vendor/laravel/mail/`にコピーし、ファイル名を維持したままコピーを編集します。Laravelは自身のビューの代わりに、そのコピーを使用します。

<!--
| Framework view | Your copy |
| --- | --- |
| `laravel::mail.components` | `resources/views/vendor/laravel/mail/components.html` |
| `laravel::mail.message` | `resources/views/vendor/laravel/mail/message.html` |
| `laravel::mail.layout` | `resources/views/vendor/laravel/mail/layout.html` |
-->
| フレームワークのビュー | コピー先 |
| --- | --- |
| `laravel::mail.components` | `resources/views/vendor/laravel/mail/components.html` |
| `laravel::mail.message` | `resources/views/vendor/laravel/mail/message.html` |
| `laravel::mail.layout` | `resources/views/vendor/laravel/mail/layout.html` |

<!-- A copy of `components.html` replaces every component, so keep the ones you don't change. In a component, `{% if mail_text %}` chooses the markup of the text render. -->
`components.html`のコピーはすべてのコンポーネントを置き換えるため、変更しないものも残してください。コンポーネント内では、`{% if mail_text %}`がテキストレンダリングのマークアップを選択します。

<a name="previewing-mail"></a>
<!-- ### Previewing mail -->
### Previewing mail

<!-- While you design an email, you'll want to see it in your browser without sending it to an inbox. `mail::render` returns the `Email` that a transport would receive, without sending it, so a development route can return its HTML: -->
メールをデザインしているときは、受信トレイに送信せずにブラウザで確認したくなるでしょう。`mail::render`は、トランスポートが受け取る`Email`を送信せずに返すため、開発用ルートでそのHTMLを返せます。

```rust
use laravel::mail;
use laravel::view::Html;

pub async fn preview(Params(id): Params<i64>) -> laravel::Result<Html> {
    let order = Order::find_or_fail(id).await?;
    let email = mail::render(OrderShipped::new(order)?)?;

    Ok(Html::raw(email.html().unwrap_or_default()))
}
```

<a name="sending-mail"></a>
<!-- ## Sending mail -->
## Sending mail

<!-- To send a mailable, name its recipients with `mail::to` and choose how to send it. Most handlers should `queue` their email, so the request doesn't wait for the provider and a worker retries the email if the provider fails: -->
mailableを送信するには、`mail::to`で宛先を指定し、送信方法を選択します。ほとんどのハンドラーではメールを`queue`するべきです。これにより、リクエストがプロバイダーを待たずに済み、プロバイダーで障害が発生した場合はワーカーがメールの送信を再試行します。

```rust
use laravel::mail;

use crate::mail::OrderShipped;

pub async fn ship(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let order = Order::find_or_fail(id).await?;
    let customer = User::find_or_fail(order.user_id).await?;

    // Ship the order...

    mail::to(&customer).queue(OrderShipped::new(order)?).await?;

    Ok(Redirect::back())
}
```

<!-- Sending takes ownership of the mailable. To keep using a value after you send it, give the mailable a clone, as in `OrderShipped::new(order.clone())?`. -->
送信時にはmailableの所有権が移動します。送信後も値を使い続けるには、`OrderShipped::new(order.clone())?`のように、mailableにクローンを渡してください。

<!-- There are three ways to send: -->
送信方法は3つあります。

<!--
| Method | The caller waits for | Retries | Survives a crash |
| --- | --- | --- | --- |
| `send` | The provider | No | No |
| `send_background` | Nothing | No | No |
| `queue` | The queue | Yes | Yes |
-->
| メソッド | 呼び出し元が待機する対象 | 再試行 | クラッシュ後も保持されるか |
| --- | --- | --- | --- |
| `send` | プロバイダー | なし | いいえ |
| `send_background` | 何も待たない | なし | いいえ |
| `queue` | キュー | はい | はい |

<!-- Each of them renders the email before it returns, so a view that fails to render or an invalid address fails in the code that sends, and nothing reaches the provider. A mailable that sets its own recipients, with `#[mail(to)]`, may skip `to`, as in `mail::queue(invoice_paid)`. -->
いずれも戻る前にメールをレンダリングするため、ビューのレンダリングに失敗した場合やアドレスが無効な場合は、送信側のコードでエラーが発生し、プロバイダーには何も送られません。`#[mail(to)]` で独自の宛先を設定する mailable では、`mail::queue(invoice_paid)` のように `to` を省略できます。

<a name="recipients"></a>
<!-- ### Recipients -->
### Recipients

<!-- `to`, `cc`, and `bcc` accept a `&str`, a `String`, an `(email, name)` pair, an `Address`, or an array, `Vec`, or slice of them. To send to your users directly, implement `From<&User> for Address` once, such as in `src/models/user.rs`: -->
`to`、`cc`、`bcc` は、`&str`、`String`、`(email, name)` のペア、`Address`、またはそれらの配列、`Vec`、スライスを受け取ります。ユーザーに直接送信するには、`src/models/user.rs` などで `From<&User> for Address` を一度実装します。

```rust
use laravel::mail::{self, Address};

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

<!-- Then you may pass a `&User`, as in any of these: -->
すると、次のいずれの例のようにも `&User` を渡せます。

```rust
mail::to(&user);
mail::to(("taylor@laravel.com", "Taylor Otwell"));
mail::to(["taylor@laravel.com", "james@laravel.com"]);
mail::to(&user).cc("sales@example.com").bcc("audit@example.com");
```

<!-- The same conversion covers an [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user), so a handler can send to the logged-in user. Say your application has a `Welcome` mailable: -->
同じ変換は [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user) にも適用されるため、ハンドラーからログイン中のユーザーに送信できます。アプリケーションに `Welcome` という mailable があるとします。

```rust
use laravel::auth::Authenticated;

pub async fn resend_welcome(user: Authenticated<User>) -> laravel::Result<&'static str> {
    mail::to(&user).queue(Welcome).await?;

    Ok("We've sent the welcome email again.")
}
```

<a name="queueing-mail"></a>
<!-- ### Queueing mail -->
### Queueing mail

<!-- `queue` sends the email from a [queue worker](queues.md#running-the-worker), which retries it when the provider fails. Before you await it, you may delay the email and choose where its job goes. In the `ship` handler above: -->
`queue` は [queue worker](queues.md#running-the-worker) からメールを送信し、プロバイダーで障害が発生すると再試行します。await する前に、メールの送信を遅延させたり、ジョブの送信先を選んだりできます。上記の `ship` ハンドラーでは、次のようにします。

```rust
use laravel::time::ToSpan;

mail::to(&customer)
    .queue(OrderShipped::new(order)?)
    .delay(10.minutes())
    .on_connection("redis")
    .on_queue("mail")
    .await?;
```

<!-- Laravel renders the email when you queue it, and encrypts it with your application key, so password reset links and other secrets are safe in the queue. Like every job, the email waits for the current [database transaction](queues.md#database-transactions) to commit, and a rollback discards it. -->
Laravel はメールをキューに入れる際にレンダリングし、アプリケーションキーで暗号化するため、パスワードリセットリンクやその他の機密情報はキュー内で安全に保たれます。他のすべてのジョブと同様に、メールは現在の [database transaction](queues.md#database-transactions) がコミットされるまで待機し、ロールバックされると破棄されます。

<!-- The email's content is fixed when you queue it, so a delayed email shows the order as it was then. When an email must show data as of sending, dispatch a [job](queues.md) of your own that loads the data and calls `send`: -->
メールの内容はキューに入れた時点で確定するため、遅延送信されるメールにはその時点の注文が表示されます。送信時点のデータをメールに表示する必要がある場合は、データを読み込んで `send` を呼び出す独自の [job](queues.md) をディスパッチします。

```rust
use laravel::mail;
use laravel::queue::{Queueable, job};

#[derive(Queueable)]
pub struct SendDeliveryUpdate {
    pub order_id: i64,
}

#[job]
impl SendDeliveryUpdate {
    async fn handle(self) -> laravel::Result<()> {
        let order = Order::find_or_fail(self.order_id).await?;
        let customer = User::find_or_fail(order.user_id).await?;

        mail::to(&customer).send(OrderShipped::new(order)?).await?;

        Ok(())
    }
}
```

<a name="sending-in-the-background"></a>
<!-- ### Sending in the background -->
### Sending in the background

<!-- `send_background` sends the email without a queue, and without making the caller wait for the provider. In the `ship` handler, there's no `.await`: -->
`send_background` はキューを使わず、呼び出し元をプロバイダーの応答待ちにすることもなくメールを送信します。`ship` ハンドラーには `.await` がありません。

```rust
mail::to(&customer).send_background(OrderShipped::new(order)?)?;
```

<!-- The email sends from a background task in the same process, and Laravel reports its errors. Inside a database transaction, it waits for the commit. A background send isn't retried and doesn't survive a crash or a deploy, so use `queue` for email that must arrive. -->
メールは同じプロセス内のバックグラウンドタスクから送信され、Laravel がそのエラーを報告します。データベーストランザクション内では、コミットを待ってから送信されます。バックグラウンド送信は再試行されず、クラッシュやデプロイをまたいで維持されないため、必ず届く必要があるメールには `queue` を使用してください。

<a name="attachments"></a>
<!-- ## Attachments -->
## Attachments

<!-- To attach a file, pass an `Attachment` to the message's `attach` method, or to a derived mailable's `#[mail(attach)]` field. This function builds an invoice email from a PDF your application has rendered: -->
ファイルを添付するには、メッセージの `attach` メソッド、または派生した mailable の `#[mail(attach)]` フィールドに `Attachment` を渡します。この関数は、アプリケーションがレンダリングした PDF から請求書メールを作成します。

```rust
use laravel::mail::{Attachment, Message};

pub fn invoice_email(number: i64, pdf: Vec<u8>) -> Message {
    Message::new()
        .subject(format!("Invoice #{number}"))
        .attach(Attachment::from_bytes(pdf, format!("Invoice-{number}.pdf")))
        .attach(Attachment::from_path("resources/terms.pdf"))
}
```

<!-- These constructors cover the places a file comes from: -->
これらのコンストラクターは、ファイルの取得元に対応しています。

<!--
| Constructor | Attaches | Reads the file |
| --- | --- | --- |
| `from_bytes(contents, name)` | Bytes you already have, such as a `Vec<u8>` or a `String` | Already in memory |
| `from_upload(&file)` | An [uploaded file](requests.md) | When you await it |
| `from_storage(path)`, `from_storage_disk(disk, path)` | A file on a [storage disk](filesystem.md) | When the email sends |
| `from_path(path)` | A file that ships with your application, relative to its base path | When the email sends |
| `from_url(url)` | A file at an HTTPS URL | When the email sends |
-->
| コンストラクター | 添付するもの | ファイルを読み込むタイミング |
| --- | --- | --- |
| `from_bytes(contents, name)` | `Vec<u8>` や `String` など、すでに手元にあるバイト列 | すでにメモリ内に存在 |
| `from_upload(&file)` | [uploaded file](requests.md) | await したとき |
| `from_storage(path)`, `from_storage_disk(disk, path)` | [storage disk](filesystem.md) 上のファイル | メールの送信時 |
| `from_path(path)` | アプリケーションに同梱されるファイル（アプリケーションのベースパスからの相対パスで指定） | メールの送信時 |
| `from_url(url)` | HTTPS URL にあるファイル | メール送信時 |

<!-- `name` and `content_type` set the file name and content type that the recipient sees. The name defaults to the last segment of the path or URL, and the content type to a guess from the name. An email's attachments may hold up to 25 MiB together. -->
`name` と `content_type` は、受信者に表示されるファイル名とコンテンツタイプを設定します。デフォルトでは、名前はパスまたは URL の最後のセグメントになり、コンテンツタイプは名前から推測されます。メールの添付ファイルは合計で最大 25 MiB まで保持できます。

<!-- A queued email's job holds bytes and uploads in full, but holds only the path of a storage file. For a queued email with a large file, store the file on a disk that your workers can reach, and attach it with `from_storage_disk`. This handler emails a signed contract that the user uploads: -->
キューに入れたメールのジョブは、バイト列とアップロードされたファイルを完全な形で保持しますが、ストレージ上のファイルについてはパスのみを保持します。大きなファイルを含むメールをキューに入れる場合は、ワーカーがアクセスできるディスクにファイルを保存し、`from_storage_disk` で添付してください。このハンドラーは、ユーザーがアップロードした署名済みの契約書をメールで送信します:

```rust
use laravel::auth::Authenticated;
use laravel::mail::{self, Attachment, Mailable};

#[derive(Mailable)]
pub struct ContractReceived {
    #[mail(attach)]
    pub contract: Attachment,
}

pub async fn store(user: Authenticated<User>, request: Request) -> laravel::Result<Redirect> {
    let contract = request.file("contract").or_abort(422)?;
    let path = contract.store("mail-attachments").disk("s3").await?;

    mail::to(&user)
        .queue(ContractReceived {
            contract: Attachment::from_storage_disk("s3", path).name("Contract.pdf"),
        })
        .await?;

    Ok(Redirect::back())
}
```

<!-- `store` generates a file name, so set `name` to the name the recipient sees. The file must still exist when the email sends, including retries a minute or more later. Laravel doesn't delete it, so remove old files with a storage lifecycle rule or a [scheduled task](scheduling.md). -->
`store` はファイル名を生成するため、`name` を受信者に表示する名前に設定してください。1 分以上後の再試行も含め、メールが送信される時点でファイルが存在している必要があります。Laravel はファイルを削除しないため、ストレージのライフサイクルルールまたは [scheduled task](scheduling.md) で古いファイルを削除してください。

<a name="inline-images"></a>
<!-- ### Inline images -->
### Inline images

<!-- To show an image inside the email, rather than as an attachment, `embed` it under a content ID. The HTML body, or a mail view, shows it with a `cid:` URL: -->
画像を添付ファイルとしてではなくメール内に表示するには、コンテンツ ID を指定して `embed` します。HTML 本文またはメールビューでは、`cid:` URL を使って画像を表示します:

```rust
use laravel::mail::{Attachment, Message};

Message::new()
    .subject("Welcome to Acme")
    .embed("logo", Attachment::from_path("resources/images/logo.png"))
    .html(r#"<img src="cid:logo" alt="Acme"><p>Thanks for signing up.</p>"#)
```

<a name="tracing-and-logging"></a>
<!-- ## Tracing and logging -->
## Tracing and logging

<!-- Laravel [traces](tracing.md) each email in a `mail.render` span and a `mail.send` span. The spans carry the mailable's type, the mailer, and IDs, but not addresses, subjects, or bodies. A queued email's job continues the trace of the code that queued it. Each successful send also writes a `debug` line under the `laravel::mail` target, as [Framework log lines](logging.md#framework-log-lines) describes. -->
Laravel は、各メールを `mail.render` スパンと `mail.send` スパンで [traces](tracing.md) します。スパンには mailable の型、メーラー、ID が含まれますが、アドレス、件名、本文は含まれません。キューに入れたメールのジョブは、そのメールをキューに入れたコードのトレースを引き継ぎます。送信が成功するたびに、[Framework log lines](logging.md#framework-log-lines) の説明に従って、`laravel::mail` ターゲットに `debug` の行も書き込まれます。

<a name="writing-a-transport"></a>
<!-- ## Writing a transport -->
## Writing a transport

<!-- To send through another provider, write a transport. A transport implements `laravel::mail::Transport`, which has one async method. This Postmark transport uses Laravel's [HTTP client](http-client.md), so the HTTP fake can test it: -->
別のプロバイダー経由で送信するには、トランスポートを作成します。トランスポートは、非同期メソッドを 1 つ持つ `laravel::mail::Transport` を実装します。この Postmark トランスポートは Laravel の [HTTP client](http-client.md) を使用するため、HTTP フェイクでテストできます:

```rust
use laravel::http::client;
use laravel::mail::{Email, SentMessage, Transport};

pub struct PostmarkTransport {
    pub token: String,
}

#[derive(Deserialize)]
struct Accepted {
    #[serde(rename = "MessageID")]
    id: String,
}

impl Transport for PostmarkTransport {
    async fn send(&self, email: &Email) -> laravel::Result<SentMessage> {
        let to: Vec<String> = email.to().iter().map(ToString::to_string).collect();

        let accepted: Accepted = client::post("https://api.postmarkapp.com/email")
            .header("X-Postmark-Server-Token", &self.token)
            .json(json!({
                "From": email.from().to_string(),
                "To": to.join(","),
                "Subject": email.subject(),
                "HtmlBody": email.html(),
                "TextBody": email.text(),
            }))
            .ensure_successful()
            .await?
            .json()?;

        Ok(SentMessage::new(accepted.id))
    }
}
```

<!-- The transport receives an email that Laravel has already rendered and checked. Return the provider's errors from `send`, and a queue worker retries a queued email. A `4xx` response from `ensure_successful`, other than `408`, `409`, or `429`, fails the email without a retry, because sending it again would fail the same way. -->
トランスポートは、Laravel がすでにレンダリングしてチェックしたメールを受け取ります。`send` からプロバイダーのエラーを返すと、キューワーカーがキューに入れたメールの送信を再試行します。`ensure_successful` からの `4xx` レスポンスは、`408`、`409`、`429` を除き、再試行せずにメールを失敗させます。再送信しても同じように失敗するためです。

<!-- Register the transport as a driver from a [service provider](providers.md). The provider reads the token into a config section, and the driver's factory builds the transport on the mailer's first send: -->
[service provider](providers.md) からトランスポートをドライバーとして登録します。プロバイダーはトークンを設定セクションに読み込み、ドライバーのファクトリーはメーラーの初回送信時にトランスポートを構築します:

```rust
use laravel::config::{Config, Env};
use laravel::container::Registrar;
use laravel::foundation::ServiceProvider;

pub struct PostmarkConfig {
    pub token: String,
}

pub struct PostmarkProvider;

impl ServiceProvider for PostmarkProvider {
    fn config(&self, config: &mut Config, env: &Env) {
        config.set(PostmarkConfig {
            token: env.get("POSTMARK_TOKEN").unwrap_or_default(),
        });
    }

    fn register(&self, app: &mut Registrar) {
        app.mail().extend("postmark", async |app, _mailer| {
            let token = app.config().section::<PostmarkConfig>().token.clone();

            Ok(PostmarkTransport { token })
        });
    }
}
```

<!-- Then define a mailer that uses the driver in `src/config/mail.rs`, and select it: -->
次に、`src/config/mail.rs`でそのドライバーを使用するメーラーを定義し、選択します。

```rust
mail.add_mailer("postmark", MailerConfig::custom("postmark"));
```

```ini
MAIL_MAILER=postmark
```

<!-- A transport may also read options that a message sets with `with`, as the `resend` transport reads its templates. Define one by implementing `TransportOption`, and read it in `send` with `email.option::<MessageStream>()?`: -->
`resend`トランスポートがテンプレートを読み取るように、トランスポートはメッセージが`with`で設定したオプションを読み取ることもできます。`TransportOption`を実装してオプションを定義し、`send`内で`email.option::<MessageStream>()?`を使って読み取ります。

```rust
use laravel::mail::TransportOption;

#[derive(Serialize, Deserialize)]
pub struct MessageStream(pub String);

impl TransportOption for MessageStream {
    const NAME: &'static str = "postmark.message_stream";
}
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that sends email, you want to know which email it sent and to whom, without reaching a provider. `mail::fake()` records email instead of sending it. The fake keeps each mailable with the email it rendered, so your assertions can check the mailable's fields as well as the views, and a template error fails the test: -->
メールを送信するコードをテストするときは、プロバイダーに接続せずに、どのメールが誰に送信されたかを確認したいものです。`mail::fake()`はメールを送信する代わりに記録します。このフェイクは各 mailable を、それをレンダリングしたメールとともに保持するため、アサーションではビューだけでなく mailable のフィールドも確認でき、テンプレートにエラーがあるとテストが失敗します。

```rust
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn shipping_an_order_emails_the_customer(app: Application) -> laravel::Result<()> {
    let user = create!(User { name: "Taylor", email: "taylor@laravel.com", password: "password" }).await?;
    let order = create!(Order { user_id: user.id, total: 2500 }).await?;
    let mail = mail::fake();

    app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

    mail.assert_queued_where::<OrderShipped>(|queued| {
        queued.mailable().order.id == order.id && queued.has_to("taylor@laravel.com")
    });

    Ok(())
}
```

<!-- `send` and `send_background` count as sent, and `queue` counts as queued: -->
`send`と`send_background`は送信済みとしてカウントされ、`queue`はキューに登録済みとしてカウントされます。

<!--
| Method | Asserts or returns |
| --- | --- |
| `assert_sent::<T>()`, `assert_queued::<T>()` | A mailable of type `T` was sent, or queued, at least once |
| `assert_sent_where::<T>(predicate)`, `assert_queued_where::<T>(predicate)` | A sent, or queued, email of type `T` matches the predicate |
| `assert_sent_times::<T>(count)`, `assert_queued_times::<T>(count)` | A mailable of type `T` was sent, or queued, exactly `count` times |
| `assert_not_sent::<T>()` | No mailable of type `T` was sent or queued |
| `assert_nothing_sent()` | No email was sent or queued |
| `sent::<T>()`, `queued::<T>()` | Each sent, or queued, email of type `T` with its mailable, in order |
-->
| メソッド | アサート内容または戻り値 |
| --- | --- |
| `assert_sent::<T>()`, `assert_queued::<T>()` | 型 `T` の mailable が少なくとも1回送信された、またはキューに追加された |
| `assert_sent_where::<T>(predicate)`, `assert_queued_where::<T>(predicate)` | 型 `T` の送信済み、またはキューに登録済みのメールが述語に一致する |
| `assert_sent_times::<T>(count)`, `assert_queued_times::<T>(count)` | 型 `T` の mailable が正確に `count` 回送信された、またはキューに追加された |
| `assert_not_sent::<T>()` | 型 `T` の mailable が送信もキューへの追加もされていないこと |
| `assert_nothing_sent()` | メールが送信もキューへの追加もされていない |
| `sent::<T>()`, `queued::<T>()` | 送信済み、またはキューに登録済みの型 `T` の各メールとその mailable（順序どおり） |

<!-- The predicate receives the email, with accessors such as `subject()`, `html()`, and `text()`, and `has_to`, `has_cc`, and `has_bcc` to check recipients. `mailable()` returns the mailable you sent, so you may compare its fields with your test's data. For a queued email, the predicate can also check where the job would go, with `connection()`, `queue()`, and `delay()`: -->
述語はメールを受け取ります。このメールには、`subject()`、`html()`、`text()`などのアクセサーと、受信者を確認するための`has_to`、`has_cc`、`has_bcc`があります。`mailable()`は送信した mailable を返すため、そのフィールドをテストのデータと比較できます。キューに追加されたメールの場合、述語は`connection()`、`queue()`、`delay()`を使って、ジョブの送信先も確認できます。

```rust
mail.assert_queued_where::<OrderShipped>(|queued| queued.queue() == "mail" && queued.delay() == 10.minutes());
```

<!-- To test a mailable on its own, render it with `mail::render`, as in [Previewing mail](#previewing-mail), and check the `Email` it returns. -->
mailable を単独でテストするには、[Previewing mail](#previewing-mail)のように`mail::render`でレンダリングし、返された`Email`を確認します。
