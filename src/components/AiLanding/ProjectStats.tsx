import React, {useEffect, useRef, useState, type CSSProperties} from 'react';
import styles from './styles.module.css';

export function ProjectStats({labels, values}: {labels: string[]; values: string[]}) {
  const ref = useRef<HTMLDListElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <dl className={styles.stats} ref={ref} data-visible={visible}>{values.map((value, i) =>
    <div key={labels[i]}><dt>{labels[i]}</dt><dd>
      <span className={styles.visuallyHidden}>{value}</span>
      <span className={styles.digits} aria-hidden="true">{Array.from(value).map((character, j) => /\d/.test(character)
        ? <span className={styles.digit} key={j}><span style={{'--digit-offset': `-${10 + Number(character)}em`, '--digit-delay': `${j * 36}ms`} as CSSProperties}>
            {Array.from('01234567890123456789').map((n, k) => <span key={k}>{n}</span>)}
          </span></span>
        : <span key={j}>{character}</span>)}</span>
    </dd></div>)}</dl>;
}
