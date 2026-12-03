import React, {useId} from 'react';

export {ProductFigure, ProductGlobe, type Product} from './ProductIllustrations';

const cloudFigures = [
  ['pr-142', '.LARAVEL.CLOUD', 'PREVIEW'], ['1× → 10×', 'REPLICAS', 'FOLLOWS TRAFFIC'],
  ['~500ms', 'FROM ASLEEP', 'TO SERVING'], ['62 GiB', 'OF 100 GIB', 'UPSIZED AUTOMATICALLY'],
  ['6 workers', 'SCALED TO', 'THE BACKLOG'], ['42ms', 'P95 LATENCY', 'LOGS BUILT IN'],
];

const bars = [24, 52, 76, 104, 71, 44];

function ChartMarks({index}: {index: number}) {
  switch (index) {
    case 0:
      return <g fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M25 151H357M80 151C125 151 145 120 191 120H357" />
        <circle cx="191" cy="120" r="4" fill="currentColor" stroke="none" />
      </g>;
    case 1:
      return <path fill="#0057ff" d="M25 215v-24h48v-24h47v-23h47v-33h48v33h47v23h47v24h48v24z" />;
    case 2:
      return <>
        <path d="M301 88v127" fill="none" stroke="currentColor" strokeDasharray="3 3" opacity=".5" />
        <path d="M25 200h238c27 0 9-104 38-104h56" stroke="#0057ff" fill="none" strokeWidth="3" />
      </>;
    case 3:
      return <>
        <rect x="53" y="144" width="276" height="22" fill="#fff" opacity=".22" />
        <rect x="53" y="144" width="171" height="22" fill="#0057ff" />
      </>;
    case 4:
      return <>{bars.map((height, i) => <rect key={i} x={39 + i * 55} y={215 - height} width="28" height={height} fill="currentColor" />)}</>;
    default:
      return <path d="M25 158l28-5 27 4 28-9 28 5 27-52 28 47 28 10 27-5 28 5 27-2 28 4 28-2" fill="none" stroke="#0057ff" strokeWidth="2" />;
  }
}

export function CloudFigure({index}: {index: number}) {
  const [value, unit, caption] = cloudFigures[index];
  return (
    <svg className={`cloud-figure cloud-figure--${index}`} aria-hidden="true" viewBox="0 0 382 240">
      <g stroke="currentColor" strokeOpacity=".32" strokeWidth=".75" fill="none">
        <rect x="25" y="25" width="332" height="190" />
        <path d="M25 88h332M25 120h332M25 152h332M25 184h332M81 88v127m55-127v127m55-127v127m55-127v127m55-127v127" />
      </g>
      <ChartMarks index={index} />
      <g fill="currentColor">
        <text x="37" y="67" fontSize="30" fontWeight="500" letterSpacing="-1.5">{value}</text>
        <text x="345" y="54" textAnchor="end" opacity=".65" fontFamily="ui-monospace, monospace" fontSize="8">
          {unit}<tspan x="345" dy="11">{caption}</tspan>
        </text>
      </g>
    </svg>
  );
}

// Project each rectangular level onto the two visible sides and top of the diagram.
function blockFaces(x: number, z: number, h: number, width: number, depth: number, height: number) {
  const point = (a: number, b: number, c: number) => `${63 + (a - b) * 14},${83 + (a + b) * 6 - c * 13}`;
  const right = x + width;
  const front = z + depth;
  const top = h + height;
  return [
    [point(x, z, top), point(right, z, top), point(right, front, top), point(x, front, top)],
    [point(x, front, top), point(right, front, top), point(right, front, h), point(x, front, h)],
    [point(right, front, top), point(right, z, top), point(right, z, h), point(right, front, h)],
  ];
}

export function ArticleFigure({index, highlight}: {index: number; highlight?: {label: string; value: string}}) {
  const id = useId();
  const levels = [
    [blockFaces(0, 0, 0, 4, 3.5, 1.5), blockFaces(0, 0, 1.5, 4, 1.2, 2)],
    [blockFaces(0, 0, 0, 4, 4, 1.5), blockFaces(0, 0, 1.5, 4, 2.7, 1.6), blockFaces(0, 0, 3.1, 4, 1.4, 1.6)],
    [blockFaces(0, 0, 0, 4, 3, 1), blockFaces(1, .4, 1, 1.8, 1.8, 3.6)],
  ][index];
  return (
    <div className={`article-figure article-figure--${index} lh-chart-grain`} aria-hidden="true">
      <div className="figure-inset">
        {highlight && <small>▮ {highlight.label}</small>}
        <svg className="article-steps" viewBox="8 12 132 124">
          <defs>{[25, -25, 0].map((angle, i) => (
            <pattern key={angle} id={`${id}-${i}`} patternUnits="userSpaceOnUse" width="2" height="2" patternTransform={`rotate(${angle})`}>
              <rect width="2" height="2" fill="#075bff" /><line x1="0" x2="2" y1="0" y2="0" stroke="#91b7ff" strokeWidth=".7" />
            </pattern>
          ))}</defs>
          {levels.map((faces, level) => faces.map((face, i) => (
            <polygon key={`${level}-${i}`} points={face.join(' ')} fill={`url(#${id}-${i})`} stroke="#82aeff" strokeWidth=".55" />
          )))}
        </svg>
        {highlight && <b>{highlight.value}</b>}
      </div>
    </div>
  );
}
