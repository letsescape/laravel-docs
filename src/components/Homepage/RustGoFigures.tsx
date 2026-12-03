import React, {useEffect, useId, useRef} from 'react';
import './rust-go-figures.css';

type Faces = {top: string; side: string; front: string};
type BlockProps = {x: number; y: number; width: number; height: number; faces: Faces};

function Block({x, y, width, height, faces}: BlockProps) {
  const right = x + width;
  const bottom = y + height;
  const dx = height * .45;
  const roof = y - height * .35;
  return <>
    <polygon fill={faces.side} points={`${right},${y} ${right + dx},${roof} ${right + dx},${bottom + roof - y} ${right},${bottom}`} />
    <polygon fill={faces.top} points={`${x},${y} ${x + dx},${roof} ${right + dx},${roof} ${right},${y}`} />
    <rect fill={faces.front} x={x} y={y} width={width} height={height} />
  </>;
}

export function FaceGrain({id}: {id: string}) {
  return <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves={2} stitchTiles="stitch" />
    <feColorMatrix type="saturate" values="0" result="grain" />
    <feComposite in="SourceGraphic" in2="grain" operator="arithmetic" k2="1" k3=".6" k4="-.3" />
    <feComposite in2="SourceGraphic" operator="in" />
  </filter>;
}

function IronLattice() {
  const id = useId();
  const ties: React.ReactNode[] = [];
  const cubes: React.ReactNode[] = [];
  const pins: React.ReactNode[] = [];

  for (const back of [true, false]) {
    const size = back ? 14 : 18;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 6; col++) {
        const x = (back ? 82 : 62) + col * 48;
        const y = (back ? 51 : 63) + row * 44;
        const cx = x + size / 2;
        const cy = y + size / 2;
        const key = `${back}-${row}-${col}`;
        const last = col === 5 ? 'rg-last-column' : undefined;
        const delay = (row + col + (back ? 1 : 0)) * 110;
        ties.push(<g key={key} className={last} stroke={back ? '#2a2a28' : '#3f3e3b'} strokeWidth="1.25">
          {col < 5 && <line className={col === 4 ? 'rg-last-column' : undefined} x1={cx} y1={cy} x2={cx + 48} y2={cy} />}
          {row < 2 && <line x1={cx} y1={cy} x2={cx} y2={cy + 44} />}
          {!back && <line x1={cx} y1={cy} x2={cx + 18} y2={cy - 14} />}
        </g>);
        const geometry = {x, y, width: size, height: size};
        cubes.push(<g key={key} className={last} opacity={back ? .55 : 1}>
          <g filter={`url(#${id}-grain)`}><Block {...geometry} faces={{top: '#7c7b74', side: '#222221', front: `url(#${id}-iron)`}} /></g>
          <path d={`M${x} ${y}h${size}l${size * .45} ${-size * .35}`} stroke="#eeeeec" strokeOpacity=".5" strokeWidth=".75" fill="none" />
          <g className="rg-oxide" style={{transitionDelay: `${delay + 250}ms`}}>
            <Block {...geometry} faces={{top: '#3b3a37', side: '#111110', front: `url(#${id}-oxide)`}} />
          </g>
        </g>);
        if (!back && row < 2 && col < 5) {
          const style = {'--rg-pin-x': col < 3 ? '-140px' : '140px', '--rg-pin-y': row ? '60px' : '-60px', transitionDelay: `${delay}ms`} as React.CSSProperties;
          pins.push(<g key={key} className={`rg-pin${col === 4 ? ' rg-last-column' : ''}`} style={style}>
            <Block x={x + 29.5} y={y + 27.5} width={7} height={7} faces={{top: '#eeeeec', side: '#6f6d66', front: '#b5b3ad'}} />
          </g>);
        }
      }
    }
  }
  return <svg viewBox="0 0 400 216" className="rg-lattice" aria-hidden="true">
    <defs>
      <FaceGrain id={`${id}-grain`} />
      <linearGradient id={`${id}-iron`} x2="1" y2="1"><stop stopColor="#62605b" /><stop offset="1" stopColor="#2a2a28" /></linearGradient>
      <linearGradient id={`${id}-oxide`} x2="1" y2="1"><stop stopColor="#31312e" /><stop offset="1" stopColor="#191918" /></linearGradient>
    </defs>
    <g className="rg-lattice-grid">{ties}{cubes}{pins}</g>
  </svg>;
}

// Each row is a queue of jobs. An entry specifies its start and running time.
const jobRows: [number, number][][] = [
  [[4, 38], [79, 13], [114, 30], [183, 21], [226, 30], [308, 19]],
  [[13, 26], [92, 20], [123, 33], [200, 23], [246, 21], [312, 23]],
  [],
  [[16, 21], [74, 16]],
  [[24, 29], [95, 13]],
  [[10, 27], [74, 15]],
  [[35, 32], [117, 17], [152, 33], [247, 16], [284, 24], [356, 15]],
];
const selectedJobs = [[130, 126, 30], [280, 126, 30], [172, 162, 16], [226, 162, 22],
  [172, 198, 16], [246, 198, 20], [172, 234, 16], [208, 234, 22]];

function QueueDiagram() {
  const id = useId();
  const strip = useRef<SVGGElement>(null);
  useEffect(() => {
    const track = strip.current;
    const link = track?.closest('a');
    if (!track || !link) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let position = 0;
    let speed = 0;
    let target = 0;
    let frame = 0;
    let previous = 0;
    const advance = (time: number) => {
      const seconds = Math.min((time - previous) / 1000, .05);
      previous = time;
      speed += (target - speed) * (1 - Math.exp(-seconds * 4));
      position = (position + speed * seconds) % 400;
      track.setAttribute('transform', `translate(${-position} 0)`);
      frame = target || speed > .1 ? requestAnimationFrame(advance) : 0;
    };
    const update = () => {
      target = link.matches(':hover, :focus-visible') && !reduced.matches ? 44 : 0;
      if (reduced.matches) {
        speed = 0;
        cancelAnimationFrame(frame);
        frame = 0;
      } else if (target && !frame) {
        previous = performance.now();
        frame = requestAnimationFrame(advance);
      }
    };
    const events = ['pointerenter', 'pointerleave', 'focus', 'blur'];
    events.forEach(event => link.addEventListener(event, update));
    reduced.addEventListener('change', update);
    update();
    return () => {
      events.forEach(event => link.removeEventListener(event, update));
      reduced.removeEventListener('change', update);
      cancelAnimationFrame(frame);
    };
  }, []);
  const job = (x: number, y: number, width: number, selected = false) => <g key={`${x}-${y}`} filter={`url(#${id}-grain)`}>
    <Block x={x} y={y} width={width} height={10} faces={selected
      ? {front: `url(#${id}-picked)`, top: '#fff', side: '#b8b98a'}
      : {front: `url(#${id}-normal)`, top: '#646944', side: '#2d2f1c'}} />
    <path fill="none" d={`M${x} ${y}h${width}l4.5 -3.5`} stroke={selected ? '#fff' : '#c6c9b5'} strokeOpacity=".5" strokeWidth=".75" />
  </g>;
  return <svg className="rg-queues" viewBox="0 0 400 330" aria-hidden="true">
    <defs>
      <FaceGrain id={`${id}-grain`} />
      <linearGradient id={`${id}-normal`} x2="1" y2="1"><stop stopColor="#545934" /><stop offset="1" stopColor="#3a3d24" /></linearGradient>
      <linearGradient id={`${id}-picked`} x2="1" y2="1"><stop stopColor="#f8f8ef" /><stop offset="1" stopColor="#d9d9bd" /></linearGradient>
      <g id={`${id}-tile`}>
        {Array.from({length: 8}, (_, index) => <path key={index} d={`M0 ${39 + index * 36}h400`} fill="none" stroke="white" strokeOpacity=".2" />)}
        {jobRows.map((row, i) => <g key={i}>{row.map(([x, width], j) => <React.Fragment key={x}>
          {j % 2 === 0 && row[j + 1] && <path d={`M${x + width} ${59 + 36 * i}H${row[j + 1][0]}`} stroke="#373a22" />}
          {job(x, 54 + 36 * i, width)}
        </React.Fragment>)}</g>)}
        <g fill="none" stroke="#e4e3c8" strokeWidth="1.25">
          <path d="M160 131h120 M182.5 131v108" strokeDasharray="3 2" />
          <path d="M188 167h38 M188 203h58 M188 239h20" />
        </g>
        {selectedJobs.map(([x, y, width]) => job(x, y, width, true))}
      </g>
    </defs>
    <g ref={strip}>{[-400, 0, 400, 800].map(x => <use key={x} href={`#${id}-tile`} x={x} />)}</g>
  </svg>;
}

export default function RustGoFigures({product}: {product: 'rust' | 'go'}) {
  return product === 'rust' ? <IronLattice /> : <QueueDiagram />;
}
