import type {PaintFrame} from './native-art';

export function createAsciiRenderer(product: 'php' | 'inertia', width: number, height: number, logo: HTMLImageElement): PaintFrame {
  // Sample the logo once at terminal-cell resolution. The same grid carries the moving background.
  const pitchX = width < 600 ? 5 : 8;
  const pitchY = pitchX * 1.65;
  const columns = Math.ceil(width / pitchX);
  const rows = Math.ceil(height / pitchY);
  const mask = document.createElement('canvas');
  mask.width = columns;
  mask.height = rows;
  const g = mask.getContext('2d')!;
  const markHeight = height * .66;
  const markWidth = markHeight * (product === 'inertia' ? 1.55 : 1);
  g.scale(1 / pitchX, 1 / pitchY);
  g.translate((width - markWidth) / 2, (height - markHeight) / 2);
  if (product === 'php' && logo.complete && logo.naturalWidth) {
    g.drawImage(logo, 0, 0, markWidth, markHeight);
  } else if (product === 'inertia') {
    g.scale(markWidth / 100, markHeight / 64);
    for (const x of [0, 45]) {
      g.beginPath();
      g.moveTo(x, 0); g.lineTo(x + 27, 0); g.lineTo(x + 55, 32);
      g.lineTo(x + 27, 64); g.lineTo(x, 64); g.lineTo(x + 28, 32);
      g.closePath(); g.fill();
    }
  }
  const pixels = g.getImageData(0, 0, columns, rows).data;
  const phrase = product === 'php' ? 'laravel-new-example-app-' : 'inertia-laravel-composer-require-';
  const dots = '  .·:-+=';
  return (ctx, w, h, time, pointer) => {
    ctx.fillStyle = '#24221d'; ctx.fillRect(0, 0, w, h);
    ctx.font = (pitchY * .83) + 'px monospace';
    ctx.textBaseline = 'middle';
    for (let row = 0; row < rows; row++) {
      const y = (row + .5) * pitchY;
      const swell = Math.sin(row * .27 + time * .65) * .76;
      for (let col = 0; col < columns; col++) {
        const x = col * pitchX;
        const opacity = pixels[(row * columns + col) * 4 + 3] / 255;
        const wave = (1 + Math.sin(col * .067 + swell + time * .5) * Math.cos(row * .18 - time * .28)) / 2;
        let glyph: string;
        if (opacity > .08) {
          glyph = phrase[(col + row * 2 + Math.floor(time * 3)) % phrase.length];
          ctx.fillStyle = wave > .65 || opacity > .8 ? '#d2d0c1' : '#a39f92';
        } else {
          glyph = dots[Math.floor(wave * (dots.length - 1))];
          if (glyph === ' ') continue;
          ctx.fillStyle = wave > .7 ? '#646057' : '#403d36';
        }
        const dx = pointer ? x - pointer[0] : 0;
        const dy = pointer ? y - pointer[1] : 0;
        const distance = pointer ? Math.hypot(dx, dy) : Infinity;
        const push = Math.max(0, 1 - distance / 94) ** 2 * 21;
        ctx.fillText(glyph, x + (dx / (distance || 1)) * push, y + (dy / (distance || 1)) * push);
      }
    }
  };
}
