import React, {useEffect, useRef, useState, type MouseEvent} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useIsBrowser from '@docusaurus/useIsBrowser';
import styles from './styles.module.css';

export default function CopyMarkdown({href}: {href: string}) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const japanese = currentLocale === 'ja';
  const isBrowser = useIsBrowser();
  const [copied, setCopied] = useState(0);
  const request = useRef(0);
  useEffect(() => () => {
    request.current += 1;
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timeout = window.setTimeout(() => setCopied(0), 2000);
    return () => window.clearTimeout(timeout);
  }, [copied]);

  if (!isBrowser || !navigator.clipboard) {
    return <a href={href} className={styles.copy}>{japanese ? 'Markdown を開く' : 'Markdown 열기'}</a>;
  }

  async function copy(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const current = ++request.current;
    try {
      const contents = fetch(href).then(async (response) => {
        if (!response.ok) throw new Error('Markdown unavailable');
        return response.text();
      });
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({
          'text/plain': contents.then((text) => new Blob([text], {type: 'text/plain'})),
        })]);
      } else {
        const text = await contents;
        if (current !== request.current) return;
        await navigator.clipboard.writeText(text);
      }
      if (current === request.current) setCopied(current);
    } catch {
      if (current === request.current) window.location.assign(href);
    }
  }

  return (
    <a href={href} className={styles.copy} onClick={copy}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="3" y="9" width="12" height="12" />
        <path d="M9 9V3h12v12h-6" />
      </svg>
      <span aria-live="polite">{copied ? (japanese ? 'コピーしました' : '복사했습니다') :
        (japanese ? 'Markdown をコピー' : 'Markdown 복사')}</span>
    </a>
  );
}
