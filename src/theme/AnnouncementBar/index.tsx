import React, {useEffect, useState, type ReactNode} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useIsBrowser from '@docusaurus/useIsBrowser';
import {useStorageSlot} from '@docusaurus/theme-common';
import {DISMISSAL_ATTRIBUTE, DISMISSAL_STORAGE_KEY} from './constants';
import {announcement} from './config';
import styles from './styles.module.css';

export default function AnnouncementBar(): ReactNode {
  return announcement.enabled ? <Notice /> : null;
}

function Notice(): ReactNode {
  const {i18n} = useDocusaurusContext();
  const text = announcement.locales[i18n.currentLocale] ?? announcement.locales.ko;
  const Message = announcement.href ? 'a' : 'span';
  const isBrowser = useIsBrowser();
  const [storedDismissal, storage] = useStorageSlot(DISMISSAL_STORAGE_KEY, {
    persistence: 'localStorage',
  });
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    if (isBrowser) document.documentElement.removeAttribute(DISMISSAL_ATTRIBUTE);
  }, [isBrowser]);

  function dismiss() {
    setIsDismissed(true);
    storage.set('true');
  }

  if (isDismissed || storedDismissal === 'true') return null;

  return (
    <aside
      className={`theme-announcement-bar ${styles.notice}`}
      data-variant={announcement.variant}
      aria-label={text.label}>
      <div className={styles.content}>
        <Message className={styles.message} href={announcement.href}>
          <span aria-hidden="true">{announcement.variant === 'warning' ? '⚠' : 'ℹ'}</span>
          {text.message}
        </Message>
        {announcement.href && text.linkText && (
          <a className={styles.link} href={announcement.href}>
            {text.linkText}
          </a>
        )}
      </div>
      <div className={styles.actions}>
        {announcement.github && (
          <a
            className={styles.githubLink}
            href={announcement.github.href}
            aria-label={announcement.github.label}>
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              focusable="false">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
            </svg>
          </a>
        )}
        <button
          type="button"
          className={styles.close}
          onClick={dismiss}
          aria-label={text.dismissLabel}>
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">
            <path d="m6 6 8 8M14 6l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </aside>
  );
}
