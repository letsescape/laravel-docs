import React, {useEffect, useRef, useState, type CSSProperties} from 'react';
import type {Example} from './types';

type Props = {examples: Example[]; lang: 0 | 1; native: boolean};

function CodeWindow({example, children}: {example: Example; children?: React.ReactNode}) {
  const ref = useRef<HTMLDivElement>(null);
  const [motion, setMotion] = useState('still');
  useEffect(() => {
    const root = ref.current;
    if (!root || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) =>
      setMotion(entry.isIntersecting ? 'playing' : 'waiting'), {threshold: 0.1});
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  const lines = example.code.split('\n');
  const start = Math.floor(lines.length * 0.4);
  let delay = 120;
  return <div className="fw-example" ref={ref} data-motion={motion}>
    <div className="fw-example-head">
      <span className="fw-traffic" aria-hidden="true">● ● ●</span>{children ?? <span>{example.file}</span>}
    </div>
    <pre role="group" aria-label={example.file} tabIndex={0}><code key={example.file}>{lines.map((line, i) => {
      const duration = Math.max(25, line.length * 8);
      const style = {'--type-delay': delay + 'ms', '--type-duration': duration + 'ms', '--type-steps': Math.max(1, line.length)} as CSSProperties;
      if (i >= start) delay += duration;
      return <span className="fw-code-line" key={i}><i aria-hidden="true">{i + 1}</i><span
        className={i >= start ? 'fw-code-typing' : undefined} style={style}>{line}</span>{'\n'}</span>;
    })}</code></pre>
  </div>;
}

export default function AnimatedExamples({examples, lang, native}: Props) {
  const [index, setIndex] = useState(0);
  if (native && examples.length > 1) return <div className="fw-native-examples">
    {examples.map(example => <CodeWindow key={example.file} example={example} />)}
  </div>;
  return <CodeWindow example={examples[index]}>
    {examples.length > 1 ? <div className="fw-files" role="group" aria-label={lang ? 'コード例' : '코드 예제'}>
      {examples.map((example, i) => <button type="button" key={example.file} aria-pressed={index === i} onClick={() => setIndex(i)}>{example.file}</button>)}
    </div> : undefined}
  </CodeWindow>;
}
