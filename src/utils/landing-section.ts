export function observeLandingSections(
  ids: string[],
  threshold: (first: HTMLElement) => number,
  onUpdate: (id: string) => void,
) {
  const sections = ids.map(id => document.getElementById(id)).filter(section => section !== null);
  if (!sections.length) return;
  let frame = 0;
  function update() {
    frame = 0;
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1) {
      // 화면 하단에서는 여러 앵커의 스크롤 위치가 같을 수 있다.
      const target = sections.find(section => section.id === window.location.hash.slice(1));
      const aligned = target && target.getBoundingClientRect().top >= Number.parseFloat(getComputedStyle(target).scrollMarginTop) - 1;
      onUpdate(aligned ? target.id : sections.at(-1)!.id);
      return;
    }
    const top = threshold(sections[0]);
    let current = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top > top) break;
      current = section;
    }
    onUpdate(current.id);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  update();
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', schedule);
  window.addEventListener('hashchange', schedule);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    window.removeEventListener('hashchange', schedule);
  };
}
