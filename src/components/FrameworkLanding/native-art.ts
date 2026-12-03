export type PaintFrame = (ctx: CanvasRenderingContext2D, width: number, height: number, seconds: number, pointer: [number, number] | null) => void;
type Point = [number, number];

function polygon(ctx: CanvasRenderingContext2D, fill: string | CanvasGradient, points: Point[]) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// A board-space grid keeps components, traces and traveling signals on the same isometric plane.
function project(x: number, y: number, z = 0): Point {
  return [550 + (x - y) * .85, 236 + (x + y) * .49 - z];
}

function block(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, depth: number, base: number, top: number, colors: string[]) {
  const a = project(x, y, top);
  const b = project(x + width, y, top);
  const c = project(x + width, y + depth, top);
  const d = project(x, y + depth, top);
  const lit = ctx.createLinearGradient(a[0], a[1], c[0], c[1]);
  lit.addColorStop(0, colors[0]);
  lit.addColorStop(1, colors[2]);
  polygon(ctx, colors[1], [b, c, project(x + width, y + depth, base), project(x + width, y, base)]);
  polygon(ctx, colors[2], [c, d, project(x, y + depth, base), project(x + width, y + depth, base)]);
  polygon(ctx, lit, [a, b, c, d]);
}

const chips = [
  {x: -255, y: -250, size: 100, kind: 'flat'},
  {x: -230, y: -60, size: 110, kind: 'fins'},
  {x: -180, y: 150, size: 110, kind: 'strip'},
  {x: 72, y: -240, size: 105, kind: 'socket'},
  {x: -44, y: -44, size: 88, kind: 'processor'},
  {x: 95, y: -40, size: 92, kind: 'flat'},
  {x: 80, y: 150, size: 96, kind: 'drum'},
  {x: 222, y: 27, size: 66, kind: 'tower'},
  {x: 225, y: -187, size: 100, kind: 'flat'},
].sort((a, b) => a.x + a.y - b.x - b.y);

// Static board layers are rasterized on resize. Only the pin signals move each frame.
export function createRustRenderer(width: number, height: number, ratio: number): PaintFrame {
  const scale = Math.min(width / 1010, height / 440);
  const xOrigin = (width - 1100 * scale) / 2;
  const yOrigin = (height - 440 * scale) / 2;
  function layer(draw: (g: CanvasRenderingContext2D) => void) {
    const image = document.createElement('canvas');
    image.width = Math.round(width * ratio);
    image.height = Math.round(height * ratio);
    const g = image.getContext('2d')!;
    g.scale(ratio, ratio);
    g.translate(xOrigin, yOrigin);
    g.scale(scale, scale);
    draw(g);
    return image;
  }
  const board = layer(g => {
    g.strokeStyle = '#25231f';
    g.lineWidth = .65;
    g.beginPath();
    for (let pos = -650; pos < 650; pos += 21) {
      g.moveTo(...project(pos, -650));
      g.lineTo(...project(pos, 650));
      g.moveTo(...project(-650, pos));
      g.lineTo(...project(650, pos));
    }
    g.stroke();
  });
  const paths: Point[][] = [];
  // Orthogonal paths in board space become diagonal printed-circuit traces.
  chips.forEach(({x, y, size, kind}) => {
    if (kind === 'processor') return;
    for (let lane = 0; lane < 4; lane++) {
      const pinY = y + size * .3 + lane * 5;
      const busX = (x + size / 2) * .5 + lane * 5;
      paths.push([project(x + size / 2, pinY), project(busX, pinY), project(busX, lane * 5), project(lane * 5, lane * 5)]);
    }
  });
  const traces = layer(g => {
    g.lineWidth = 1;
    g.strokeStyle = '#494036';
    for (const points of paths) {
      g.beginPath();
      points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
      g.stroke();
    }
  });
  const cases = layer(g => {
    chips.forEach(({x, y, size, kind}) => {
      const dark = ['#4a4945', '#181817', '#282725'];
      block(g, x, y, size, size, 0, 11, dark);
      if (kind === 'processor') {
        block(g, x + 9, y + 9, size - 18, size - 18, 11, 49, ['#ff643b', '#9b2b14', '#bd3717']);
      } else if (kind === 'fins' || kind === 'strip') {
        const count = kind === 'fins' ? 3 : 1;
        for (let j = 0; j < count; j++) {
          const inset = count === 1 ? 34 : 15 + j * 24;
          block(g, x + 14, y + inset, size - 28, count === 1 ? 30 : 14, 11, 20, dark);
        }
      } else if (kind === 'socket' || kind === 'drum') {
        const radius = kind === 'drum' ? 25 : 32;
        const [cx, cy] = project(x + size / 2, y + size / 2, 11);
        const elevation = kind === 'drum' ? 29 : 10;
        const side = g.createLinearGradient(cx - radius, cy, cx + radius, cy);
        side.addColorStop(0, '#42413e');
        side.addColorStop(1, '#21201f');
        for (let z = 0; z <= elevation; z++) {
          g.beginPath();
          g.ellipse(cx, cy - z, radius, radius * .53, 0, 0, Math.PI * 2);
          g.fillStyle = z === elevation ? '#55544f' : side;
          g.fill();
        }
        if (kind === 'socket') {
          g.beginPath();
          g.ellipse(cx, cy - elevation, radius * .62, radius * .32, 0, 0, Math.PI * 2);
          g.fillStyle = '#111110';
          g.fill();
        }
      } else if (kind === 'tower') {
        block(g, x + 13, y + 13, size - 26, size - 26, 11, 70, dark);
      } else {
        block(g, x + 8, y + 8, size - 16, size - 16, 11, 18, dark);
      }
    });
  });
  return (g, w, h, t) => {
    g.fillStyle = '#0d0d0c';
    g.fillRect(0, 0, w, h);
    g.drawImage(board, 0, 0, w, h);
    g.drawImage(traces, 0, 0, w, h);
    g.save();
    g.translate(xOrigin, yOrigin);
    g.scale(scale, scale);
    for (let i = 0; i < paths.length; i += 2) {
      const points = paths[i];
      const phase = (t * .31 + i * .319) % 1;
      const at = phase * (points.length - 1);
      const j = Math.floor(at);
      const [x, y] = points[j],
        [nextX, nextY] = points[j + 1];
      const f = at - j;
      g.fillStyle = i % 3 === 0 ? '#eb6f3b' : '#9a846b';
      g.beginPath();
      g.arc(x + (nextX - x) * f, y + (nextY - y) * f, 1.7, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    g.drawImage(cases, 0, 0, w, h);
    const shade = g.createRadialGradient(w * .5, h * .5, Math.min(w, h) * .22, w * .5, h * .5, Math.max(w * .5, h * .7));
    shade.addColorStop(0, 'rgba(10,10,9,0)');
    shade.addColorStop(1, '#0c0c0b');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
  };
}
const functions = ['posts.Index', 'db.Query', 'auth.Session', 'notify.Send', 'task.Run', 'cache.Get', 'r.Background'];
export const drawGoTrace: PaintFrame = (g, w, h, t) => {
  const edge = w * .685,
    heading = Math.min(32, h * .14);
  const laneHeight = Math.max(17, Math.min(33, h / 13));
  const laneCount = Math.max(3, Math.floor((h - heading) / laneHeight));
  const unit = Math.min(50, Math.max(16, w / 23));
  g.fillStyle = '#878c50';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#747a46';
  g.fillRect(edge, 0, w - edge, h);
  g.font = Math.max(8, Math.min(12, w * .012)) + 'px monospace';
  g.textBaseline = 'middle';
  g.fillStyle = '#edeecf';
  g.fillText('goroutines', edge + 9, heading / 2);
  if (w > 540) g.fillText('served ' + Math.floor(1920434 + t * 84).toLocaleString('en-US'), w - Math.min(135, w * .15), heading / 2);
  g.strokeStyle = '#a6aa70';
  g.lineWidth = .7;
  g.beginPath();
  g.moveTo(edge, 0);
  g.lineTo(edge, h);
  g.moveTo(0, heading);
  g.lineTo(w, heading);
  g.stroke();
  const windowEnd = t * 1.8;
  const windowStart = windowEnd - edge / unit;
  g.save();
  g.beginPath();
  g.rect(0, heading, edge, h - heading);
  g.clip();
  for (let lane = 0; lane < laneCount; lane++) {
    const y = heading + laneHeight * (lane + .5);
    g.strokeStyle = '#a3a86d';
    g.beginPath();
    g.moveTo(0, y + laneHeight * .45);
    g.lineTo(edge, y + laneHeight * .45);
    g.stroke();
    const offset = lane * 2.67,
      period = 4.6 + lane % 4 * .55;
    const first = Math.floor((windowStart - offset) / period);
    for (let job = first; job * period + offset <= windowEnd; job++) {
      const start = (job * period + offset - windowStart) * unit;
      const wait = (1.35 + Math.abs(Math.sin(job * 29 + lane))) * unit;
      const task = (lane % 5 === 2 || lane % 5 === 3) && Math.abs(job) % 3 === 0;
      const cell = unit * .37;
      g.strokeStyle = task ? '#eeeec9' : '#505430';
      g.lineWidth = 1.4;
      g.setLineDash([]);
      g.beginPath();
      g.moveTo(start, y);
      g.lineTo(start + wait, y);
      g.stroke();
      for (const x of [start, start + wait]) {
        g.fillStyle = task ? '#eeefd1' : '#454929';
        g.fillRect(x, y - 3, cell, 7);
        polygon(g, task ? '#f6f6e1' : '#676d3d', [[x, y - 3], [x + 4, y - 7], [x + cell + 4, y - 7], [x + cell, y - 3]]);
        polygon(g, task ? '#bec49a' : '#393c21', [[x + cell, y - 3], [x + cell + 4, y - 7], [x + cell + 4, y], [x + cell, y + 4]]);
      }
      if (task && lane % 5 === 2) {
        g.setLineDash([2, 3]);
        g.beginPath();
        g.moveTo(start + cell, y);
        g.lineTo(start + cell, y + laneHeight);
        g.lineTo(start + cell * 2, y + laneHeight);
        g.stroke();
        g.setLineDash([]);
      }
    }
  }
  g.restore();
  g.fillStyle = '#e3e7bf';
  for (let i = 0; i < laneCount; i++) {
    const age = (t + i * .93) % 4.25;
    if (age > 2.55) continue;
    g.globalAlpha = Math.min(1, .35 + age);
    const tick = Math.floor((t + i * .93) / 4.25);
    g.fillText('g' + (429 + (i * 37 + tick * 11) % 6000) + '  ' + functions[(i + tick) % functions.length], edge + 10, heading + laneHeight * (i + .5), w - edge - 15);
  }
  g.globalAlpha = 1;
  const fade = g.createLinearGradient(0, 0, edge * .13, 0);
  fade.addColorStop(0, '#878c50');
  fade.addColorStop(1, 'rgba(135,140,80,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, edge * .13, h);
};
