import React, {useId, useRef, type KeyboardEvent} from 'react';
import Link from '@docusaurus/Link';

export type NavLink = {
  label: string;
  href: string;
  lang?: string;
};

export const frameworkLinks: NavLink[] = [
  {label: 'Laravel Rust', href: '/rust/'},
  {label: 'Laravel Go', href: '/go/'},
  {label: 'Laravel PHP', href: '/php/'},
  {label: 'Inertia', href: '/inertia/'},
];

export function SiteLink({link, className, onClick}: {
  link: NavLink;
  className?: string;
  onClick?: () => void;
}) {
  if (link.href.startsWith('https://')) {
    return <a href={link.href} className={className} onClick={onClick}>{link.label}</a>;
  }
  return <Link to={link.href} className={className} onClick={onClick}>{link.label}</Link>;
}

type DropdownProps = {
  label: string;
  links: NavLink[];
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  mobile?: boolean;
  locale?: boolean;
};

export default function NavbarDropdowns({label, links, open, onToggle, onClose, mobile = false, locale = false}: DropdownProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLUListElement>(null);
  const focusOnOpen = useRef<'first' | 'last' | undefined>(undefined);

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      button.current?.focus();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!open) {
      focusOnOpen.current = event.key === 'ArrowDown' ? 'first' : 'last';
      onToggle();
      return;
    }
    const items = Array.from(panel.current?.querySelectorAll('a') ?? []);
    const target = items.indexOf(document.activeElement as HTMLAnchorElement);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    items[(target < 0 ? (step > 0 ? 0 : items.length - 1) : (target + step + items.length) % items.length)]?.focus();
  }

  return (
    <div className={mobile ? 'site-mobile-group' : 'site-nav-group'} onKeyDown={handleKey}
      onBlur={event => { if (!mobile && !event.currentTarget.contains(event.relatedTarget as Node)) onClose(); }}>
      <button type="button" className={locale ? 'site-nav-locale site-nav-trigger' : 'site-nav-trigger'} aria-controls={open ? id : undefined} aria-expanded={open}
        onClick={onToggle} ref={button}>
        {locale && !mobile && <svg className="site-nav-language-icon" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" />
        </svg>}
        <span className="site-nav-label">{label}</span><span aria-hidden="true" className="site-nav-chevron" />
      </button>
      {open && <ul id={id} className="site-nav-panel" ref={node => {
        panel.current = node;
        if (node && focusOnOpen.current) {
          node.querySelector<HTMLAnchorElement>(`li:${focusOnOpen.current}-child a`)?.focus();
          focusOnOpen.current = undefined;
        }
      }}>
        {links.map(link => <li key={link.href}>
          {locale ? <a href={link.href} lang={link.lang} hrefLang={link.lang}>{link.label}</a> : <SiteLink link={link} onClick={onClose} />}
        </li>)}
      </ul>}
    </div>
  );
}
