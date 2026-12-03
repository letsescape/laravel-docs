import React, {useEffect, useRef} from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';
import type {ProductId} from './types';
import {createAsciiRenderer} from './ascii-art';
import {drawGoTrace, createRustRenderer, type PaintFrame} from './native-art';
import './artwork.css';

export default function Artwork({product}: {product: ProductId}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const logoUrl = useBaseUrl('/img/logo.svg');

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const logo = new Image();
    let visible = false;
    let frame = 0;
    let width = 0;
    let height = 0;
    let elapsed = 0;
    let previous = 0;
    let pointer: [number, number] | null = null;
    let paint: PaintFrame = () => {};

    function render() {
      paint(ctx!, width, height, reducedMotion.matches ? 0 : elapsed / 1000,
        reducedMotion.matches ? null : pointer);
    }
    function tick(now: number) {
      if (!previous || now - previous >= 1000 / 24) {
        elapsed += previous ? Math.min(now - previous, 100) : 0;
        previous = now;
        render();
      }
      frame = requestAnimationFrame(tick);
    }
    function resume() {
      cancelAnimationFrame(frame);
      previous = 0;
      if (!visible || document.hidden) return;
      if (reducedMotion.matches) render();
      else frame = requestAnimationFrame(tick);
    }
    function resize() {
      width = canvas!.clientWidth;
      height = canvas!.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(width * scale);
      canvas!.height = Math.round(height * scale);
      ctx!.setTransform(scale, 0, 0, scale, 0, 0);
      paint = product === 'rust' ? createRustRenderer(width, height, scale)
        : product === 'go' ? drawGoTrace : createAsciiRenderer(product, width, height, logo);
      render();
    }
    function point(event: PointerEvent) {
      const box = canvas!.getBoundingClientRect();
      pointer = [event.clientX - box.left, event.clientY - box.top];
    }
    function clearPointer() { pointer = null; }

    const sizeObserver = new ResizeObserver(resize);
    const viewObserver = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; resume(); });
    sizeObserver.observe(canvas);
    viewObserver.observe(canvas);
    if (product === 'php') {
      logo.onload = resize;
      logo.src = logoUrl;
    }
    canvas.addEventListener('pointermove', point);
    canvas.addEventListener('pointerleave', clearPointer);
    document.addEventListener('visibilitychange', resume);
    reducedMotion.addEventListener('change', resume);
    resize();
    return () => {
      logo.onload = null;
      sizeObserver.disconnect();
      viewObserver.disconnect();
      document.removeEventListener('visibilitychange', resume);
      reducedMotion.removeEventListener('change', resume);
      canvas.removeEventListener('pointermove', point);
      canvas.removeEventListener('pointerleave', clearPointer);
      cancelAnimationFrame(frame);
    };
  }, [product, logoUrl]);

  return <div className={'fw-art fw-art-' + product} aria-hidden="true">
    <canvas ref={ref} />
    {product === 'go' && <div className="fw-trace-key">
      <span>running</span><span>IO wait</span><span>task.Run</span><span>fork / join</span><span>r.Background</span>
    </div>}
  </div>;
}
