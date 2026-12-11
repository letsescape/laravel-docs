import React, {useEffect, useRef, useState, type CSSProperties, type ReactNode} from 'react';
import styles from './demos.module.css';

type DemoProps = {ja: boolean};

// The artboards play once as they enter view and keep their completed state.
function Scene({children}: {children: ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  const [motion, setMotion] = useState<'still' | 'waiting' | 'playing'>('still');
  useEffect(() => {
    const scene = ref.current;
    if (!scene) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let observer: IntersectionObserver | undefined;
    const observe = () => {
      observer?.disconnect();
      if (preference.matches || !('IntersectionObserver' in window)) {
        setMotion('still');
        return;
      }
      setMotion('waiting');
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setMotion('playing');
          observer?.disconnect();
        }
      }, {threshold: 0.12});
      observer.observe(scene);
    };
    observe();
    preference.addEventListener('change', observe);
    return () => {
      observer?.disconnect();
      preference.removeEventListener('change', observe);
    };
  }, []);
  return <div ref={ref} className={styles.stage} data-motion={motion}>{children}</div>;
}

function Window({title, badge, children}: {title: string; badge?: string; children: ReactNode}) {
  return <div className={styles.window}>
    <div className={styles.title}><span>{title}</span>{badge && <small>{badge}</small>}</div>
    <div className={styles.body}>{children}</div>
  </div>;
}

function delay(ms: number): CSSProperties {
  return {'--show-at': ms + 'ms'} as CSSProperties;
}

function Reveal({at, children}: {at: number; children: ReactNode}) {
  return <div className={styles.reveal} style={delay(at)}>{children}</div>;
}

function Stream({at, text, duration = 900}: {at: number; text: string; duration?: number}) {
  const parts = /[ぁ-ヿ]/u.test(text) ? Array.from(text) : text.split(/(?<=\s)/);
  return <p className={styles.stream}>
    <span className={styles.srOnly}>{text}</span>
    {parts.map((word, index) => <span key={index} aria-hidden="true" style={delay(at + duration * index / parts.length)}>{word}</span>)}
  </p>;
}

const codeLines = [
  'class UserController', '{', '    public function index()', '    {',
  '        $users = User::active()', '            ->orderByName()', "            ->get(['id', 'name', 'email']);", '',
  "        return Inertia::render('Users', [", "            'users' => $users,", '        ]);', '    }', '}',
];

function Code({lines, label}: {lines: string[]; label: string}) {
  return <pre className={styles.code} tabIndex={0} role="group" aria-label={label}><code>{lines.map((line, index) =>
    <span key={index}><i aria-hidden="true">{index + 1}</i>{line}{index < lines.length - 1 && '\n'}</span>)}</code></pre>;
}

export function BoostDemo({ja}: DemoProps) {
  return <Scene><div className={styles.pair}>
    <Window title="app/Http/Controllers/UserController.php"><Code lines={codeLines} label="app/Http/Controllers/UserController.php"/></Window>
    <Window title={ja ? 'ユーザー一覧をデバッグ' : '사용자 목록 디버깅'}>
      <Reveal at={200}><p className={styles.prompt}>{ja ? 'ユーザー一覧を開くと画面が真っ白になります。' : '사용자 목록을 열면 화면이 하얗게 나와요.'}</p></Reveal>
      <Stream at={700} duration={1800} text={ja
        ? 'アプリケーションの状態を確認し、画面が表示されない原因を調べます。'
        : '애플리케이션 상태를 확인하고 화면이 표시되지 않는 원인을 살펴볼게요.'}/>
      <div className={styles.log}>{['last-error', 'browser-logs', 'database-schema', 'UserController.php'].map((name, i) =>
        <Reveal key={name} at={2750 + 600 * i}><b>{i < 3 ? (ja ? '呼び出し' : '호출') : (ja ? '読み取り' : '읽기')}</b> {name}</Reveal>)}</div>
    </Window>
  </div></Scene>;
}

const routes = [
  'use App\\Ai\\Agents\\SupportAgent;', 'use Laravel\\Converse\\Facades\\Converse;', '',
  "Converse::agent('support', SupportAgent::class)", "    ->connections(['slack', 'telegram', 'web']);",
];

export function ChannelDemo({ja}: DemoProps) {
  const messages = [
    ['#help', 'Slack', ja ? '注文 #4821 はどこですか？' : '주문 #4821은 어디쯤인가요?', ja ? '火曜に発送しました。金曜に到着予定です。' : '화요일에 발송했고 금요일에 도착할 예정입니다.'],
    ['@AcmeSupportBot', 'Telegram', ja ? '配送先を変更できますか？' : '배송지를 바꿀 수 있나요?', ja ? '発送前なら変更できます。新しい住所を教えてください。' : '발송 전에는 가능합니다. 새 주소를 알려 주세요.'],
    ['acme.test/help', 'Web', ja ? 'カナダにも配送しますか？' : '캐나다에도 배송하나요?', ja ? 'はい。通常は 5〜7 営業日で届きます。' : '네. 보통 영업일 기준 5~7일 안에 도착합니다.'],
  ];
  return <Scene><div className={styles.channels}>
    <Window title="routes/bot.php" badge="laravel/converse"><Code lines={routes} label="routes/bot.php"/></Window>
    <div className={styles.channelStack}>{messages.map(([title, badge, question, answer], index) => {
      const start = 320 + index * 1050;
      return <Window title={title} badge={badge} key={title}>
        <Reveal at={start}><p className={styles.prompt}>{question}</p></Reveal>
        <div className={styles.reply}>
          <p className={styles.thinking} style={delay(start)}>{ja ? '考えています…' : '생각 중…'}</p>
          <Stream at={start + 1050} text={answer} duration={480}/>
        </div>
      </Window>;
    })}</div>
  </div></Scene>;
}

export function ApprovalDemo({ja, thread = false}: DemoProps & {thread?: boolean}) {
  const name = thread ? 'Jonas' : 'Maya';
  const agent = thread ? 'Support' : 'ledger';
  const complete = thread ? (ja ? '返金しました。領収書をお送りします。' : '환불했습니다. 영수증을 보내 드려요.') :
    (ja ? 'Maya が承認 · FIN-112 を作成' : 'Maya 승인 · FIN-112 생성');
  return <Scene><div className={styles.pair}>
    <Window title={thread ? '#support' : '#finance'} badge="Slack">
      <Reveal at={350}><b>{name}</b><p className={styles.prompt}>{thread ?
        (ja ? '@Support 注文 #4821 を返金し、領収書を送ってください。' : '@Support 주문 #4821을 환불하고 영수증을 보내줘.') :
        (ja ? '@ledger 10 月の経費で 500 ドルを超えるものは？' : '@ledger 10월 지출 중 500달러가 넘는 건 뭐야?')}</p>
        {!thread && <span className={styles.file}>expenses-oct.csv · CSV</span>}
      </Reveal>
      <Reveal at={1350}><b>{agent}</b> <small>APP</small></Reveal>
      <Stream at={1550} text={thread ? (ja ? '返金には承認が必要です。' : '환불하려면 승인이 필요합니다.') :
        (ja ? '4 件あります。この 2 件には領収書がありません。' : '네 건입니다. 그중 두 건은 영수증이 없습니다.')} duration={650}/>
      <Reveal at={2150}><dl className={styles.records}>
        {(thread ? [['RefundOrder', '#4821'], [ja ? '金額' : '금액', '$84.00']] : [['Northline Rail', '$742.10'], ['Copperleaf Catering', '$568.00']]).map(([key, value]) =>
          <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
      </dl></Reveal>
      <Reveal at={3100}><div className={styles.approval}><strong>{ja ? '承認' : '승인'}</strong><span>{ja ? '却下' : '거절'}</span></div></Reveal>
      <Reveal at={5500}><p className={styles.result}>✓ {complete}</p>{thread && <span className={styles.file}>receipt-4821.pdf · PDF</span>}</Reveal>
    </Window>
    <Window title={thread ? 'database' : 'agent · ledger'} badge={thread ? 'acme-app' : undefined}>
      {thread ? <div className={styles.log}>
        <Reveal at={450}><b>converse_threads</b><p>1842 · support · slack</p></Reveal>
        <Reveal at={1950}><b>converse_messages</b><p>1842 · user · mention</p></Reveal>
        <Reveal at={3300}>1842 · bot · approval</Reveal>
        <Reveal at={5500}>1842 · bot · receipt-4821.pdf</Reveal>
      </div> : <div className={styles.log}>{['expenses-oct.csv', 'SendCard table · 2 rows', 'mcp_tools_save_issue', '✓ FIN-112'].map((step, i) =>
        <Reveal key={step} at={[700, 2000, 3100, 5500][i]}>{step}</Reveal>)}</div>}
    </Window>
  </div></Scene>;
}

const chatViews = {
  React: ['<Chat chat={chat}>', '  {({ messages }) => messages.map(message => (', '    <p key={message.key}>{message.content}</p>', '  ))}', '</Chat>'],
  Vue: ['<Chat :chat="chat" v-slot="{ messages }">', '  <p v-for="message in messages" :key="message.key">', '    {{ message.content }}', '  </p>', '</Chat>'],
};

export function FrontendDemo({ja}: DemoProps) {
  const [framework, setFramework] = useState<keyof typeof chatViews>('React');
  return <Scene><div className={styles.pair}>
    <Window title="acme.test/orders">
      <b>{ja ? '注文' : '주문'}</b>
      <dl className={styles.records}>
        {[['#4821', 'delivered'], ['#4820', 'shipped'], ['#4817', 'refunded']].map(([id, status]) =>
          <div key={id}><dt>{id}</dt><dd>{status}</dd></div>)}
      </dl>
      <Stream at={550} duration={650} text={ja ? '注文 #4821 は破損した状態で届きました。' : '주문 #4821 상품이 파손된 상태로 도착했어요.'}/>
      <Reveal at={1450}><small>LookupOrder #4821</small></Reveal>
      <Stream at={2050} text={ja ? 'お支払いに使ったカードに 84 ドルを返金できます。' : '결제하신 카드로 84달러를 환불할 수 있습니다.'}/>
      <Reveal at={3300}><p>{ja ? 'この注文を返金しますか？' : '이 주문을 환불할까요?'}</p><div className={styles.approval}><strong>{ja ? '承認' : '승인'}</strong><span>{ja ? '却下' : '거절'}</span></div></Reveal>
    </Window>
    <Window title={framework === 'React' ? 'SupportChat.tsx' : 'SupportChat.vue'}>
      <div role="group" aria-label={ja ? 'フレームワーク' : '프레임워크'} className={styles.tabs}>
        {(['React', 'Vue'] as const).map(name => <button key={name} type="button" aria-pressed={name === framework} onClick={() => setFramework(name)}>{name}</button>)}
      </div>
      <Code lines={chatViews[framework]} label={framework}/>
    </Window>
  </div></Scene>;
}
