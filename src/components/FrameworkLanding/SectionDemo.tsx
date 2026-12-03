import React, {useEffect, useRef, useState, type ReactNode} from 'react';
import './demos.css';

type Props = {sectionId: string; japanese: boolean};

// Milliseconds after the preview enters the viewport. Returning to it replays the scene.
const timeline: Record<string, number[]> = {
  'php-build': [450, 850, 1100, 1350, 1600],
  'php-background': [650, 1150, 1650, 2150, 2650, 3150, 3650, 4150],
  'php-agents': [950, 3200, 3900, 4700, 5400],
  'php-ai': [1100, 2150, 3450],
  'inertia-routing': [450, 800, 1200, 1650],
  'inertia-forms': [350, 700, 1450, 1850, 2400],
  'inertia-ssr': [1250],
  'inertia-deferred': [700, 1250],
  'inertia-infinite': [950, 1850, 2750],
};

function Preview({heading, status, children}: {heading: string; status?: string; children: ReactNode}) {
  return <>
    <header className="fw-preview-heading"><span>{heading}</span><span>{status}</span></header>
    <div className="fw-preview-body">{children}</div>
  </>;
}

const jobs = [
  ['SendWelcomeEmail', '84ms'], ['GenerateInvoicePdf', '1.2s'], ['SyncToCrm', '310ms'], ['ResizeAvatar', '96ms'],
];

function JobList({step}: {step: number}) {
  return <Preview heading="// queue worker"><ul className="fw-preview-list">
    {jobs.map(([job, elapsed], i) => {
      const phase = step - 2 * i;
      return <li key={job}><span>{job}</span><small className={phase > 1 ? 'fw-preview-done' : undefined}>
        {phase > 1 ? elapsed : phase === 1 ? 'running' : 'queued'}
      </small></li>;
    })}
  </ul></Preview>;
}

function Scene({sectionId, japanese, step}: Props & {step: number}) {
  const t = (ko: string, ja: string) => japanese ? ja : ko;
  switch (sectionId) {
    case 'php-build': {
      const fields = ['"id": 42,', '"title": "Hello, PHP",', '"author": { "name": "Taylor" },', '"comments": [ … ]'];
      return <Preview heading="GET /posts/42" status={step ? '200' : 'pending'}>
        <pre>{'{\n'}{fields.map((field, i) => <span key={field} className="fw-preview-reveal" data-visible={step > i + 1}>{'  ' + field + '\n'}</span>)}{'}'}</pre>
      </Preview>;
    }
    case 'php-background':
      return <JobList step={step} />;
    case 'php-agents':
      return <Preview heading="// guardrails" status={step > 0 ? 'checking ' + (step - 1) + '/4' : 'checking 0/4'}>
        <ul className="fw-preview-list">{[['validation', 'form request'], ['authorization', 'order policy'], ['tests', '48 passed'], ['code style', 'pint']].map(([key, value], i) =>
          <li key={key} className={step > i + 1 ? 'fw-preview-done' : undefined}><span>{key}</span><small>{step > i + 1 ? '✓ ' : ''}{value}</small></li>)}</ul>
      </Preview>;
    case 'php-ai':
      return <Preview heading="SupportAgent">
        <p className="fw-preview-reveal" data-visible={step > 0}>{t('다음 청구일은 언제인가요?', '次回の請求日はいつですか？')}</p>
        {step === 2 && <small>…</small>}
        <p className="fw-preview-reveal" data-visible={step === 3}>{t('3월 1일입니다. Team 요금제를 연 단위로 결제하고 있습니다.', '3月1日です。Team プランを年払いでご利用中です。')}</p>
      </Preview>;
    case 'inertia-routing':
      return <Preview heading="GET /users" status={step === 4 ? '200' : 'pending'}>
        <ul className="fw-preview-list">{['GET /users', 'auth, can:view-users', 'UsersController@index', "Inertia::render('users')"].map((row, i) =>
          <li key={row} data-visible={step > i} className="fw-preview-reveal"><span>{row}</span><small>✓</small></li>)}</ul>
      </Preview>;
    case 'inertia-forms': {
      const progress = [0, 0, 48, 48, 100, 100][step];
      return <Preview heading="POST /users" status={step === 5 ? '302' : 'pending'}>
        <div className="fw-preview-field">{t('이름', '名前')}<span>{step >= 3 ? 'Ada Lovelace' : '\u00a0'}</span></div>
        <small className="fw-preview-invalid" data-visible={step === 2}>{t('이름을 입력하세요.', '名前を入力してください。')}</small>
        <div className="fw-preview-field">{t('프로필 사진', 'プロフィール画像')}<span>{step > 0 ? 'avatar.png' : t('파일 선택', 'ファイルを選択')} <small>{progress}%</small></span></div>
        <progress value={progress} max="100" /><span className="fw-preview-save">{t('저장', '保存')}</span>
      </Preview>;
    }
    case 'inertia-ssr':
      return <Preview heading="GET /users" status={step ? 'hydrated' : 'html only'}>
        <ul className="fw-preview-list">{['Ada Lovelace', 'Grace Hopper', 'Alan Turing'].map(name =>
          <li key={name}><span>{name}</span><small>{name.split(' ')[0].toLowerCase()}@example.com</small></li>)}</ul>
      </Preview>;
    case 'inertia-deferred':
      return <Preview heading="GET /trips/1042" status={step === 2 ? 'loaded' : 'deferred'}>
        <strong>{t('뉴욕 여행', 'ニューヨーク旅行')}</strong>
        <div className="fw-preview-placeholder" data-loaded={step > 0}><span>SFO 12:30 AM → JFK 9:15 AM</span></div>
        <div className="fw-preview-placeholder" data-loaded={step === 2}><span>United Airlines · UA 1547</span></div>
      </Preview>;
    case 'inertia-infinite': {
      const flights = [['SFO → JFK', 'ARRIVED'], ['LAX → ORD', 'DELAYED'], ['SEA → ATL', 'ON TIME'], ['YYZ → MIA', 'CANCELLED'], ['BOS → DFW', 'ARRIVED']];
      return <Preview heading={'GET /flights?page=' + (step + 1)}>
        <div className="fw-preview-feed"><ul className="fw-preview-list" style={{transform: 'translateY(-' + (step * 72) + 'px)'}}>
          {[...flights, ...flights].map(([flight, state], i) => <li key={i}><span>{flight}</span><small>{state}</small></li>)}
        </ul></div>
      </Preview>;
    }
  }
  return null;
}

function AnimatedDemo({sectionId, japanese, times}: Props & {times: number[]}) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(times.length);
  useEffect(() => {
    const root = ref.current;
    if (!root || !window.IntersectionObserver) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let timers: number[] = [];
    const clear = () => timers.forEach(window.clearTimeout);
    const play = () => {
      clear();
      setStep(reduced.matches ? times.length : 0);
      timers = visible && !reduced.matches ? times.map((delay, i) =>
        window.setTimeout(() => setStep(i + 1), delay)) : [];
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      play();
    }, {threshold: 0.15});
    observer.observe(root);
    reduced.addEventListener('change', play);
    return () => {
      observer.disconnect();
      reduced.removeEventListener('change', play);
      clear();
    };
  }, [times]);
  return <div ref={ref} className="fw-live-demo" aria-hidden="true"><Scene sectionId={sectionId} japanese={japanese} step={step} /></div>;
}

export default function SectionDemo(props: Props) {
  const times = timeline[props.sectionId];
  return times ? <AnimatedDemo {...props} times={times} /> : null;
}
