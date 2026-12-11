import React, {useEffect, useRef, useState} from 'react';
import styles from './sdk-mcp-demo.module.css';

function useDemoPlayback() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(preference.matches);
    update();
    preference.addEventListener('change', update);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (ref.current) observer.observe(ref.current);
    return () => {
      observer.disconnect();
      preference.removeEventListener('change', update);
    };
  }, []);
  return {ref, visible, reduceMotion};
}

const modalities = [
  ['Images', 'Image::of($prompt)->generate()'],
  ['Audio', 'Audio::of($text)->generate()'],
  ['Transcription', 'Transcription::fromStorage($file)'],
  ['Embeddings', 'Str::of($text)->toEmbeddings()'],
  ['Reranking', 'Reranking::of($docs)->rerank($q)'],
  ['Files', 'Document::fromPath($path)->put()'],
] as const;
const levels = [4, 11, 7, 16, 10, 5, 13, 17, 7, 12, 6, 15, 9, 11, 5, 13, 8, 4];
const points = [[8, 24], [17, 35], [21, 21], [31, 16], [38, 25], [44, 29], [54, 45], [66, 38], [73, 31], [84, 28], [95, 17]];

function Preview({index, ja}: {index: number; ja: boolean}) {
  switch (index) {
    case 0:
      return <><span>{ja ? '皿に載ったドーナツ' : '접시 위에 놓인 도넛'}</span><i className={styles.donut}/></>;
    case 1:
      return <><span>{ja ? 'ご注文の商品を発送しました。' : '주문하신 상품이 발송됐습니다.'}</span><span className={styles.wave}>▶ {levels.map((height, i) => <i key={i} style={{height, animationDelay: `-${i * .12}s`}}/>)}</span></>;
    case 2:
      return <span className={styles.transcript}>{(ja ? ['A　日程を変更できますか？', 'B　木曜なら大丈夫です。', 'A　午前がいいです。'] : ['A　일정을 변경할까요?', 'B　목요일이면 괜찮아요.', 'A　오전이 좋겠어요.']).map(line => <span key={line}>{line}</span>)}</span>;
    case 3:
      return <><svg viewBox="0 0 105 54" className={styles.plot} aria-hidden="true"><path d="M0 26h105M52 0v54"/>{points.map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i === 4 ? 2 : 1} style={{animationDelay: `-${i * .21}s`}}/>)}</svg><span>[-0.49, 0.31, …]</span></>;
    case 4:
      return <span className={styles.ranking}>{['B', 'A', 'C'].map((label, i) => <span key={label}>{i + 1}　Document {label}<b style={{width: `${27 - i * 8}%`}}/></span>)}</span>;
    default:
      return <span className={styles.chunks}>{['Chunk 1', 'Chunk 2', 'Chunk 3'].map(label => <span key={label}>{label}</span>)}</span>;
  }
}

export function SdkCapabilitiesDemo({ja}: {ja: boolean}) {
  const {ref, visible, reduceMotion} = useDemoPlayback();
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (!visible || reduceMotion || hovered) return;
    const timer = window.setInterval(() => setActive(index => (index + 1) % modalities.length), 3500);
    return () => window.clearInterval(timer);
  }, [visible, reduceMotion, hovered]);

  return <div ref={ref} className={styles.modalities} tabIndex={0} role="group" aria-label={ja ? 'SDK 機能の例' : 'SDK 기능 예제'} data-playing={visible && !reduceMotion} onPointerLeave={() => setHovered(false)}>
    {modalities.map(([name, snippet], index) => <div key={name} className={styles.modality} data-active={active === index}
      onPointerEnter={event => {
        if (event.pointerType === 'mouse') {
          setActive(index);
          setHovered(true);
        }
      }}>
      <div className={styles.modalityName}>{name}</div>
      <div className={styles.preview}><div data-modality={index}><Preview index={index} ja={ja}/></div></div>
      <code>{snippet}</code>
    </div>)}
  </div>;
}

function CodeWindow({title, code, marked}: {title: string; code: string; marked?: number}) {
  return <div className={styles.codeWindow}>
    <div className={styles.fileTitle}>{title}</div>
    <pre tabIndex={0} role="group" aria-label={title}><code>{code.split('\n').map((line, i) => <span key={i} className={styles.codeLine} data-marked={i === marked}><i aria-hidden="true">{i + 1}</i>{line}{'\n'}</span>)}</code></pre>
  </div>;
}

const promptCode = "$response = (new SupportAgent)->prompt(\n    $request->input('message'),\n    provider: [Lab::OpenAI, Lab::Anthropic, Lab::Gemini],\n);";

export function SdkFailoverDemo({ja}: {ja: boolean}) {
  const {ref, visible} = useDemoPlayback();
  return <div ref={ref} className={styles.failover} data-playing={visible} role="group" aria-label={ja ? 'プロバイダーの切り替え' : '공급자 전환 과정'}>
    <CodeWindow title="app/Http/Controllers/SupportController.php" code={promptCode} marked={2}/>
    <div className={styles.responses}>
      <span>{'// response'}</span>
      <div className={styles.status}><s>openai</s><b>429</b></div>
      <div className={styles.success}><div className={styles.status}>anthropic<b>200</b></div>
        <dl className={styles.tokenUsage}><div><dt>inputTokens</dt><dd>1,284</dd></div><div><dt>outputTokens</dt><dd>96</dd></div></dl>
      </div>
      <div className={styles.status}>gemini<span>{ja ? '待機中' : '대기 중'}</span></div>
    </div>
  </div>;
}

const flightio = 'class Flightio extends Server\n{\n    public array $tools = [\n        Search::class,\n        Book::class,\n        Reschedule::class,\n        Cancel::class,\n    ];\n\n    public array $resources = [\n        Itinerary::class,\n    ];\n\n    public array $prompts = [\n        Inspiration::class,\n    ];\n}';
const route = "Mcp::oauthRoutes();\n\nMcp::web('/mcp', Flightio::class)\n    ->middleware('auth:api');";

export function McpServerDemo({ja}: {ja: boolean}) {
  const {ref, visible} = useDemoPlayback();
  return <div ref={ref} className={styles.server} data-playing={visible} role="group" aria-label={ja ? 'MCP サーバーとクライアント' : 'MCP 서버와 클라이언트'}>
    <CodeWindow title="app/Mcp/Servers/Flightio.php" code={flightio}/>
    <div className={styles.clients}>
      <CodeWindow title="routes/ai.php" code={route} marked={2}/>
      <div className={styles.connector} aria-hidden="true"/>
      <div className={styles.badges}>{['claude code', 'cursor', 'chatgpt'].map(client => <span key={client}>{client}</span>)}</div>
    </div>
  </div>;
}
