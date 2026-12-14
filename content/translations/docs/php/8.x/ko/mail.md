<!-- # Mail -->
# Mail

- [Introduction](#introduction)
    - [Configuration](#configuration)
    - [Driver Prerequisites](#driver-prerequisites)
    - [Failover Configuration](#failover-configuration)
- [Generating Mailables](#generating-mailables)
- [Writing Mailables](#writing-mailables)
    - [Configuring The Sender](#configuring-the-sender)
    - [Configuring The View](#configuring-the-view)
    - [View Data](#view-data)
    - [Attachments](#attachments)
    - [Inline Attachments](#inline-attachments)
    - [Customizing The SwiftMailer Message](#customizing-the-swiftmailer-message)
- [Markdown Mailables](#markdown-mailables)
    - [Generating Markdown Mailables](#generating-markdown-mailables)
    - [Writing Markdown Messages](#writing-markdown-messages)
    - [Customizing The Components](#customizing-the-components)
- [Sending Mail](#sending-mail)
    - [Queueing Mail](#queueing-mail)
- [Rendering Mailables](#rendering-mailables)
    - [Previewing Mailables In The Browser](#previewing-mailables-in-the-browser)
- [Localizing Mailables](#localizing-mailables)
- [Testing Mailables](#testing-mailables)
- [Mail & Local Development](#mail-and-local-development)
- [Events](#events)

<a name="introduction"></a>
<!-- ## Introduction -->
## Introduction

<!-- Sending email doesn't have to be complicated. Laravel provides a clean, simple email API powered by the popular [SwiftMailer](https://swiftmailer.symfony.com/) library. Laravel and SwiftMailer provide drivers for sending email via SMTP, Mailgun, Postmark, Amazon SES, and `sendmail`, allowing you to quickly get started sending mail through a local or cloud based service of your choice. -->
이메일을 보내는 일은 복잡할 필요가 없습니다. Laravel은 인기 있는 [SwiftMailer](https://swiftmailer.symfony.com/) 라이브러리를 기반으로 깔끔하고 단순한 이메일 API를 제공합니다. Laravel과 SwiftMailer는 SMTP, Mailgun, Postmark, Amazon SES, 그리고 `sendmail`을 통한 이메일 전송을 지원하는 다양한 드라이버(전송 방식)를 제공하여, 로컬 또는 클라우드 기반 서비스로 쉽게 메일 전송을 시작할 수 있습니다.

<a name="configuration"></a>
<!-- ### Configuration -->
### Configuration

<!-- Laravel's email services may be configured via your application's `config/mail.php` configuration file. Each mailer configured within this file may have its own unique configuration and even its own unique "transport", allowing your application to use different email services to send certain email messages. For example, your application might use Postmark to send transactional emails while using Amazon SES to send bulk emails. -->
Laravel의 이메일 서비스는 애플리케이션의 `config/mail.php` 설정 파일을 통해 설정할 수 있습니다. 이 파일 안에 설정된 각 mailer는 고유한 설정을 가질 수 있으며, 고유한 "transport"도 가질 수 있습니다. 이를 통해 애플리케이션은 특정 이메일 메시지를 보낼 때 서로 다른 이메일 서비스를 사용할 수 있습니다. 예를 들어, 애플리케이션은 트랜잭션 이메일을 보낼 때 Postmark를 사용하고, 대량 이메일을 보낼 때 Amazon SES를 사용할 수 있습니다.

<!-- Within your `mail` configuration file, you will find a `mailers` configuration array. This array contains a sample configuration entry for each of the major mail drivers / transports supported by Laravel, while the `default` configuration value determines which mailer will be used by default when your application needs to send an email message. -->
`mail` 설정 파일 안에는 `mailers` 설정 배열이 있습니다. 이 배열에는 Laravel이 지원하는 주요 메일 드라이버 / transport 각각에 대한 샘플 설정 항목이 들어 있으며, `default` 설정 값은 애플리케이션이 이메일 메시지를 보내야 할 때 기본으로 사용할 mailer를 결정합니다.

<a name="driver-prerequisites"></a>
<!-- ### Driver / Transport Prerequisites -->
### Driver / Transport Prerequisites

<!-- The API based drivers such as Mailgun and Postmark are often simpler and faster than sending mail via SMTP servers. Whenever possible, we recommend that you use one of these drivers. All of the API based drivers require the Guzzle HTTP library, which may be installed via the Composer package manager: -->
Mailgun이나 Postmark와 같은 API 기반 드라이버는 대개 SMTP 서버를 통한 전송보다 더 간단하고 빠릅니다. 가능하다면 이러한 드라이버 사용을 권장합니다. 모든 API 기반 드라이버는 Guzzle HTTP 라이브러리를 필요로 하며, Composer 패키지 매니저로 설치할 수 있습니다.

```
composer require guzzlehttp/guzzle
```

<a name="mailgun-driver"></a>
<!-- #### Mailgun Driver -->
#### Mailgun Driver

<!-- To use the Mailgun driver, first install the Guzzle HTTP library. Then, set the `default` option in your `config/mail.php` configuration file to `mailgun`. Next, verify that your `config/services.php` configuration file contains the following options: -->
Mailgun 드라이버를 사용하려면 먼저 Guzzle HTTP 라이브러리를 설치하십시오. 그리고 `config/mail.php` 설정 파일의 `default` 옵션을 `mailgun`으로 지정해야 합니다. 다음으로, `config/services.php` 설정 파일에 아래와 같은 옵션이 포함되어 있는지 확인합니다.

```
'mailgun' => [
    'domain' => env('MAILGUN_DOMAIN'),
    'secret' => env('MAILGUN_SECRET'),
],
```

<!-- If you are not using the United States [Mailgun region](https://documentation.mailgun.com/en/latest/api-intro.html#mailgun-regions), you may define your region's endpoint in the `services` configuration file: -->
미국이 아닌 [Mailgun region](https://documentation.mailgun.com/en/latest/api-intro.html#mailgun-regions)을 사용하는 경우, 해당 리전의 엔드포인트를 `services` 설정 파일에 추가로 지정할 수 있습니다:

```
'mailgun' => [
    'domain' => env('MAILGUN_DOMAIN'),
    'secret' => env('MAILGUN_SECRET'),
    'endpoint' => env('MAILGUN_ENDPOINT', 'api.eu.mailgun.net'),
],
```

<a name="postmark-driver"></a>
<!-- #### Postmark Driver -->
#### Postmark Driver

<!-- To use the Postmark driver, install Postmark's SwiftMailer transport via Composer: -->
Postmark 드라이버를 사용하려면, Composer를 통해 Postmark의 SwiftMailer 트랜스포트를 설치해야 합니다.

```
composer require wildbit/swiftmailer-postmark
```

<!-- Next, install the Guzzle HTTP library and set the `default` option in your `config/mail.php` configuration file to `postmark`. Finally, verify that your `config/services.php` configuration file contains the following options: -->
그 다음, Guzzle HTTP 라이브러리를 설치하고, `config/mail.php` 설정 파일의 `default` 옵션을 `postmark`로 설정합니다. 마지막으로, `config/services.php` 설정 파일에 다음 옵션이 포함되어 있어야 합니다.

```
'postmark' => [
    'token' => env('POSTMARK_TOKEN'),
],
```

<!-- If you would like to specify the Postmark message stream that should be used by a given mailer, you may add the `message_stream_id` configuration option to the mailer's configuration array. This configuration array can be found in your application's `config/mail.php` configuration file: -->
특정 mailer에서 사용할 Postmark 메시지 스트림을 지정하고 싶다면, 해당 mailer의 설정 배열에 `message_stream_id` 옵션을 추가할 수 있습니다. 이 설정은 애플리케이션의 `config/mail.php` 파일 안에서 지정할 수 있습니다.

```
'postmark' => [
    'transport' => 'postmark',
    'message_stream_id' => env('POSTMARK_MESSAGE_STREAM_ID'),
],
```

<!-- This way you are also able to set up multiple Postmark mailers with different message streams. -->
이렇게 하면 서로 다른 메시지 스트림을 사용하는 여러 Postmark 메일러를 설정할 수 있습니다.

<a name="ses-driver"></a>
<!-- #### SES Driver -->
#### SES Driver

<!-- To use the Amazon SES driver you must first install the Amazon AWS SDK for PHP. You may install this library via the Composer package manager: -->
Amazon SES 드라이버를 사용하려면 먼저 PHP용 Amazon AWS SDK를 설치해야 합니다. Composer 패키지 관리자를 통해 이 라이브러리를 설치할 수 있습니다.

```bash
composer require aws/aws-sdk-php
```

<!-- Next, set the `default` option in your `config/mail.php` configuration file to `ses` and verify that your `config/services.php` configuration file contains the following options: -->
다음으로, `config/mail.php` 설정 파일에서 `default` 옵션을 `ses`로 설정하고, `config/services.php` 설정 파일에 다음 옵션이 포함되어 있는지 확인합니다.

```
'ses' => [
    'key' => env('AWS_ACCESS_KEY_ID'),
    'secret' => env('AWS_SECRET_ACCESS_KEY'),
    'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
],
```

<!-- To utilize AWS [temporary credentials](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp_use-resources.html) via a session token, you may add a `token` key to your application's SES configuration: -->
세션 토큰을 통해 AWS [temporary credentials](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_temp_use-resources.html)을 사용하려면, 애플리케이션의 SES 설정에 `token` 키를 추가할 수 있습니다.

```
'ses' => [
    'key' => env('AWS_ACCESS_KEY_ID'),
    'secret' => env('AWS_SECRET_ACCESS_KEY'),
    'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    'token' => env('AWS_SESSION_TOKEN'),
],
```

<!-- If you would like to define [additional options](https://docs.aws.amazon.com/aws-sdk-php/v3/api/api-email-2010-12-01.html#sendrawemail) that Laravel should pass to the AWS SDK's `SendRawEmail` method when sending an email, you may define an `options` array within your `ses` configuration: -->
또한, 이메일 발송 시 Laravel이 AWS SDK의 `SendRawEmail` 메서드에 전달해야 할 [additional options](https://docs.aws.amazon.com/aws-sdk-php/v3/api/api-email-2010-12-01.html#sendrawemail)을 지정하고 싶다면, `ses` 설정에 `options` 배열을 정의할 수 있습니다.

```
'ses' => [
    'key' => env('AWS_ACCESS_KEY_ID'),
    'secret' => env('AWS_SECRET_ACCESS_KEY'),
    'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    'options' => [
        'ConfigurationSetName' => 'MyConfigurationSet',
        'Tags' => [
            ['Name' => 'foo', 'Value' => 'bar'],
        ],
    ],
],
```

<a name="failover-configuration"></a>
<!-- ### Failover Configuration -->
### Failover Configuration

<!-- Sometimes, an external service you have configured to send your application's mail may be down. In these cases, it can be useful to define one or more backup mail delivery configurations that will be used in case your primary delivery driver is down. -->
때로는 애플리케이션의 메일 발송에 사용하도록 설정한 외부 서비스가 중단될 수 있습니다. 이런 경우, 기본 발송 드라이버를 사용할 수 없을 때 대신 사용할 하나 이상의 백업 메일 발송 설정을 정의해 두면 유용합니다.

<!-- To accomplish this, you should define a mailer within your application's `mail` configuration file that uses the `failover` transport. The configuration array for your application's `failover` mailer should contain an array of `mailers` that reference the order in which mail drivers should be chosen for delivery: -->
이 기능을 사용하려면, `mail` 설정 파일에 `failover` 트랜스포트를 사용하는 메일러를 지정해야 합니다. `failover` 메일러의 설정 배열에는 실제로 사용할 메일러들의 우선순위를 정의하는 `mailers` 배열이 포함되어야 합니다.

```
'mailers' => [
    'failover' => [
        'transport' => 'failover',
        'mailers' => [
            'postmark',
            'mailgun',
            'sendmail',
        ],
    ],

    // ...
],
```

<!-- Once your failover mailer has been defined, you should set this mailer as the default mailer used by your application by specifying its name as the value of the `default` configuration key within your application's `mail` configuration file: -->
장애 조치(페일오버) 메일러를 정의한 후, 애플리케이션에서 기본적으로 사용할 메일러로 해당 메일러를 지정해야 합니다. 즉, `mail` 설정 파일에서 `default` 키의 값을 방금 정의한 메일러 이름으로 설정합니다.

```
'default' => env('MAIL_MAILER', 'failover'),
```

<a name="generating-mailables"></a>
<!-- ## Generating Mailables -->
## Generating Mailables

<!-- When building Laravel applications, each type of email sent by your application is represented as a "mailable" class. These classes are stored in the `app/Mail` directory. Don't worry if you don't see this directory in your application, since it will be generated for you when you create your first mailable class using the `make:mail` Artisan command: -->
Laravel 애플리케이션을 만들 때, 애플리케이션이 보내는 각 이메일 유형은 "mailable" 클래스로 표현됩니다. 이 클래스들은 `app/Mail` 디렉터리에 저장됩니다. 애플리케이션에서 이 디렉터리가 보이지 않아도 걱정하지 않아도 됩니다. `make:mail` Artisan 명령어를 사용해 첫 번째 mailable 클래스를 만들 때 자동으로 생성됩니다.

```
php artisan make:mail OrderShipped
```

<a name="writing-mailables"></a>
<!-- ## Writing Mailables -->
## Writing Mailables

<!-- Once you have generated a mailable class, open it up so we can explore its contents. First, note that all of a mailable class' configuration is done in the `build` method. Within this method, you may call various methods such as `from`, `subject`, `view`, and `attach` to configure the email's presentation and delivery. -->
메일러블 클래스를 생성했으면, 해당 파일을 열고 내용을 살펴봅시다. 모든 메일러블 클래스의 설정은 `build` 메서드에서 이루어집니다. 이 메서드에서는 `from`, `subject`, `view`, `attach`와 같은 여러 메서드를 사용하여 이메일의 형태와 전송 방식을 자유롭게 설정할 수 있습니다.

> [!TIP]
> 메일러블의 `build` 메서드에서 의존성을 타입힌트로 지정할 수 있습니다. Laravel [service container](/docs/8.x/container)가 해당 의존성을 자동으로 주입해줍니다.

<a name="configuring-the-sender"></a>
<!-- ### Configuring The Sender -->
### Configuring The Sender

<a name="using-the-from-method"></a>
<!-- #### Using The `from` Method -->
#### Using The `from` Method

<!-- First, let's explore configuring the sender of the email. Or, in other words, who the email is going to be "from". There are two ways to configure the sender. First, you may use the `from` method within your mailable class' `build` method: -->
먼저, 이메일의 발신자를 설정하는 방법을 알아봅시다. 즉, 이메일이 "누구로부터 왔는가"를 지정하는 것입니다. 발신자는 두 가지 방식으로 지정할 수 있습니다. 우선, 메일러블 클래스의 `build` 메서드에서 `from` 메서드를 사용해 직접 지정할 수 있습니다.

```
/**
 * Build the message.
 *
 * @return $this
 */
public function build()
{
    return $this->from('example@example.com', 'Example')
                ->view('emails.orders.shipped');
}
```

<a name="using-a-global-from-address"></a>
<!-- #### Using A Global `from` Address -->
#### Using A Global `from` Address

<!-- However, if your application uses the same "from" address for all of its emails, it can become cumbersome to call the `from` method in each mailable class you generate. Instead, you may specify a global "from" address in your `config/mail.php` configuration file. This address will be used if no other "from" address is specified within the mailable class: -->
애플리케이션에서 모든 이메일에 동일한 "from" 주소를 사용할 경우, 매번 메일러블 클래스마다 `from` 메서드를 호출하는 것이 번거로울 수 있습니다. 이럴 때에는 `config/mail.php` 설정 파일에 전역 "from" 주소를 지정해둘 수 있습니다. 메일러블 클래스에서 별도로 "from" 주소를 지정하지 않은 경우에 이 주소가 사용됩니다.

```
'from' => ['address' => 'example@example.com', 'name' => 'App Name'],
```

<!-- In addition, you may define a global "reply_to" address within your `config/mail.php` configuration file: -->
또한 `config/mail.php` 설정 파일 안에서 전역 "reply_to" 주소를 정의할 수도 있습니다.

```
'reply_to' => ['address' => 'example@example.com', 'name' => 'App Name'],
```

<a name="configuring-the-view"></a>
<!-- ### Configuring The View -->
### Configuring The View

<!-- Within a mailable class' `build` method, you may use the `view` method to specify which template should be used when rendering the email's contents. Since each email typically uses a [Blade template](/docs/8.x/blade) to render its contents, you have the full power and convenience of the Blade templating engine when building your email's HTML: -->
메일러블 클래스의 `build` 메서드에서 `view` 메서드를 사용해 이메일 본문의 템플릿을 지정할 수 있습니다. 이메일 본문은 보통 [Blade template](/docs/8.x/blade)을 사용하므로, Blade 템플릿 엔진의 강력한 기능을 모두 활용할 수 있습니다.

```
/**
 * Build the message.
 *
 * @return $this
 */
public function build()
{
    return $this->view('emails.orders.shipped');
}
```

> [!TIP]
> 이메일용 템플릿을 보관하려면 `resources/views/emails` 디렉터리를 별도로 만드시는 것도 좋습니다. 물론, 필요하다면 `resources/views` 디렉터리의 원하는 위치에 저장할 수 있습니다.

<a name="plain-text-emails"></a>
<!-- #### Plain Text Emails -->
#### Plain Text Emails

<!-- If you would like to define a plain-text version of your email, you may use the `text` method. Like the `view` method, the `text` method accepts a template name which will be used to render the contents of the email. You are free to define both an HTML and plain-text version of your message: -->
이메일의 일반 텍스트 버전을 따로 정의하고 싶다면, `text` 메서드를 사용할 수 있습니다. `view` 메서드처럼 `text` 메서드도 이메일 내용을 렌더링하는 데 사용할 템플릿 이름을 받습니다. HTML과 일반 텍스트 버전을 모두 설정할 수도 있습니다.

```
/**
 * Build the message.
 *
 * @return $this
 */
public function build()
{
    return $this->view('emails.orders.shipped')
                ->text('emails.orders.shipped_plain');
}
```

<a name="view-data"></a>
<!-- ### View Data -->
### View Data

<a name="via-public-properties"></a>
<!-- #### Via Public Properties -->
#### Via Public Properties

<!-- Typically, you will want to pass some data to your view that you can utilize when rendering the email's HTML. There are two ways you may make data available to your view. First, any public property defined on your mailable class will automatically be made available to the view. So, for example, you may pass data into your mailable class' constructor and set that data to public properties defined on the class: -->
보통 이메일의 HTML을 렌더링할 때 사용할 데이터를 뷰에 넘겨주고 싶을 것입니다. 뷰에 데이터를 전달하는 방법은 두 가지가 있습니다. 첫 번째는, 메일러블 클래스 내에 정의한 public 속성이 자동으로 뷰에서 사용할 수 있도록 제공되는 방식입니다. 예를 들어, 메일러블 클래스 생성자에서 데이터를 받아 public 속성에 할당하면 됩니다.

```
<?php

namespace App\Mail;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class OrderShipped extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * The order instance.
     *
     * @var \App\Models\Order
     */
    public $order;

    /**
     * Create a new message instance.
     *
     * @param  \App\Models\Order  $order
     * @return void
     */
    public function __construct(Order $order)
    {
        $this->order = $order;
    }

    /**
     * Build the message.
     *
     * @return $this
     */
    public function build()
    {
        return $this->view('emails.orders.shipped');
    }
}
```

<!-- Once the data has been set to a public property, it will automatically be available in your view, so you may access it like you would access any other data in your Blade templates: -->
데이터가 public 속성에 설정되면 자동으로 뷰에서 사용할 수 있으므로, Blade 템플릿에서 다른 데이터를 접근하듯이 접근할 수 있습니다.

```
<div>
    Price: {{ $order->price }}
</div>
```

<a name="via-the-with-method"></a>
<!-- #### Via The `with` Method: -->
#### Via The `with` Method:

<!-- If you would like to customize the format of your email's data before it is sent to the template, you may manually pass your data to the view via the `with` method. Typically, you will still pass data via the mailable class' constructor; however, you should set this data to `protected` or `private` properties so the data is not automatically made available to the template. Then, when calling the `with` method, pass an array of data that you wish to make available to the template: -->
이메일 데이터의 포맷을 템플릿에 보내기 전에 직접 지정하고 싶다면, `with` 메서드를 사용해 데이터를 전달할 수 있습니다. 이 경우 데이터는 메일러블 클래스의 생성자를 통해 받은 뒤, `protected`나 `private` 속성으로 저장하면 해당 데이터가 기본적으로 템플릿에 노출되지 않습니다. 그 다음, `with` 메서드에 템플릿에 전달할 데이터 배열을 지정합니다.

```
<?php

namespace App\Mail;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class OrderShipped extends Mailable
{
    use Queueable, SerializesModels;

    /**
     * The order instance.
     *
     * @var \App\Models\Order
     */
    protected $order;

    /**
     * Create a new message instance.
     *
     * @param  \App\Models\Order  $order
     * @return void
     */
    public function __construct(Order $order)
    {
        $this->order = $order;
    }

    /**
     * Build the message.
     *
     * @return $this
     */
    public function build()
    {
        return $this->view('emails.orders.shipped')
                    ->with([
                        'orderName' => $this->order->name,
                        'orderPrice' => $this->order->price,
                    ]);
    }
}
```

<!-- Once the data has been passed to the `with` method, it will automatically be available in your view, so you may access it like you would access any other data in your Blade templates: -->
`with` 메서드로 데이터를 전달하면 해당 데이터 역시 뷰에서 쉽게 사용할 수 있습니다.

```
<div>
    Price: {{ $orderPrice }}
</div>
```

<a name="attachments"></a>
<!-- ### Attachments -->
### Attachments

<!-- To add attachments to an email, use the `attach` method within the mailable class' `build` method. The `attach` method accepts the full path to the file as its first argument: -->
이메일에 첨부 파일을 추가하려면, 메일러블 클래스의 `build` 메서드에서 `attach` 메서드를 사용합니다. `attach` 메서드는 첫 번째 인자로 첨부할 파일의 전체 경로를 받습니다.

```
/**
 * Build the message.
 *
 * @return $this
 */
public function build()
{
    return $this->view('emails.orders.shipped')
                ->attach('/path/to/file');
}
```

<!-- When attaching files to a message, you may also specify the display name and / or MIME type by passing an `array` as the second argument to the `attach` method: -->
파일을 첨부할 때, `attach` 메서드의 두 번째 인자로 `array`를 전달하여 파일의 표시 이름이나 MIME 타입을 지정할 수도 있습니다.

```
/**
 * Build the message.
 *
 * @return $this
 */
public function build()
{
    return $this->view('emails.orders.shipped')
                ->attach('/path/to/file', [
                    'as' => 'name.pdf',
                    'mime' => 'application/pdf',
                ]);
}
```

<a name="attaching-files-from-disk"></a>
<!-- #### Attaching Files From Disk -->
#### Attaching Files From Disk

<!-- If you have stored a file on one of your [filesystem disks](/docs/8.x/filesystem), you may attach it to the email using the `attachFromStorage` method: -->
파일이 [filesystem disks](/docs/8.x/filesystem) 중 하나에 저장되어 있다면, `attachFromStorage` 메서드를 사용해 첨부할 수 있습니다.

```
/**
 * Build the message.
 *
 * @return $this
 */
public function build()
{
   return $this->view('emails.orders.shipped')
               ->attachFromStorage('/path/to/file');
}
```

<!-- If necessary, you may specify the file's attachment name and additional options using the second and third arguments to the `attachFromStorage` method: -->
필요하다면, `attachFromStorage` 메서드의 두 번째, 세 번째 인자로 파일의 첨부 이름이나 추가 옵션을 지정할 수 있습니다.

```
/**
 * Build the message.
 *
 * @return $this
 */
public function build()
{
   return $this->view('emails.orders.shipped')
               ->attachFromStorage('/path/to/file', 'name.pdf', [
                   'mime' => 'application/pdf'
               ]);
}
```

<!-- The `attachFromStorageDisk` method may be used if you need to specify a storage disk other than your default disk: -->
기본 디스크가 아닌 다른 스토리지 디스크를 지정해야 한다면, `attachFromStorageDisk` 메서드를 사용할 수 있습니다.

```
/**
 * Build the message.
 *
 * @return $this
 */
public function build()
{
   return $this->view('emails.orders.shipped')
               ->attachFromStorageDisk('s3', '/path/to/file');
}
```

<a name="raw-data-attachments"></a>
<!-- #### Raw Data Attachments -->
#### Raw Data Attachments

<!-- The `attachData` method may be used to attach a raw string of bytes as an attachment. For example, you might use this method if you have generated a PDF in memory and want to attach it to the email without writing it to disk. The `attachData` method accepts the raw data bytes as its first argument, the name of the file as its second argument, and an array of options as its third argument: -->
`attachData` 메서드는 바이트 문자열 데이터를 첨부 파일로 추가할 때 사용합니다. 예를 들어, PDF 파일을 메모리상에서 생성하고 디스크에 저장하지 않은 채 첨부하고 싶은 경우에 적합합니다. `attachData` 메서드는 첫 번째 인자로 원시 데이터, 두 번째 인자로 파일 이름, 세 번째 인자로 옵션 배열을 받습니다.

```
/**
 * Build the message.
 *
 * @return $this
 */
public function build()
{
    return $this->view('emails.orders.shipped')
                ->attachData($this->pdf, 'name.pdf', [
                    'mime' => 'application/pdf',
                ]);
}
```

<a name="inline-attachments"></a>
<!-- ### Inline Attachments -->
### Inline Attachments

<!-- Embedding inline images into your emails is typically cumbersome; however, Laravel provides a convenient way to attach images to your emails. To embed an inline image, use the `embed` method on the `$message` variable within your email template. Laravel automatically makes the `$message` variable available to all of your email templates, so you don't need to worry about passing it in manually: -->
이메일에 인라인 이미지를 삽입하는 작업은 보통 번거롭습니다. 하지만 Laravel은 이메일에 이미지를 첨부하는 편리한 방법을 제공합니다. 인라인 이미지를 삽입하려면 이메일 템플릿 안에서 `$message` 변수의 `embed` 메서드를 사용합니다. Laravel은 모든 이메일 템플릿에서 `$message` 변수를 자동으로 사용할 수 있게 해 주므로, 직접 전달하는 일을 신경 쓸 필요가 없습니다.

```
<body>
    Here is an image:

    <img src="{{ $message->embed($pathToImage) }}">
</body>
```

> [!NOTE]
> `$message` 변수는 플레인 텍스트 메일 템플릿에서는 사용할 수 없습니다. 플레인 텍스트에는 인라인 첨부 기능이 적용되지 않기 때문입니다.

<a name="embedding-raw-data-attachments"></a>
<!-- #### Embedding Raw Data Attachments -->
#### Embedding Raw Data Attachments

<!-- If you already have a raw image data string you wish to embed into an email template, you may call the `embedData` method on the `$message` variable. When calling the `embedData` method, you will need to provide a filename that should be assigned to the embedded image: -->
이메일 템플릿에 삽입하고 싶은 원시 이미지 데이터 문자열이 이미 있다면, `$message` 변수의 `embedData` 메서드를 호출할 수 있습니다. `embedData` 메서드를 호출할 때는 삽입된 이미지에 지정할 파일명을 제공해야 합니다.

```
<body>
    Here is an image from raw data:

    <img src="{{ $message->embedData($data, 'example-image.jpg') }}">
</body>
```

<a name="customizing-the-swiftmailer-message"></a>
<!-- ### Customizing The SwiftMailer Message -->
### Customizing The SwiftMailer Message

<!-- The `withSwiftMessage` method of the `Mailable` base class allows you to register a closure which will be invoked with the SwiftMailer message instance before sending the message. This gives you an opportunity to deeply customize the message before it is delivered: -->
`Mailable` 베이스 클래스의 `withSwiftMessage` 메서드를 사용하면, 메일 발송 직전에 SwiftMailer 메시지 인스턴스를 가지고 원하는 커스터마이징을 수행할 수 있습니다. 이 메서드에 클로저를 전달하면, 해당 클로저에서 메시지를 직접 다룰 수 있습니다.

```
/**
 * Build the message.
 *
 * @return $this
 */
public function build()
{
    $this->view('emails.orders.shipped');

    $this->withSwiftMessage(function ($message) {
        $message->getHeaders()->addTextHeader(
            'Custom-Header', 'Header Value'
        );
    });

    return $this;
}
```

<a name="markdown-mailables"></a>
<!-- ## Markdown Mailables -->
## Markdown Mailables

<!-- Markdown mailable messages allow you to take advantage of the pre-built templates and components of [mail notifications](/docs/8.x/notifications#mail-notifications) in your mailables. Since the messages are written in Markdown, Laravel is able to render beautiful, responsive HTML templates for the messages while also automatically generating a plain-text counterpart. -->
Markdown mailable 메시지를 사용하면 mailable에서 [mail notifications](/docs/8.x/notifications#mail-notifications)의 미리 만들어진 템플릿과 컴포넌트를 활용할 수 있습니다. 메시지가 Markdown으로 작성되므로 Laravel은 메시지를 위한 아름답고 반응형인 HTML 템플릿을 렌더링할 수 있으며, 동시에 일반 텍스트 버전도 자동으로 생성합니다.

<a name="generating-markdown-mailables"></a>
<!-- ### Generating Markdown Mailables -->
### Generating Markdown Mailables

<!-- To generate a mailable with a corresponding Markdown template, you may use the `--markdown` option of the `make:mail` Artisan command: -->
해당 Markdown 템플릿을 함께 가진 mailable을 생성하려면 `make:mail` Artisan 명령어의 `--markdown` 옵션을 사용할 수 있습니다.

```
php artisan make:mail OrderShipped --markdown=emails.orders.shipped
```

<!-- Then, when configuring the mailable within its `build` method, call the `markdown` method instead of the `view` method. The `markdown` method accepts the name of the Markdown template and an optional array of data to make available to the template: -->
이후 메일러블의 `build` 메서드에서 `view` 대신 `markdown` 메서드를 사용하십시오. `markdown` 메서드는 첫 번째 인자로 마크다운 템플릿 이름을, 두 번째 인자로 템플릿에 전달할 선택적 데이터 배열을 받습니다.

```
/**
 * Build the message.
 *
 * @return $this
 */
public function build()
{
    return $this->from('example@example.com')
                ->markdown('emails.orders.shipped', [
                    'url' => $this->orderUrl,
                ]);
}
```

<a name="writing-markdown-messages"></a>
<!-- ### Writing Markdown Messages -->
### Writing Markdown Messages

<!-- Markdown mailables use a combination of Blade components and Markdown syntax which allow you to easily construct mail messages while leveraging Laravel's pre-built email UI components: -->
Markdown mailable은 Blade 컴포넌트와 Markdown 문법을 함께 사용합니다. 이를 통해 Laravel이 미리 제공하는 이메일 UI 컴포넌트를 활용하면서 메일 메시지를 쉽게 구성할 수 있습니다.

```
@component('mail::message')
# Order Shipped

Your order has been shipped!

@component('mail::button', ['url' => $url])
View Order
@endcomponent

Thanks,<br>
{{ config('app.name') }}
@endcomponent
```

> [!TIP]
> 마크다운 이메일을 작성할 때는 들여쓰기를 과하게 사용하지 마세요. 마크다운 표준에 따라, 들여쓰기된 내용은 코드 블록으로 처리됩니다.

<a name="button-component"></a>
<!-- #### Button Component -->
#### Button Component

<!-- The button component renders a centered button link. The component accepts two arguments, a `url` and an optional `color`. Supported colors are `primary`, `success`, and `error`. You may add as many button components to a message as you wish: -->
버튼 컴포넌트는 가운데 정렬된 버튼 링크를 렌더링합니다. 이 컴포넌트는 `url`과 선택 사항인 `color`, 두 가지 인수를 받습니다. 지원되는 색상은 `primary`, `success`, `error`입니다. 메시지에는 원하는 만큼 버튼 컴포넌트를 추가할 수 있습니다.

```
@component('mail::button', ['url' => $url, 'color' => 'success'])
View Order
@endcomponent
```

<a name="panel-component"></a>
<!-- #### Panel Component -->
#### Panel Component

<!-- The panel component renders the given block of text in a panel that has a slightly different background color than the rest of the message. This allows you to draw attention to a given block of text: -->
패널 컴포넌트는 전달된 텍스트 블록을 메시지의 나머지 부분과 약간 다른 배경색을 가진 패널 안에 렌더링합니다. 이를 통해 특정 텍스트 블록에 독자의 주의를 끌 수 있습니다.

```
@component('mail::panel')
This is the panel content.
@endcomponent
```

<a name="table-component"></a>
<!-- #### Table Component -->
#### Table Component

<!-- The table component allows you to transform a Markdown table into an HTML table. The component accepts the Markdown table as its content. Table column alignment is supported using the default Markdown table alignment syntax: -->
테이블 컴포넌트를 사용하면 Markdown 테이블을 HTML 테이블로 변환할 수 있습니다. 이 컴포넌트는 Markdown 테이블을 내용으로 받습니다. 테이블 컬럼 정렬은 기본 Markdown 테이블 정렬 문법을 사용하여 지원됩니다.

```
@component('mail::table')
| Laravel       | Table         | Example  |
| ------------- |:-------------:| --------:|
| Col 2 is      | Centered      | $10      |
| Col 3 is      | Right-Aligned | $20      |
@endcomponent
```

<a name="customizing-the-components"></a>
<!-- ### Customizing The Components -->
### Customizing The Components

<!-- You may export all of the Markdown mail components to your own application for customization. To export the components, use the `vendor:publish` Artisan command to publish the `laravel-mail` asset tag: -->
모든 Markdown 메일 컴포넌트를 애플리케이션으로 내보내 커스터마이징할 수 있습니다. 컴포넌트를 내보내려면 `vendor:publish` Artisan 명령어를 사용하여 `laravel-mail` asset tag를 게시합니다.

```
php artisan vendor:publish --tag=laravel-mail
```

<!-- This command will publish the Markdown mail components to the `resources/views/vendor/mail` directory. The `mail` directory will contain an `html` and a `text` directory, each containing their respective representations of every available component. You are free to customize these components however you like. -->
이 명령어는 Markdown 메일 컴포넌트를 `resources/views/vendor/mail` 디렉터리에 게시합니다. `mail` 디렉터리에는 `html` 디렉터리와 `text` 디렉터리가 포함되며, 각각 사용 가능한 모든 컴포넌트의 해당 표현을 담고 있습니다. 이러한 컴포넌트는 원하는 방식으로 자유롭게 커스터마이징할 수 있습니다.

<a name="customizing-the-css"></a>
<!-- #### Customizing The CSS -->
#### Customizing The CSS

<!-- After exporting the components, the `resources/views/vendor/mail/html/themes` directory will contain a `default.css` file. You may customize the CSS in this file and your styles will automatically be converted to inline CSS styles within the HTML representations of your Markdown mail messages. -->
컴포넌트를 내보낸 후에는 `resources/views/vendor/mail/html/themes` 디렉터리에 `default.css` 파일이 포함됩니다. 이 파일의 CSS를 커스터마이징할 수 있으며, 작성한 스타일은 Markdown 메일 메시지의 HTML 표현 안에서 자동으로 inline CSS 스타일로 변환됩니다.

<!-- If you would like to build an entirely new theme for Laravel's Markdown components, you may place a CSS file within the `html/themes` directory. After naming and saving your CSS file, update the `theme` option of your application's `config/mail.php` configuration file to match the name of your new theme. -->
Laravel의 Markdown 컴포넌트를 위한 완전히 새로운 테마를 만들고 싶다면 `html/themes` 디렉터리 안에 CSS 파일을 배치할 수 있습니다. CSS 파일의 이름을 정하고 저장한 뒤, 애플리케이션의 `config/mail.php` 설정 파일에서 `theme` 옵션을 새 테마 이름과 일치하도록 업데이트합니다.

<!-- To customize the theme for an individual mailable, you may set the `$theme` property of the mailable class to the name of the theme that should be used when sending that mailable. -->
개별 mailable의 테마를 커스터마이징하려면 해당 mailable을 보낼 때 사용할 테마 이름으로 mailable 클래스의 `$theme` 속성을 설정하면 됩니다.

<a name="sending-mail"></a>
<!-- ## Sending Mail -->
## Sending Mail

<!-- To send a message, use the `to` method on the `Mail` [facade](/docs/8.x/facades). The `to` method accepts an email address, a user instance, or a collection of users. If you pass an object or collection of objects, the mailer will automatically use their `email` and `name` properties when determining the email's recipients, so make sure these attributes are available on your objects. Once you have specified your recipients, you may pass an instance of your mailable class to the `send` method: -->
메시지를 보내려면 `Mail` [facade](/docs/8.x/facades)의 `to` 메서드를 사용합니다. `to` 메서드는 이메일 주소, 사용자 인스턴스, 또는 사용자 컬렉션을 받습니다. 객체나 객체 컬렉션을 전달하면 mailer는 이메일의 수신자를 결정할 때 해당 객체의 `email` 및 `name` 속성을 자동으로 사용합니다. 따라서 이러한 속성이 객체에 제공되어 있는지 확인해야 합니다. 수신자를 지정한 뒤에는 mailable 클래스의 인스턴스를 `send` 메서드에 전달할 수 있습니다.

```
<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Mail\OrderShipped;
use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class OrderShipmentController extends Controller
{
    /**
     * Ship the given order.
     *
     * @param  \Illuminate\Http\Request  $request
     * @return \Illuminate\Http\Response
     */
    public function store(Request $request)
    {
        $order = Order::findOrFail($request->order_id);

        // Ship the order...

        Mail::to($request->user())->send(new OrderShipped($order));
    }
}
```

<!-- You are not limited to just specifying the "to" recipients when sending a message. You are free to set "to", "cc", and "bcc" recipients by chaining their respective methods together: -->
메일 전송 시, "to"(받는 사람)만 지정할 필요는 없습니다. "cc", "bcc"를 포함한 여러 수신자를 메서드 체이닝 방식으로 추가 지정할 수도 있습니다.

```
Mail::to($request->user())
    ->cc($moreUsers)
    ->bcc($evenMoreUsers)
    ->send(new OrderShipped($order));
```

<a name="looping-over-recipients"></a>
<!-- #### Looping Over Recipients -->
#### Looping Over Recipients

<!-- Occasionally, you may need to send a mailable to a list of recipients by iterating over an array of recipients / email addresses. However, since the `to` method appends email addresses to the mailable's list of recipients, each iteration through the loop will send another email to every previous recipient. Therefore, you should always re-create the mailable instance for each recipient: -->
때로는 수신자나 이메일 주소 배열을 반복하면서 mailable을 여러 수신자에게 보내야 할 수 있습니다. 하지만 `to` 메서드는 mailable의 수신자 목록에 이메일 주소를 추가하므로, 루프를 한 번 돌 때마다 이전의 모든 수신자에게도 이메일이 다시 전송됩니다. 따라서 각 수신자마다 항상 mailable 인스턴스를 새로 생성해야 합니다.

```
foreach (['taylor@example.com', 'dries@example.com'] as $recipient) {
    Mail::to($recipient)->send(new OrderShipped($order));
}
```

<a name="sending-mail-via-a-specific-mailer"></a>
<!-- #### Sending Mail Via A Specific Mailer -->
#### Sending Mail Via A Specific Mailer

<!-- By default, Laravel will send email using the mailer configured as the `default` mailer in your application's `mail` configuration file. However, you may use the `mailer` method to send a message using a specific mailer configuration: -->
기본적으로 Laravel은 애플리케이션의 `mail` 설정 파일에서 `default` mailer로 설정된 mailer를 사용하여 이메일을 보냅니다. 하지만 `mailer` 메서드를 사용하면 특정 mailer 설정으로 메시지를 보낼 수 있습니다.

```
Mail::mailer('postmark')
        ->to($request->user())
        ->send(new OrderShipped($order));
```

<a name="queueing-mail"></a>
<!-- ### Queueing Mail -->
### Queueing Mail

<a name="queueing-a-mail-message"></a>
<!-- #### Queueing A Mail Message -->
#### Queueing A Mail Message

<!-- Since sending email messages can negatively impact the response time of your application, many developers choose to queue email messages for background sending. Laravel makes this easy using its built-in [unified queue API](/docs/8.x/queues). To queue a mail message, use the `queue` method on the `Mail` facade after specifying the message's recipients: -->
이메일 메시지를 보내는 작업은 애플리케이션의 응답 시간에 부정적인 영향을 줄 수 있으므로, 많은 개발자는 이메일 메시지를 큐에 넣어 백그라운드에서 보내도록 선택합니다. Laravel은 내장된 [unified queue API](/docs/8.x/queues)를 사용하여 이를 쉽게 처리할 수 있게 해줍니다. 메일 메시지를 큐에 넣으려면 메시지의 수신자를 지정한 뒤 `Mail` 파사드의 `queue` 메서드를 사용합니다.

```
Mail::to($request->user())
    ->cc($moreUsers)
    ->bcc($evenMoreUsers)
    ->queue(new OrderShipped($order));
```

<!-- This method will automatically take care of pushing a job onto the queue so the message is sent in the background. You will need to [configure your queues](/docs/8.x/queues) before using this feature. -->
이 메서드는 메시지가 백그라운드에서 전송되도록 job을 큐에 넣는 작업을 자동으로 처리합니다. 이 기능을 사용하기 전에 [configure your queues](/docs/8.x/queues)에 따라 큐를 설정해야 합니다.

<a name="delayed-message-queueing"></a>
<!-- #### Delayed Message Queueing -->
#### Delayed Message Queueing

<!-- If you wish to delay the delivery of a queued email message, you may use the `later` method. As its first argument, the `later` method accepts a `DateTime` instance indicating when the message should be sent: -->
큐에 들어간 이메일 메시지의 전송을 지연하고 싶다면 `later` 메서드를 사용할 수 있습니다. `later` 메서드의 첫 번째 인수는 메시지를 보낼 시점을 나타내는 `DateTime` 인스턴스를 받습니다.

```
Mail::to($request->user())
    ->cc($moreUsers)
    ->bcc($evenMoreUsers)
    ->later(now()->addMinutes(10), new OrderShipped($order));
```

<a name="pushing-to-specific-queues"></a>
<!-- #### Pushing To Specific Queues -->
#### Pushing To Specific Queues

<!-- Since all mailable classes generated using the `make:mail` command make use of the `Illuminate\Bus\Queueable` trait, you may call the `onQueue` and `onConnection` methods on any mailable class instance, allowing you to specify the connection and queue name for the message: -->
`make:mail` 명령어로 생성된 모든 mailable 클래스는 `Illuminate\Bus\Queueable` trait를 사용하므로, 어떤 mailable 클래스 인스턴스에서든 `onQueue` 및 `onConnection` 메서드를 호출할 수 있습니다. 이를 통해 메시지에 사용할 연결과 큐 이름을 지정할 수 있습니다.

```
$message = (new OrderShipped($order))
                ->onConnection('sqs')
                ->onQueue('emails');

Mail::to($request->user())
    ->cc($moreUsers)
    ->bcc($evenMoreUsers)
    ->queue($message);
```

<a name="queueing-by-default"></a>
<!-- #### Queueing By Default -->
#### Queueing By Default

<!-- If you have mailable classes that you want to always be queued, you may implement the `ShouldQueue` contract on the class. Now, even if you call the `send` method when mailing, the mailable will still be queued since it implements the contract: -->
항상 큐잉하도록 하고 싶은 메일러블 클래스가 있다면, 클래스에 `ShouldQueue` 계약(interface)을 구현하면 됩니다. 이 경우, `send` 메서드를 이용해 메일을 발송해도 큐잉 작업이 이루어집니다.

```
use Illuminate\Contracts\Queue\ShouldQueue;

class OrderShipped extends Mailable implements ShouldQueue
{
    //
}
```

<a name="queued-mailables-and-database-transactions"></a>
<!-- #### Queued Mailables & Database Transactions -->
#### Queued Mailables & Database Transactions

<!-- When queued mailables are dispatched within database transactions, they may be processed by the queue before the database transaction has committed. When this happens, any updates you have made to models or database records during the database transaction may not yet be reflected in the database. In addition, any models or database records created within the transaction may not exist in the database. If your mailable depends on these models, unexpected errors can occur when the job that sends the queued mailable is processed. -->
큐잉된 메일러블이 데이터베이스 트랜잭션 안에서 디스패치 될 때, 큐가 해당 트랜잭션이 커밋되기 전에 작업을 처리할 수 있습니다. 이럴 경우, 트랜잭션 도중 변경한 모델이나 레코드가 아직 데이터베이스에 반영되지 않은 상태일 수 있습니다. 또한, 트랜잭션 내에서 생성된 모델이나 레코드는 아예 존재하지 않을 수도 있습니다. 메일러블이 이러한 모델에 의존하고 있다면, 작업 실행 시 예기치 않은 오류가 발생할 수 있습니다.

<!-- If your queue connection's `after_commit` configuration option is set to `false`, you may still indicate that a particular queued mailable should be dispatched after all open database transactions have been committed by calling the `afterCommit` method when sending the mail message: -->
큐 커넥션의 `after_commit` 설정 옵션이 `false`일 경우에도, 해당 메일러블이 모든 DB 트랜잭션의 커밋 이후에 디스패치되도록 하려면 메일 메시지를 보낼 때 `afterCommit` 메서드를 호출하면 됩니다.

```
Mail::to($request->user())->send(
    (new OrderShipped($order))->afterCommit()
);
```

<!-- Alternatively, you may call the `afterCommit` method from your mailable's constructor: -->
또한, 메일러블의 생성자에서 `afterCommit` 메서드를 호출할 수도 있습니다.

```
<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Queue\SerializesModels;

class OrderShipped extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    /**
     * Create a new message instance.
     *
     * @return void
     */
    public function __construct()
    {
        $this->afterCommit();
    }
}
```

> [!TIP]
> 이러한 문제를 우회하는 방법에 대해 더 자세히 알아보려면 [queued jobs and database transactions](/docs/8.x/queues#jobs-and-database-transactions) 문서를 참고하십시오.

<a name="rendering-mailables"></a>
<!-- ## Rendering Mailables -->
## Rendering Mailables

<!-- Sometimes you may wish to capture the HTML content of a mailable without sending it. To accomplish this, you may call the `render` method of the mailable. This method will return the evaluated HTML content of the mailable as a string: -->
때로는 mailable을 보내지 않고 HTML 내용을 가져오고 싶을 수 있습니다. 이를 위해 mailable의 `render` 메서드를 호출할 수 있습니다. 이 메서드는 평가된 mailable의 HTML 내용을 문자열로 반환합니다.

```
use App\Mail\InvoicePaid;
use App\Models\Invoice;

$invoice = Invoice::find(1);

return (new InvoicePaid($invoice))->render();
```

<a name="previewing-mailables-in-the-browser"></a>
<!-- ### Previewing Mailables In The Browser -->
### Previewing Mailables In The Browser

<!-- When designing a mailable's template, it is convenient to quickly preview the rendered mailable in your browser like a typical Blade template. For this reason, Laravel allows you to return any mailable directly from a route closure or controller. When a mailable is returned, it will be rendered and displayed in the browser, allowing you to quickly preview its design without needing to send it to an actual email address: -->
mailable의 템플릿을 디자인할 때는 일반적인 Blade 템플릿처럼 렌더링된 mailable을 브라우저에서 빠르게 미리보는 것이 편리합니다. 이러한 이유로 Laravel은 route closure나 controller에서 어떤 mailable이든 직접 반환할 수 있도록 허용합니다. mailable이 반환되면 브라우저에서 렌더링되어 표시되므로, 실제 이메일 주소로 보내지 않고도 디자인을 빠르게 미리볼 수 있습니다.

```
Route::get('/mailable', function () {
    $invoice = App\Models\Invoice::find(1);

    return new App\Mail\InvoicePaid($invoice);
});
```

> [!NOTE]
> [Inline attachments](#inline-attachments)은 브라우저에서 미리볼 때는 렌더링되지 않습니다. 이러한 메일을 미리보기 위해서는 [MailHog](https://github.com/mailhog/MailHog)이나 [HELO](https://usehelo.com)와 같은 이메일 테스트 애플리케이션에 실제로 전송해야 합니다.

<a name="localizing-mailables"></a>
<!-- ## Localizing Mailables -->
## Localizing Mailables

<!-- Laravel allows you to send mailables in a locale other than the request's current locale, and will even remember this locale if the mail is queued. -->
Laravel은 현재 요청의 로케일(locale)과 다른 언어로 메일러블을 전송할 수 있으며, 메일이 큐에 들어가도 이 로케일이 기억됩니다.

<!-- To accomplish this, the `Mail` facade offers a `locale` method to set the desired language. The application will change into this locale when the mailable's template is being evaluated and then revert back to the previous locale when evaluation is complete: -->
이를 위해 `Mail` 파사드는 원하는 언어를 설정하는 `locale` 메서드를 제공합니다. mailable의 템플릿이 평가되는 동안 애플리케이션은 해당 locale로 전환되고, 평가가 완료되면 이전 locale로 되돌아갑니다.

```
Mail::to($request->user())->locale('es')->send(
    new OrderShipped($order)
);
```

<a name="user-preferred-locales"></a>
<!-- ### User Preferred Locales -->
### User Preferred Locales

<!-- Sometimes, applications store each user's preferred locale. By implementing the `HasLocalePreference` contract on one or more of your models, you may instruct Laravel to use this stored locale when sending mail: -->
가끔 애플리케이션은 각 사용자의 선호 로케일을 별도로 저장할 때가 있습니다. 이런 경우, 한 개 이상의 모델에 `HasLocalePreference` 계약을 구현하면, Laravel이 자동으로 이 값을 읽어 메일 전송 시 사용합니다.

```
use Illuminate\Contracts\Translation\HasLocalePreference;

class User extends Model implements HasLocalePreference
{
    /**
     * Get the user's preferred locale.
     *
     * @return string
     */
    public function preferredLocale()
    {
        return $this->locale;
    }
}
```

<!-- Once you have implemented the interface, Laravel will automatically use the preferred locale when sending mailables and notifications to the model. Therefore, there is no need to call the `locale` method when using this interface: -->
이 인터페이스를 구현하면, Laravel은 해당 모델에 메일이나 알림을 발송할 때 자동으로 선호 로케일을 사용합니다. 별도로 `locale` 메서드를 호출할 필요가 없습니다.

```
Mail::to($request->user())->send(new OrderShipped($order));
```

<a name="testing-mailables"></a>
<!-- ## Testing Mailables -->
## Testing Mailables

<!-- Laravel provides several convenient methods for testing that your mailables contain the content that you expect. These methods are: `assertSeeInHtml`, `assertDontSeeInHtml`, `assertSeeInText`, and `assertDontSeeInText`. -->
Laravel은 메일러블이 기대한 내용을 포함하는지 테스트할 수 있도록 여러 편리한 메서드를 제공합니다. 대표적으로 `assertSeeInHtml`, `assertDontSeeInHtml`, `assertSeeInText`, `assertDontSeeInText`가 있습니다.

<!-- As you might expect, the "HTML" assertions assert that the HTML version of your mailable contains a given string, while the "text" assertions assert that the plain-text version of your mailable contains a given string: -->
"HTML" 어서션은 메일러블의 HTML 버전에 특정 문자열이 있는지 검증하고, "text" 어서션은 일반 텍스트 버전에 원하는 문자열이 있는지 검증합니다.

```
use App\Mail\InvoicePaid;
use App\Models\User;

public function test_mailable_content()
{
    $user = User::factory()->create();

    $mailable = new InvoicePaid($user);

    $mailable->assertSeeInHtml($user->email);
    $mailable->assertSeeInHtml('Invoice Paid');

    $mailable->assertSeeInText($user->email);
    $mailable->assertSeeInText('Invoice Paid');
}
```

<a name="testing-mailable-sending"></a>
<!-- #### Testing Mailable Sending -->
#### Testing Mailable Sending

<!-- We suggest testing the content of your mailables separately from your tests that assert that a given mailable was "sent" to a specific user. To learn how to test that mailables were sent, check out our documentation on the [Mail fake](/docs/8.x/mocking#mail-fake). -->
메일러블의 콘텐츠 테스트는, 특정 수신자에게 메일러블이 실제로 "발송"되었는지 확인하는 테스트와는 별도로 진행하는 것이 좋습니다. 메일 발송 여부를 테스트하는 방법은 [Mail fake](/docs/8.x/mocking#mail-fake) 문서를 참고하세요.

<a name="mail-and-local-development"></a>
<!-- ## Mail & Local Development -->
## Mail & Local Development

<!-- When developing an application that sends email, you probably don't want to actually send emails to live email addresses. Laravel provides several ways to "disable" the actual sending of emails during local development. -->
이메일을 발송하는 애플리케이션을 개발할 때는 실제로 운영 환경의 메일 주소로 메일이 발송되는 것을 피하고 싶을 것입니다. Laravel은 로컬 개발 환경에서 실제 메일이 전송되지 않도록 다양한 방법을 제공합니다.

<a name="log-driver"></a>
<!-- #### Log Driver -->
#### Log Driver

<!-- Instead of sending your emails, the `log` mail driver will write all email messages to your log files for inspection. Typically, this driver would only be used during local development. For more information on configuring your application per environment, check out the [configuration documentation](/docs/8.x/configuration#environment-configuration). -->
`log` 메일 드라이버를 사용하면, 이메일을 실제로 발송하는 대신 모든 이메일 메시지를 로그 파일에 기록하여 확인할 수 있습니다. 이 드라이버는 주로 로컬 개발 환경에서만 사용됩니다. 환경별로 애플리케이션을 설정하는 방법에 대한 자세한 정보는 [configuration documentation](/docs/8.x/configuration#environment-configuration)를 참고하세요.

<a name="mailtrap"></a>
<!-- #### HELO / Mailtrap / MailHog -->
#### HELO / Mailtrap / MailHog

<!-- Alternatively, you may use a service like [HELO](https://usehelo.com) or [Mailtrap](https://mailtrap.io) and the `smtp` driver to send your email messages to a "dummy" mailbox where you may view them in a true email client. This approach has the benefit of allowing you to actually inspect the final emails in Mailtrap's message viewer. -->
또는 [HELO](https://usehelo.com)나 [Mailtrap](https://mailtrap.io) 같은 서비스와 `smtp` 드라이버를 함께 써서, 실제 메일함이 아닌 "더미" 메일함에 메시지를 전송하고, 실제 이메일 클라이언트에서 확인할 수도 있습니다. 이 방법의 장점은 최종 이메일을 Mailtrap의 메시지 뷰어 등에서 실제로 살펴볼 수 있다는 점입니다.

<!-- If you are using [Laravel Sail](/docs/8.x/sail), you may preview your messages using [MailHog](https://github.com/mailhog/MailHog). When Sail is running, you may access the MailHog interface at: `http://localhost:8025`. -->
[Laravel Sail](/docs/8.x/sail)을 사용한다면, [MailHog](https://github.com/mailhog/MailHog)를 통해 메시지를 미리볼 수도 있습니다. Sail이 실행 중인 동안에는 `http://localhost:8025`에서 MailHog 인터페이스에 접속할 수 있습니다.

<a name="using-a-global-to-address"></a>
<!-- #### Using A Global `to` Address -->
#### Using A Global `to` Address

<!-- Finally, you may specify a global "to" address by invoking the `alwaysTo` method offered by the `Mail` facade. Typically, this method should be called from the `boot` method of one of your application's service providers: -->
마지막으로, `Mail` 파사드가 제공하는 `alwaysTo` 메서드를 호출해서 전역 "to" 주소를 지정할 수 있습니다. 보통 이 메서드는 애플리케이션의 서비스 프로바이더 중 하나의 `boot` 메서드에서 호출합니다.

```
use Illuminate\Support\Facades\Mail;

/**
 * Bootstrap any application services.
 *
 * @return void
 */
public function boot()
{
    if ($this->app->environment('local')) {
        Mail::alwaysTo('taylor@example.com');
    }
}
```

<a name="events"></a>
<!-- ## Events -->
## Events

<!-- Laravel fires two events during the process of sending mail messages. The `MessageSending` event is fired prior to a message being sent, while the `MessageSent` event is fired after a message has been sent. Remember, these events are fired when the mail is being *sent*, not when it is queued. You may register event listeners for this event in your `App\Providers\EventServiceProvider` service provider: -->
Laravel은 이메일 메시지를 발송하는 과정에서 두 가지 이벤트를 발생시킵니다. 메시지 발송 전에 `MessageSending` 이벤트가 발생하며, 메시지 발송 후에는 `MessageSent` 이벤트가 발생합니다. 이 이벤트들은 *메시지가 실제로 발송될 때* 발생한다는 점에 유의하십시오. 즉, 큐에 등록할 때가 아니라 실제 메일이 전송되는 시점에 발생합니다. 이 이벤트에 리스너를 등록하려면 `App\Providers\EventServiceProvider` 서비스 프로바이더에서 설정하면 됩니다.

```
/**
 * The event listener mappings for the application.
 *
 * @var array
 */
protected $listen = [
    'Illuminate\Mail\Events\MessageSending' => [
        'App\Listeners\LogSendingMessage',
    ],
    'Illuminate\Mail\Events\MessageSent' => [
        'App\Listeners\LogSentMessage',
    ],
];
```
