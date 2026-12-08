<!-- # Mail -->
# Mail

- [Introduction](#introduction)
- [Configuration](#configuration)
    - [Mailers](#mailers)
    - [Resend](#resend)
        - [Templates and topics](#transport-options)
    - [Amazon SES](#amazon-ses)
    - [Failing over](#failing-over)
    - [Defining your own mailers](#defining-your-own-mailers)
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

<!-- Sending transactional email such as order confirmations and password resets should be clean and predictable. With `laravel::mail`, you represent each type of email as a mailable struct whose fields populate an email [view](views.md), and deliver it through Resend, Amazon SES, or a custom transport. -->
注文確認やパスワードのリセットなどのトランザクションメールは、一貫した方法で送信できることが大切です。`laravel::mail`ではメールの種類ごとにmailable構造体を定義し、そのフィールドでメールの[view](views.md)を埋めて、Resend、Amazon SES、または独自のトランスポートで配信します。

<!-- Laravel does not bundle an SMTP transport out of the box, though applications and packages may add one by [writing a custom transport](#writing-a-transport). -->
Laravelには標準のSMTPトランスポートはありません。アプリケーションやパッケージで[writing a custom transport](#writing-a-transport)の手順に従って追加できます。

<a name="configuration"></a>
<!-- ## Configuration -->
## Configuration

<!-- The mail configuration names the default mailer, the sender, and the mailers themselves. To get started, set these variables in `.env`: -->
メール設定では、デフォルトのメーラー、送信者、および使用するメーラーを指定します。まず`.env`に次の変数を設定します。

| 変数 | 設定対象 | デフォルト |
| --- | --- | --- |
| `MAIL_MAILER` | デフォルトのメーラー | `log` |
| `MAIL_FROM_ADDRESS`、`MAIL_FROM_NAME` | 送信者を個別に指定しないメールの送信者 | アドレスは`hello@example.com`、名前は`APP_NAME` |
| `MAIL_QUEUE_CONNECTION`、`MAIL_QUEUE` | [queued email](#queueing-mail)の投入先 | デフォルトのキュー接続とキュー |
| `MAIL_LOGO_URL` | [email header](#mail-views)に表示する画像 | なし。ヘッダーに`APP_NAME`を表示 |

<a name="mailers"></a>
<!-- ### Mailers -->
### Mailers

<!-- Each mailer sends email through a transport: -->
各メーラーはトランスポートを通じてメールを送信します。

| トランスポート | 説明 |
| --- | --- |
| `resend` | [Resend's API](#resend)経由で送信します。 |
| `ses` | [Amazon SES](#amazon-ses)経由で送信します。`ses`機能が必要です。 |
| `log` | メールを配信せず、アプリケーションログに記録します。 |
| `failover` | [failing over](#failing-over)時に、成功するまで順番にメーラーを試します。 |

<!-- The `log` mailer is the default, so a new application sends nothing until you choose a provider. Keep it for local development. It logs each email's sender, recipients, subject, and plain-text body at `info`, and the HTML body at `debug`, so you can read what your application would have sent. -->
デフォルトのメーラーは`log`なので、新しいアプリケーションはプロバイダーを選ぶまでメールを配信しません。ローカル開発ではこの設定を維持してください。各メールの送信者、受信者、件名、プレーンテキスト本文を`info`レベル、HTML本文を`debug`レベルで記録するため、実際に送信する内容を確認できます。

<!-- To send one email through a mailer other than the default, such as the `ses` mailer, start with `mail::mailer` instead of `mail::to`: -->
1通だけデフォルト以外のメーラー（例：`ses`）で送るには、`mail::mailer`から始めます。通常の開始点は`mail::to`です。

```rust
mail::mailer("ses").to(&customer).send(OrderShipped::new(order)?).await?;
```

<a name="resend"></a>
<!-- ### Resend -->
### Resend

<!-- [Resend](https://resend.com) needs only an API key and no Cargo feature, so it's the shortest path from the `log` mailer to real email. Set `RESEND_API_KEY` to your API key, and select the mailer: -->
[Resend](https://resend.com)にはAPIキーだけが必要で、Cargoの機能を有効にする必要はありません。`log`メーラーから実際の配信に切り替える最も簡単な方法です。`RESEND_API_KEY`にAPIキーを設定してメーラーを選択します。

```ini
MAIL_MAILER=resend
RESEND_API_KEY=re_123
```

<a name="transport-options"></a>
<!-- #### Templates and topics -->
#### Templates and topics

<!-- Resend can store an email's design as a hosted template, and lets recipients unsubscribe by topic. `with` adds an option that only the `resend` transport reads: -->
Resendではメールのデザインをホスト型テンプレートに保存し、受信者がトピック別に購読を解除できます。`with`は`resend`トランスポートだけが読み取るオプションを追加します。

```rust
use laravel::mail::{Message, resend};
use laravel::view::{data, view};

Message::new()
    .subject("Welcome to Acme")
    .with(
        resend::Template::new("welcome")
            .variable("CTA_LINK", "https://acme.test/start"),
    );

Message::new()
    .subject("What's new in October")
    .view(view("mail.changelog", data! { month => "October" }))
    .with(resend::Topic::new("product-updates"));
```

<!-- A Resend template supplies the body, so the first message has no `view`, `html`, or `text`. Other transports ignore Resend's options, so a template email fails on SES, which has no body to send. -->
Resendのテンプレートが本文を提供するため、最初のメッセージには`view`、`html`、`text`がありません。他のトランスポートはResendのオプションを無視します。そのためSESでこのテンプレートメールを送信すると、本文がなく失敗します。

<a name="amazon-ses"></a>
<!-- ### Amazon SES -->
### Amazon SES

<!-- To send through Amazon SES, enable Laravel's `ses` feature in your `Cargo.toml`: -->
Amazon SESで送るには、Laravelの`ses`機能を`Cargo.toml`で有効にします。

```toml
laravel-rust = { version = "0.1", features = ["ses"] }
```

<!-- The `ses` mailer reads `AWS_DEFAULT_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and `AWS_SESSION_TOKEN`. Without them, it uses the AWS SDK's defaults, such as a server's IAM role. `SES_CONFIGURATION_SET` sends every email with that configuration set: -->
`ses`メーラーは`AWS_DEFAULT_REGION`、`AWS_ACCESS_KEY_ID`、`AWS_SECRET_ACCESS_KEY`、`AWS_SESSION_TOKEN`を読み取ります。指定しない場合は、サーバーのIAMロールなどAWS SDKのデフォルトを使用します。`SES_CONFIGURATION_SET`を指定すると、すべてのメールにその設定セットを使用します。

```ini
MAIL_MAILER=ses
AWS_DEFAULT_REGION=us-east-1
SES_CONFIGURATION_SET=transactional
```

<a name="failing-over"></a>
<!-- ### Failing over -->
### Failing over

<!-- When your provider has an outage, a failover mailer sends through a backup. The built-in `failover` mailer tries `resend`, then `ses`, and logs a warning when one fails before moving on to the next. To use it, select it as your default mailer: -->
プロバイダーに障害が起きると、フェイルオーバーメーラーが予備のメーラーで送信します。組み込みの`failover`メーラーは`resend`、`ses`の順に試し、失敗すると警告を記録して次に進みます。使うにはデフォルトのメーラーに設定します。

```ini
MAIL_MAILER=failover
```

<!-- To fail over in a different order, or between other mailers, [define your own](#defining-your-own-mailers) `failover` mailer: -->
異なる順序や異なるメーラーの組み合わせで切り替える場合は、[define your own](#defining-your-own-mailers)の手順で`failover`メーラーを構成します。

```rust
mail.add_mailer("failover", MailerConfig::failover(["ses", "resend"]));
```

<a name="defining-your-own-mailers"></a>
<!-- ### Defining your own mailers -->
### Defining your own mailers

<!-- When you need another mailer beyond the defaults, such as a second Resend account for marketing email, create a `src/config/mail.rs` [configuration file](configuration.md#config-files). Start from `Mail::from_env`, which already includes the mailers above, and add yours: -->
マーケティング用の2つ目のResendアカウントなど、追加のメーラーが必要な場合は`src/config/mail.rs`に[configuration file](configuration.md#config-files)を作成します。上記のメーラーが含まれる`Mail::from_env`をベースに追加します。

```rust
// src/config/mail.rs
use laravel::config::mail::{Mail, Resend};
use laravel::config::{self, Env};

#[config::section]
fn mail(env: &Env) -> Mail {
    let mut mail = Mail::from_env(env);

    mail.add_mailer("marketing", Resend::new(env.require::<String>("RESEND_MARKETING_KEY")));

    mail
}
```

<!-- Then add the file to `src/config/mod.rs`: -->
次に、このファイルを`src/config/mod.rs`に追加します。

```rust
mod mail;
```

<!-- You may then send through the mailer by name, as in `mail::mailer("marketing")`. -->
これで`mail::mailer("marketing")`のようにメーラーを名前で指定して送信できます。

<a name="writing-mailables"></a>
<!-- ## Writing mailables -->
## Writing mailables

<!-- A mailable is a struct representing one kind of email, typically placed in `src/mail.rs`. Derive `Mailable` to expose its fields directly to its email view. For example, suppose your application has an `Order` [model](models.md): -->
mailableは1種類のメールを表す構造体で、通常は`src/mail.rs`に置きます。`Mailable`を導出すると、メールビューからフィールドを直接参照できます。たとえばアプリケーションに`Order`という[model](models.md)があるとします。

```rust
use laravel::mail::Mailable;

#[derive(Mailable)]
#[mail(subject = "Your order has shipped")]
pub struct OrderShipped {
    pub order: Order,
    pub url: String,
}
```

<!-- The email's view is named after the struct in kebab case, so `OrderShipped` renders `resources/views/mail/order-shipped.html`. The view reads each field by its name, as in `{{ order.id }}`, so each field's type must implement `Serialize`. -->
メールビューの名前は、構造体名をケバブケースにしたものです。そのため`OrderShipped`は`resources/views/mail/order-shipped.html`をレンダリングします。ビューは`{{ order.id }}`のように各フィールドを名前で参照するため、各フィールドの型が`Serialize`を実装する必要があります。

<!-- By default, `#[derive(Mailable)]` renders that view as the email's HTML body and automatically generates a matching [plain-text version](#plain-text-versions) from it, ensuring mail clients and spam filters receive both formats without you having to maintain two separate templates. -->
デフォルトでは`#[derive(Mailable)]`がこのビューをHTML本文としてレンダリングし、対応する[plain-text version](#plain-text-versions)を自動生成します。2種類のテンプレートを管理しなくても、メールクライアントとスパムフィルターに両方の形式が届きます。

<!-- You can customize the subject, HTML view, and plain-text view using options in `#[mail(..)]`. If you omit `subject`, Laravel converts the struct name into words (such as `"Order Shipped"`). Subject strings may also interpolate struct fields using `{field}` placeholders, and `view` overrides the default template path: -->
`#[mail(..)]`のオプションで件名、HTMLビュー、プレーンテキストビューを指定できます。`subject`を省略すると、Laravelは構造体名を単語に分割します（例：`"Order Shipped"`）。件名には`{field}`プレースホルダーでフィールドを埋め込めます。`view`でデフォルトのテンプレートパスを変更できます。

```rust
#[derive(Mailable)]
#[mail(subject = "Order #{order_id} has shipped", view = "mail.shipped")]
pub struct OrderShipped {
    pub order_id: i64,
    pub url: String,
}
```

<!-- If you prefer to write a dedicated plain-text template instead of using the generated text body, pass `text` alongside `view` (or specify `text` on its own to send a plain-text-only email): -->
自動生成されるテキスト本文の代わりに専用のテンプレートを使うには、`text`と`view`を一緒に渡します。`text`だけを指定すると、プレーンテキストのみで送信します。

```rust
#[derive(Mailable)]
#[mail(
    subject = "Your order has shipped",
    view = "mail.shipped",
    text = "mail.shipped-text",
)]
pub struct OrderShipped {
    pub order: Order,
    pub url: String,
}
```

<!-- When a mailable needs computed fields (such as a route URL or a formatted total), define a constructor on the struct so callers do not have to build those values every time they send the email. Because you construct the mailable inside your handler or job, the constructor has access to `route!`, `laravel::config()`, and the current request context: -->
ルートURLや書式付きの合計など計算したフィールドが必要な場合は、構造体にコンストラクタを定義します。送信のたびに呼び出し元が値を組み立てずに済みます。mailableはハンドラーやジョブ内で作成するため、コンストラクタでは`route!`、`laravel::config()`、現在のリクエストコンテキストを参照できます。

```rust
use laravel::prelude::*;

impl OrderShipped {
    pub fn new(order: Order) -> laravel::Result<Self> {
        let url = route!(orders::show, &order)?;

        Ok(Self { order, url })
    }
}
```

<!-- You can also annotate struct fields to set recipients and attachments directly on the mailable. `#[mail(to)]`, `#[mail(cc)]`, `#[mail(bcc)]`, and `#[mail(reply_to)]` accept any type that converts into [recipients](#recipients) while keeping the field available in your template, whereas `#[mail(attach)]` attaches an [`Attachment`](#attachments) without passing it to the template: -->
構造体のフィールドに属性を付けて、mailableに受信者や添付ファイルを直接指定することもできます。`#[mail(to)]`、`#[mail(cc)]`、`#[mail(bcc)]`、`#[mail(reply_to)]`は[recipients](#recipients)に変換できる型を受け取り、テンプレートでもそのフィールドを参照できます。`#[mail(attach)]`は[`Attachment`](#attachments)を添付し、そのフィールドをテンプレートに渡しません。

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

<a name="building-the-message-yourself"></a>
<!-- ### Building the message yourself -->
### Building the message yourself

<!-- For tags, headers, or a message that changes with its data, implement `Mailable` yourself. Its `build` method returns the `Message` to send: -->
タグやヘッダーが必要な場合や、データによってメッセージが変わる場合は、`Mailable`を実装します。`build`メソッドは送信する`Message`を返します。

```rust
use laravel::mail::{Mailable, Message};
use laravel::prelude::*;
use laravel::view::{data, view};

pub struct OrderShipped {
    pub order: Order,
}

impl Mailable for OrderShipped {
    fn build(&self) -> laravel::Result<Message> {
        let url = route!(orders::show, &self.order)?;

        Ok(Message::new()
            .subject(format!("Order #{} has shipped", self.order.id))
            .view(view("mail.order-shipped", data! { order => self.order, url }))
            .tag("category", "shipping"))
    }
}
```

<!-- `Message` is a builder with these methods: -->
`Message`は次のメソッドを持つビルダーです。

| メソッド | 設定対象 |
| --- | --- |
| `from` | `MAIL_FROM_ADDRESS`を上書きする送信者。 |
| `reply_to` | 返信先アドレス。 |
| `to`、`cc`、`bcc` | 送信時に指定した宛先に追加する受信者。 |
| `subject` | 件名。 |
| `view` | HTML本文と、同じビューから生成するテキスト本文。 |
| `html`、`text` | `View`または文字列から設定する、HTMLまたはプレーンテキスト単独の本文。 |
| `attach` | [attachment](#attachments)。 |
| `embed` | [inline image](#inline-images)。 |
| `header` | `List-Unsubscribe`などのカスタムヘッダー。 |
| `tag` | フィルターやWebhookで使えるよう、プロバイダーがメールと一緒に保存する名前と値。 |
| `with` | [Resend template](#transport-options)など特定のプロバイダー向けのオプション。 |

<!-- `build` borrows `&self` so the [mail fake](#testing) can retain the mailable for assertions in tests. Pass fields by reference (such as `.to(&self.user)` and `.text(&self.summary)`), and clone owned values when needed (such as `.attach(self.pdf.clone())`, since `Attachment` shares its underlying bytes cheaply). -->
`build`は`&self`を借用するため、[mail fake](#testing)はテストで検証するmailableを保持できます。フィールドは`.to(&self.user)`や`.text(&self.summary)`のように参照で渡してください。所有する値は必要に応じてクローンします。たとえば`.attach(self.pdf.clone())`では`Attachment`が内部のバイト列を低コストで共有します。

<!-- Because `Message` itself implements `Mailable`, you may send quick one-off emails without defining a dedicated struct: -->
`Message`自体が`Mailable`を実装しているので、専用の構造体を定義せずに単発のメールを送信できます。

```rust
use laravel::mail::{self, Message};

mail::to("ops@example.com")
    .send(Message::new().subject("Import finished").text("The nightly import finished."))
    .await?;
```

<a name="mail-views"></a>
<!-- ## Mail views -->
## Mail views

<!-- Mail views are standard [views](views.md) stored in `resources/views`. Extending `laravel::mail.message` wraps your email in Laravel's default responsive layout, complete with a branded header (displaying your logo or `APP_NAME` linked to `APP_URL`) and footer. Place your email's body inside the `content` block: -->
メールビューは通常の[views](views.md)で、`resources/views`に保存します。`laravel::mail.message`を継承すると、Laravelのデフォルトのレスポンシブレイアウトでメールを包みます。ヘッダーにはロゴまたは`APP_NAME`が表示され、`APP_URL`にリンクします。フッターも含まれます。本文は`content`ブロックに記述します。

```html
<!-- resources/views/mail/order-shipped.html -->
{% extends "laravel::mail.message" %}
{% import "laravel::mail.components" as mail %}

{% block content %}
    <h1>Your order shipped</h1>
    <p>
        Thanks for shopping with us! We've packed up order #{{ order.id }} and handed it
        to the carrier.
    </p>
    <p>
        Use the tracking link below for the latest updates. It may take a few hours for
        the first scan to appear.
    </p>

    {% call mail.panel() %}
        <strong>Estimated delivery</strong><br>
        {{ order.eta }}
    {% endcall %}

    {{ mail.button("Track your order", url) }}
{% endblock %}
```

<!-- Mail views render without the current request, so they don't receive the session, validation errors, or data shared with `laravel::view::share`. -->
メールビューは現在のリクエストと独立してレンダリングされるため、セッション、バリデーションエラー、`laravel::view::share`で共有したデータは受け取りません。

<!-- To show your logo in the header, set `MAIL_LOGO_URL` to a public URL. Use a PNG 64 pixels tall and at most 400 pixels wide, because Gmail and Outlook don't show SVG images. -->
ヘッダーにロゴを表示するには、`MAIL_LOGO_URL`に公開URLを設定します。GmailとOutlookはSVG画像を表示しないため、高さ64ピクセル、幅400ピクセル以下のPNGを使用してください。

<a name="mail-components"></a>
<!-- ### Mail components -->
### Mail components

<!-- ![An order-shipped email with an estimated delivery date range and a Track your order button](images/mail-order-shipped.webp) -->
![An order-shipped email with an estimated delivery date range and a Track your order button](images/mail-order-shipped.webp)

<!-- Laravel's built-in mail components give your emails a clean, modern design that looks great out of the box and works well for most applications, saving you from wrestling with email HTML and inline styles. Import the [macro components](templates.md#components-with-macros) from `laravel::mail.components` in each view that uses them, as shown above: -->
Laravelの組み込みメールコンポーネントを使うと、メールのHTMLやインラインスタイルを細かく調整せずに、多くのアプリケーションに適したデザインを適用できます。上の例のように、使うビューごとに[macro components](templates.md#components-with-macros)を`laravel::mail.components`からインポートします。

| コンポーネント | 表示内容 |
| --- | --- |
| `mail.button(label, url, color="primary", align="left")` | 黒いボタンとして表示するリンク。`color`が`"secondary"`なら白地に枠線を付けます。`align`には`"center"`と`"right"`も指定できます。 |
| `{% call mail.panel() %}..{% endcall %}` | 内容を区切って表示するボックス |
| `{% call mail.table() %}..{% endcall %}` | HTMLの`<table>`を囲む要素 |
| `{% call mail.subcopy() %}..{% endcall %}` | 本文下の補足。`subcopy`ブロックに記述します。 |
| `mail.header(name, url, logo=none)` | `laravel::mail.message`が表示するヘッダー行 |
| `{% call mail.footer() %}..{% endcall %}` | `laravel::mail.message`が表示するフッター行 |

<!-- `laravel::mail.message` has these blocks: -->
`laravel::mail.message`には次のブロックがあります。

| ブロック | 内容 | デフォルト |
| --- | --- | --- |
| `content` | メール本文 | 空 |
| `subcopy` | ボタンのURLなどの補足 | 空 |
| `header` | ヘッダー行 | `mail.header(app_name, app_url, logo=mail_logo)` |
| `footer` | フッター行 | `© {{ app_name }}. All rights reserved.` |
| `head` | `<head>`内の追加タグ | 空 |

<!-- Every mail view can read `app_name`, `app_url`, and `mail_logo`, from `APP_NAME`, `APP_URL`, and `MAIL_LOGO_URL`. -->
すべてのメールビューから`app_name`、`app_url`、`mail_logo`を参照できます。それぞれ`APP_NAME`、`APP_URL`、`MAIL_LOGO_URL`に由来します。

<a name="plain-text-versions"></a>
<!-- ### Plain text versions -->
### Plain text versions

<!-- Some people read email as plain text, and spam filters trust an email more when it has a text body. `view` generates a text body for every email by rendering the template with simplified component markup and converting that HTML into plain text. The order email above becomes: -->
メールをプレーンテキストで読む人もいます。また、スパムフィルターはテキスト本文があるメールをより信頼します。`view`は簡略化したコンポーネントのマークアップでテンプレートをレンダリングし、そのHTMLをプレーンテキストに変換して各メールのテキスト本文を生成します。上の注文メールは次のようになります。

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
2回目のレンダリングでは`mail_text`が真になるので、独自のビューでは`{% if not mail_text %}<img src="..." alt="">{% endif %}`のようにテキストに不要なマークアップを省けます。本文を自分で記述するには、`text`にビューまたは文字列を渡すか、導出したmailableに`text`オプションを設定します。

<a name="customizing-the-layout"></a>
<!-- ### Customizing the layout -->
### Customizing the layout

<!-- To give every email the same footer, header, or extra CSS, write your own base view. Extend `laravel::mail.message` and override its blocks: -->
すべてのメールでフッター、ヘッダー、追加のCSSを共通化するには、独自のベースビューを作成します。`laravel::mail.message`を継承してブロックを上書きします。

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
次に`laravel::mail.message`の代わりに独自のベースビューを継承します。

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
自動生成されるテキスト本文にも同じブロックが使われます。`head`ブロックのCSSで見出し、段落、リンク、リスト、表のスタイルを変更できます。一部のメールクライアントは`<style>`ブロックを無視するため、コンポーネントの色はインラインで指定され、ここでは変更できません。変更するには[copy the components](#customizing-the-components)の手順に従います。

<a name="customizing-the-components"></a>
<!-- ### Customizing the components -->
### Customizing the components

<!-- To change the components or the frame itself, copy the framework's view from its `resources/views/mail/` directory into `resources/views/vendor/laravel/mail/`, keep the file name, and edit your copy. Laravel uses your copy in place of its own: -->
コンポーネントや外枠を変更するには、フレームワークのビューを`resources/views/mail/`から`resources/views/vendor/laravel/mail/`へ同じファイル名でコピーして編集します。Laravelは元のビューの代わりにコピーを使用します。

| フレームワークのビュー | コピー先 |
| --- | --- |
| `laravel::mail.components` | `resources/views/vendor/laravel/mail/components.html` |
| `laravel::mail.message` | `resources/views/vendor/laravel/mail/message.html` |
| `laravel::mail.layout` | `resources/views/vendor/laravel/mail/layout.html` |

<!-- A copy of `components.html` replaces every component, so keep the ones you don't change. In a component, `{% if mail_text %}` chooses the markup of the text render. -->
`components.html`のコピーはすべてのコンポーネントを置き換えるため、変更しないものも残してください。コンポーネント内では`{% if mail_text %}`でテキストのレンダリングに使うマークアップを選択します。

<a name="previewing-mail"></a>
<!-- ### Previewing mail -->
### Previewing mail

<!-- While designing an email, you can preview it directly in your browser without sending it. Structs deriving `Mailable` implement `IntoResponse` automatically, so a development route can return a mailable directly: -->
メールのデザイン中は、送信せずブラウザーでプレビューできます。`Mailable`を導出する構造体は`IntoResponse`を自動的に実装するので、開発用のルートからmailableを直接返せます。

```rust
use laravel::prelude::*;

pub async fn preview(order: Order) -> laravel::Result<OrderShipped> {
    OrderShipped::new(order)
}
```

<!-- `Message` and `Email` also implement `IntoResponse`. For a mailable that implements `Mailable` manually (without `#[derive(Mailable)]`), pass it to `mail::render` and return the rendered `Email`: -->
`Message`と`Email`も`IntoResponse`を実装します。`Mailable`を`#[derive(Mailable)]`なしで手動実装したmailableは`mail::render`に渡し、レンダリングされた`Email`を返してください。

```rust
use laravel::mail::{self, Email};
use laravel::prelude::*;

pub async fn preview(order: Order) -> laravel::Result<Email> {
    mail::render(OrderShipped::new(order)?)
}
```

<!-- Both render the email's HTML body when present, or fall back to its plain-text body for text-only emails. -->
どちらもHTML本文があればそれをレンダリングし、テキスト専用メールならプレーンテキスト本文を表示します。

<a name="sending-mail"></a>
<!-- ## Sending mail -->
## Sending mail

<!-- To send a mailable, specify its recipients with `mail::to` and call `queue`, `send`, or `send_background`. Most handlers should `queue` email so HTTP responses don't wait on the mail provider and queue workers can retry transient failures: -->
mailableを送信するには、`mail::to`で受信者を指定して`queue`、`send`、`send_background`のいずれかを呼び出します。通常のハンドラーでは`queue`を使うと、HTTPレスポンスはプロバイダーを待たずに返り、一時的な失敗をキューワーカーが再試行できます。

```rust
use laravel::mail;
use laravel::prelude::*;

use crate::mail::OrderShipped;
use crate::models::Order;

pub async fn ship(Params(id): Params<i64>) -> laravel::Result<Redirect> {
    let order = Order::query().with(Order::user).find_or_fail(id).await?;

    // Ship the order...

    mail::to(&order.user).queue(OrderShipped::new(order)?).await?;

    Ok(Redirect::back())
}
```

<!-- Sending takes ownership of the mailable. To keep using a value after you send it, give the mailable a clone, as in `OrderShipped::new(order.clone())?`. -->
送信するとmailableの所有権が移ります。送信後も値を使う場合は、`OrderShipped::new(order.clone())?`のようにクローンをmailableに渡します。

<!-- All three delivery methods render and validate the email immediately before returning, so template errors or invalid addresses surface at the call site before anything reaches your mail provider: -->
3つの送信方法はいずれも、戻る前にその場でメールをレンダリングして検証します。テンプレートのエラーや不正なアドレスは、プロバイダーへの送信前に呼び出し元で明らかになります。

<!--
- **`queue`** pushes the rendered email onto your [queue](#queueing-mail), returning immediately while queue workers deliver it with automatic retries that survive crashes and deploys.
- **`send`** delivers the email synchronously and waits for the provider's response, which is useful inside a console command or a background job that already handles retries:
-->
- **`queue`**はレンダリングしたメールを[queue](#queueing-mail)に投入してすぐに戻ります。キューワーカーが配信し、クラッシュやデプロイをまたいでも自動で再試行します。
- **`send`**は同期的に配信し、プロバイダーの応答を待ちます。コンソールコマンドや、すでに再試行を処理するバックグラウンドジョブに適しています。

```rust
mail::to(&order.user).send(OrderShipped::new(order)?).await?;
```

<!-- - **`send_background`** spawns an in-process task to deliver the email without waiting on the provider or requiring a queue worker, though it will not retry or survive a restart. -->
- **`send_background`**はプロセス内にタスクを作成して配信します。プロバイダーを待つ必要もキューワーカーもありませんが、失敗時の再試行はなく、再起動するとタスクは失われます。

<!-- If a mailable already defines its recipient using `#[mail(to)]`, you can skip `mail::to` altogether and pass the mailable straight to `mail::queue`, `mail::send`, or `mail::send_background`: -->
mailableが`#[mail(to)]`で受信者を指定していれば、`mail::to`を省略し、`mail::queue`、`mail::send`、または`mail::send_background`に直接渡せます。

```rust
mail::queue(InvoicePaid { user, total, pdf }).await?;
```

<a name="recipients"></a>
<!-- ### Recipients -->
### Recipients

<!-- `to`, `cc`, and `bcc` accept a `&str`, a `String`, an `(email, name)` pair, an `Address`, or an array, `Vec`, or slice of them. To send to your users directly, implement `From<&User> for Address` once, such as in `src/models/user.rs`: -->
`to`、`cc`、`bcc`は`&str`、`String`、`(email, name)`の組、`Address`、またはそれらの配列・`Vec`・スライスを受け付けます。ユーザーを直接宛先にするには、`From<&User> for Address`を一度実装してください。たとえば`src/models/user.rs`に記述します。

```rust
use laravel::mail::Address;

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}
```

<!-- Once implemented, you can pass `&User` (as well as loaded relationships like `&order.user` or `&team.members`, plain email strings, `(email, name)` pairs, or collections of them) to `to`, `cc`, and `bcc`: -->
これで`&User`、`&order.user`や`&team.members`などの読み込み済みリレーション、メールアドレス文字列、`(email, name)`の組、またはそれらのコレクションを`to`、`cc`、`bcc`に渡せます。

```rust
mail::to(&user);
mail::to(&order.user);
mail::to(("taylor@laravel.com", "Taylor Otwell"));
mail::to(["taylor@laravel.com", "james@laravel.com"]);
mail::to(&user).cc("sales@example.com").bcc("audit@example.com");
```

<!-- The same conversion covers [`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user), so handlers can send directly to the signed-in user. For example, suppose your application defines a `Welcome` mailable: -->
同じ変換が[`Authenticated<User>`](authentication.md#retrieving-the-logged-in-user)にも適用されるため、ハンドラーからログイン中のユーザーへ直接送信できます。たとえばアプリケーションが`Welcome`というmailableを定義しているとします。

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
`queue`は[queue worker](queues.md#running-the-worker)からメールを送信し、プロバイダーが失敗した場合に再試行します。awaitする前に遅延を設定したり、ジョブの投入先を選んだりできます。先ほどの`ship`ハンドラーでの例です。

```rust
use laravel::time::ToSpan;

mail::to(&order.user)
    .queue(OrderShipped::new(order)?)
    .delay(10.minutes())
    .on_connection("redis")
    .on_queue("mail")
    .await?;
```

<!-- Laravel renders the email when you queue it, and encrypts it with your application key, so password reset links and other secrets are safe in the queue. Like every job, the email waits for the current [database transaction](queues.md#database-transactions) to commit, and a rollback discards it. -->
Laravelはキュー投入時にメールをレンダリングし、アプリケーションキーで暗号化するため、パスワード再設定リンクなどの秘密情報がキュー内でも保護されます。他のジョブと同様、現在の[database transaction](queues.md#database-transactions)がコミットされるまで待ち、ロールバックされれば破棄されます。

<!-- The email's content is fixed when you queue it, so a delayed email shows the order as it was then. When an email must show data as of sending, dispatch a [job](queues.md) of your own that loads the data and calls `send`: -->
メールの内容はキュー投入時に確定するので、遅延配信でもその時点の注文状態が表示されます。配信時点のデータが必要なら、独自の[job](queues.md)をディスパッチしてデータを読み込み、`send`を呼び出します。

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
        let order = Order::query()
            .with(Order::user)
            .find_or_fail(self.order_id)
            .await?;

        mail::to(&order.user).send(OrderShipped::new(order)?).await?;

        Ok(())
    }
}
```

<a name="sending-in-the-background"></a>
<!-- ### Sending in the background -->
### Sending in the background

<!-- If you want to send an email without waiting for your mail provider and without running a queue worker, call `send_background`. Unlike `send` and `queue`, `send_background` is synchronous (no `.await` needed) because it renders the email immediately and hands off delivery to an in-process background task: -->
プロバイダーを待たず、キューワーカーも使わずに送るには`send_background`を呼び出します。`send`や`queue`と異なり、`send_background`は同期メソッドです（`.await`は不要です）。その場でメールをレンダリングし、配信をプロセス内のバックグラウンドタスクに渡します。

```rust
mail::to(&order.user).send_background(OrderShipped::new(order)?)?;
```

<!-- If called inside a database transaction, the background send waits until the transaction commits before delivering the email, and any delivery errors are reported automatically. Because background tasks are not persisted, they are not retried on failure and will not survive a process restart or deploy, so use [`queue`](#queueing-mail) for email that must be delivered reliably. -->
データベーストランザクション内で呼び出すと、コミット後にバックグラウンド配信が始まり、配信エラーは自動で報告されます。タスクは永続化されず、失敗時の再試行もなく、プロセスの再起動やデプロイで失われます。確実な配信が必要なメールには[`queue`](#queueing-mail)を使用してください。

<a name="attachments"></a>
<!-- ## Attachments -->
## Attachments

<!-- To attach files to a derived mailable, add an `Attachment` field annotated with `#[mail(attach)]` (or chain `.attach(..)` when [building a `Message` manually](#building-the-message-yourself)): -->
導出したmailableにファイルを添付するには、`Attachment`フィールドに`#[mail(attach)]`属性を付けます。[building a `Message` manually](#building-the-message-yourself)の手順で手動構築する場合は`.attach(..)`をチェーンできます。

```rust
use laravel::mail::{self, Attachment, Mailable};

#[derive(Mailable)]
#[mail(subject = "Invoice #{number}")]
pub struct InvoicePaid {
    pub number: i64,
    #[mail(attach)]
    pub invoice: Attachment,
    #[mail(attach)]
    pub terms: Attachment,
}

mail::to(&user)
    .queue(InvoicePaid {
        number,
        invoice: Attachment::from_bytes(pdf, format!("Invoice-{number}.pdf")),
        terms: Attachment::from_path("resources/terms.pdf"),
    })
    .await?;
```

<!-- An email's attachments may total up to 25 MiB. You can chain `.name(..)` and `.content_type(..)` on any `Attachment` to override the filename and MIME type shown to the recipient (by default, the name comes from the path or URL and the MIME type is inferred from the extension). -->
1通に添付できる合計サイズは25 MiBです。`.name(..)`と`.content_type(..)`を任意の`Attachment`にチェーンすると、受信者に表示するファイル名とMIMEタイプを変更できます。デフォルトの名前はパスまたはURLから取得し、MIMEタイプは拡張子から推定します。

<!-- #### Attaching files from disk or URLs -->
#### Attaching files from disk or URLs

<!-- Use `Attachment::from_path` to attach a file shipped with your application (relative to the application base path), or `Attachment::from_url` to attach a remote file over HTTPS. Both read the file when the email is sent: -->
`Attachment::from_path`はアプリケーションに同梱されたファイルをベースパスからの相対パスで添付し、`Attachment::from_url`はHTTPSでリモートファイルを添付します。どちらも配信時にファイルを読み込みます。

```rust
let terms = Attachment::from_path("resources/terms.pdf");

let guide = Attachment::from_url("https://acme.test/guides/onboarding.pdf")
    .name("Onboarding.pdf")
    .content_type("application/pdf");
```

<!-- #### Attaching in-memory bytes and uploads -->
#### Attaching in-memory bytes and uploads

<!-- Use `Attachment::from_bytes` when you already have the file's contents in memory (such as a generated `Vec<u8>` or `String`), or `Attachment::from_upload` to attach an [uploaded file](requests.md#files), such as the `receipt` field of a validated form: -->
ファイルの内容がすでにメモリにある場合は`Attachment::from_bytes`を使います。生成済みの`Vec<u8>`や`String`などが該当します。`Attachment::from_upload`では、検証済みフォームの`receipt`フィールドなどの[uploaded file](requests.md#files)を添付できます。

```rust
let invoice = Attachment::from_bytes(pdf, format!("Invoice-{number}.pdf"));

let receipt = Attachment::from_upload(&form.receipt).await?;
```

<!-- #### Attaching files from storage -->
#### Attaching files from storage

<!-- Use `Attachment::from_storage` (for your default [storage disk](filesystem.md)) or `Attachment::from_storage_disk` to attach a file stored on disk or S3. -->
ディスクやS3のファイルを添付するには、デフォルトの[storage disk](filesystem.md)なら`Attachment::from_storage`を、それ以外のディスクなら`Attachment::from_storage_disk`を使います。

<!-- Whereas `from_bytes` and `from_upload` serialize the full file bytes into a queued email's job payload, storage attachments store only the file path and read the file when the worker sends the email. For queued emails with large files, store the upload on a shared disk first and attach it with `from_storage_disk`: -->
`from_bytes`と`from_upload`はキューのジョブペイロードにファイル全体のバイト列をシリアライズします。ストレージからの添付はパスだけを保存し、ワーカーが送信時に読み取ります。大きなファイルをキュー経由で送る場合は、先に共有ディスクへ保存し、`from_storage_disk`で添付します。

```rust
use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::mail::{self, Attachment, Mailable};
use laravel::prelude::*;

#[derive(Mailable)]
pub struct ContractReceived {
    #[mail(attach)]
    pub contract: Attachment,
}

#[laravel::input]
#[validate(authenticated)]
pub struct StoreContract {
    #[validate(required, mimes("pdf"))]
    contract: UploadedFile,
}

pub async fn store(
    user: Authenticated<User>,
    Valid(form): Valid<StoreContract>,
) -> laravel::Result<Redirect> {
    let path = form.contract.store("mail-attachments").disk("s3").await?;

    mail::to(&user)
        .queue(ContractReceived {
            contract: Attachment::from_storage_disk("s3", path)
                .name("Contract.pdf"),
        })
        .await?;

    Ok(Redirect::back())
}
```

<!-- Because `store` generates a random filename, chain `.name(..)` so the recipient sees a friendly filename. Make sure the file remains on disk until the email and any retries complete; clean up old attachments with a storage lifecycle rule or a [scheduled task](scheduling.md). -->
`store`はランダムなファイル名を生成するので、`.name(..)`をチェーンして受信者にわかりやすい名前を付けます。配信と再試行が完了するまでファイルをディスクに残し、ストレージのライフサイクルルールまたは[scheduled task](scheduling.md)で古い添付ファイルを整理します。

<a name="inline-images"></a>
<!-- ### Inline images -->
### Inline images

<!-- To show an image inside the email, rather than as an attachment, `embed` it under a content ID. The HTML body, or a mail view, shows it with a `cid:` URL: -->
画像を添付一覧ではなく本文中に表示するには、コンテンツIDを付けて`embed`します。HTML本文やメールビューから`cid:` URLで参照します。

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
Laravelはメールごとの[traces](tracing.md)を`mail.render`スパンと`mail.send`スパンに記録します。スパンにはmailableの型、メーラー、IDが含まれ、アドレス、件名、本文は含まれません。キュー上のメールジョブは投入元のトレースを引き継ぎます。配信が成功するたびに`debug`レベルのログが`laravel::mail`ターゲットに記録されます。詳細は[Framework log lines](logging.md#framework-log-lines)を参照してください。

<a name="writing-a-transport"></a>
<!-- ## Writing a transport -->
## Writing a transport

<!-- To deliver email through another provider, implement the `laravel::mail::Transport` trait. For example, this Postmark transport uses Laravel's [HTTP client](http-client.md) so you can test it cleanly with the HTTP fake: -->
別のプロバイダーで配信するには`laravel::mail::Transport`トレイトを実装します。次のPostmarkトランスポートはLaravelの[HTTP client](http-client.md)を使用するため、HTTPフェイクでテストできます。

```rust
use laravel::http::client;
use laravel::mail::{Email, SentMessage, Transport};
use serde::Deserialize;
use serde_json::json;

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

<!-- The transport receives an email that Laravel has already rendered and validated. Return provider errors from `send` so queue workers retry failed deliveries. A `4xx` response from `ensure_successful`, other than `408`, `409`, or `429`, fails the email immediately without retrying because repeating the request would receive the same rejection. -->
トランスポートはLaravelがレンダリングと検証を終えたメールを受け取ります。配信失敗をキューワーカーが再試行できるよう、`send`からプロバイダーのエラーを返します。`ensure_successful`での`4xx`応答のうち`408`、`409`、`429`以外は、繰り返しても同じ理由で拒否されるため、再試行なしですぐに失敗します。

<!-- Register the transport driver and add a mailer for it in `src/app.rs`. The driver factory runs lazily on the mailer's first send (if you are shipping a reusable transport as a crate, register it inside a [service provider](packages.md#service-providers) instead): -->
`src/app.rs`でトランスポートドライバーを登録し、そのドライバー用のメーラーを追加します。ドライバーファクトリはメーラーが初めて送信するときに遅延実行されます。再利用可能なクレートとして配布する場合は[service provider](packages.md#service-providers)内で登録してください。

```rust
// src/app.rs
use laravel::Application;
use laravel::config::mail::MailerConfig;

pub struct PostmarkConfig {
    pub token: String,
}

Application::configure()
    .with_config(|config, env| {
        config.set(PostmarkConfig {
            token: env.get("POSTMARK_TOKEN").unwrap_or_default(),
        });

        config
            .mail
            .add_mailer("postmark", MailerConfig::custom("postmark"));
    })
    .with_services(|app| {
        app.mail().extend("postmark", async |app, _mailer| {
            let token = app.config().section::<PostmarkConfig>().token.clone();

            Ok(PostmarkTransport { token })
        });
    })
```

<!-- Then select the mailer and supply its token in `.env`: -->
次に`.env`でメーラーを選んでトークンを指定します。

```ini
MAIL_MAILER=postmark
POSTMARK_TOKEN=pm_123
```

<!-- A custom transport may also define provider-specific options (like Resend's templates and topics) by implementing `TransportOption`: -->
独自のトランスポートも`TransportOption`を実装すれば、Resendのテンプレートやトピックのようなプロバイダー固有のオプションを定義できます。

```rust
use laravel::mail::TransportOption;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct MessageStream(pub String);

impl TransportOption for MessageStream {
    const NAME: &'static str = "postmark.message_stream";
}
```

<!-- Attach the option when building a `Message` with `with`, then read it inside your transport's `send` method using `email.option`: -->
`Message`を構築するときに`with`でオプションを追加し、トランスポートの`send`内で`email.option`を使って読み取ります。

```rust
// When building the message...
Message::new()
    .subject("Product updates")
    .view(view("mail.updates", data! {}))
    .with(MessageStream("broadcast".into()));

// Inside PostmarkTransport::send...
let stream = email
    .option::<MessageStream>()?
    .map(|option| option.0)
    .unwrap_or_else(|| "outbound".into());
```

<a name="testing"></a>
<!-- ## Testing -->
## Testing

<!-- When you test code that sends email, you want to know which email it sent and to whom, without reaching a provider. `mail::fake()` records email instead of sending it. The fake keeps each mailable with the email it rendered, so your assertions can check the mailable's fields as well as the views. It also reads each file attached with `from_path` or `from_storage`, so a template error or a missing attachment fails the test, even for an email you queue: -->
メール配信コードのテストでは、プロバイダーに接続せずに何を誰に送ったかを調べたい場合があります。`mail::fake()`は送信せずメールを記録します。フェイクはレンダリング済みのメールとmailableを一緒に保持するので、ビューとmailableのフィールドを両方検査できます。`from_path`や`from_storage`で添付したファイルも読み込むため、キューに入れるメールでも、テンプレートエラーや添付ファイルの欠落があるとテストは失敗します。

```rust
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn shipping_an_order_emails_the_customer(app: Application) -> laravel::Result<()> {
    let user = create!(User {
        name: "Taylor",
        email: "taylor@laravel.com",
        password: "password",
    })
    .await?;

    let order = create!(Order { user_id: user.id, total: 2500 }).await?;

    let mail = mail::fake();

    app.post(format!("/orders/{}/ship", order.id)).await.assert_redirect();

    mail.assert_queued_where::<OrderShipped>(|queued| {
        queued.mailable().order.id == order.id
            && queued.has_to("taylor@laravel.com")
    });

    Ok(())
}
```

<!-- `send` and `send_background` count as sent, and `queue` counts as queued: -->
`send`と`send_background`は送信済み、`queue`はキュー投入済みとして数えます。

| メソッド | 検証内容または戻り値 |
| --- | --- |
| `assert_sent::<T>()`、`assert_queued::<T>()` | `T`型のmailableが1回以上送信またはキューに投入された |
| `assert_sent_where::<T>(predicate)`、`assert_queued_where::<T>(predicate)` | 送信またはキューに投入された`T`型のメールが述語を満たす |
| `assert_sent_times::<T>(count)`、`assert_queued_times::<T>(count)` | `T`型のmailableが正確に`count`回送信またはキューに投入された |
| `assert_not_sent::<T>()` | `T`型のmailableが送信もキュー投入もされていない |
| `assert_nothing_sent()` | 送信もキュー投入もされていない |
| `sent::<T>()`、`queued::<T>()` | 送信またはキューに投入された`T`型の各メールとmailableを順番に返す |

<!-- The predicate passed to `assert_sent_where` or `assert_queued_where` receives the recorded email, which provides `subject()`, `html()`, `text()`, `has_to`, `has_cc`, `has_bcc`, and `mailable()` to inspect both the rendered message and the original mailable's fields: -->
`assert_sent_where`または`assert_queued_where`に渡す述語は記録されたメールを受け取ります。`subject()`、`html()`、`text()`、`has_to`、`has_cc`、`has_bcc`、`mailable()`を使い、レンダリング済みメッセージと元のmailableのフィールドを検査できます。

```rust
mail.assert_sent_where::<OrderShipped>(|sent| {
    sent.has_to("taylor@laravel.com")
        && sent.has_cc("sales@example.com")
        && sent.subject() == "Your order has shipped"
        && sent.html().is_some_and(|html| html.contains("Track your order"))
        && sent.mailable().order.id == order.id
});
```

<!-- For a queued email, the predicate can also verify which queue connection, queue name, and delay were configured via `connection()`, `queue()`, and `delay()`: -->
キューに投入したメールの場合、述語では`connection()`、`queue()`、`delay()`を使ってキュー接続、キュー名、遅延設定も検証できます。

```rust
mail.assert_queued_where::<OrderShipped>(|queued| {
    queued.connection() == "redis"
        && queued.queue() == "mail"
        && queued.delay() == 10.minutes()
});
```

<!-- To test a mailable on its own without going through a route, render it with `mail::render` and inspect the returned `Email`: -->
ルートを経由せずmailableを単体でテストするには、`mail::render`でレンダリングし、返された`Email`を調べます。

```rust
let email = mail::render(OrderShipped::new(order)?)?;

assert_eq!(email.subject(), "Your order has shipped");
assert!(email.text().unwrap().contains("Order #42 is on its way."));
```
