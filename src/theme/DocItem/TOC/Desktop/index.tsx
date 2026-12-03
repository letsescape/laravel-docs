import React, {type ReactNode, useEffect, useRef} from 'react';
import {useDoc} from '@docusaurus/plugin-content-docs/client';
import {ThemeClassNames} from '@docusaurus/theme-common';
import TOCItems from '@theme/TOCItems';

export default function DocItemTOCDesktop(): ReactNode {
  const {toc, frontMatter} = useDoc();
  const outlineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outline = outlineRef.current;
    if (!outline) return;

    const sections = Array.from(outline.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')).flatMap(link => {
      const heading = document.getElementById(link.getAttribute('href')!.slice(1));
      return heading ? [{heading, link}] : [];
    });
    let current: HTMLAnchorElement | undefined;
    let previousScroll = 0;
    let ignoreScrollUntil = 0;

    function select(link?: HTMLAnchorElement) {
      current?.removeAttribute('aria-current');
      link?.setAttribute('aria-current', 'location');
      current = link;
    }

    function selectFragment(link: HTMLAnchorElement) {
      select(link);
      // Keep the user's selection while the browser jumps to the fragment.
      ignoreScrollUntil = performance.now() + 100;
    }

    function onClick(event: MouseEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (link) selectFragment(link);
    }

    const initial = sections.find(({link}) => link.hash === window.location.hash);
    if (initial) selectFragment(initial.link);

    const observer = new IntersectionObserver(entries => {
      if (performance.now() < ignoreScrollUntil) return;
      const down = window.scrollY > previousScroll;
      previousScroll = window.scrollY;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const index = sections.findIndex(({heading}) => heading === entry.target);
        select(sections[down ? index : Math.max(0, index - 1)].link);
      }
    }, {rootMargin: '0px 0px -80% 0px'});
    sections.forEach(({heading}) => observer.observe(heading));
    outline.addEventListener('click', onClick);
    return () => {
      observer.disconnect();
      outline.removeEventListener('click', onClick);
      select();
    };
  }, [toc]);

  return (
    <div className={ThemeClassNames.docs.docTocDesktop} ref={outlineRef}>
      <TOCItems
        toc={toc}
        minHeadingLevel={frontMatter.toc_min_heading_level}
        maxHeadingLevel={frontMatter.toc_max_heading_level}
      />
    </div>
  );
}
