import React, {useId, useState} from 'react';
import type {Copy} from './content';
import styles from './styles.module.css';

export function Faq({questions, local}: {questions: {q: Copy; a: Copy}[]; local: (copy: Copy) => string}) {
  const [open, setOpen] = useState<number>();
  const id = useId();
  return <div className={styles.faq}>{questions.map(({q, a}, i) => {
    const expanded = open === i;
    const answerId = `${id}-answer-${i}`;
    return <div className={styles.question} key={answerId}>
      <button type="button" aria-expanded={expanded} aria-controls={answerId} onClick={() => setOpen(expanded ? undefined : i)}>
        {local(q)}<span className={styles.chevron} aria-hidden="true"/>
      </button>
      <div className={styles.answer} id={answerId} inert={!expanded}>
        <div><p>{local(a)}</p></div>
      </div>
    </div>;
  })}</div>;
}
