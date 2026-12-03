import React, {useId} from 'react';
import RustGoFigures, {FaceGrain} from './RustGoFigures';
import './product-illustrations.css';

export type Product = 'cloud' | 'php' | 'rust' | 'go';

export function ProductGlobe() {
  return <svg className="lh-product-globe" aria-hidden="true" viewBox="-16 -16 32 32" fill="none" stroke="currentColor">
    <circle r="15" /><path d="M-15 0h30M-13-7h26M-13 7h26" />
    {[-90, -30, 30, 90, 150, 210].map(angle =>
      <path key={angle} className="lh-meridian" d="M0-15a15 15 0 0 1 0 30"
        style={{transform: `scaleX(${Math.cos(angle * Math.PI / 180)})`, animationDelay: `${-2 * ((angle + 360) % 360) / 360}s`}} />)}
  </svg>;
}

const slabs = [2, 1, 0];

function CloudArt() {
  const prefix = useId();
  const paint = (name: string) => `url(#${prefix}-${name})`;
  return <>
    <svg className="lh-cloud-grid" viewBox="0 0 28 20" preserveAspectRatio="none" aria-hidden="true">
      <defs><pattern id={prefix + '-grid'} patternUnits="userSpaceOnUse" width="1" height="1">
        <path d="M0 1V0h1" vectorEffect="non-scaling-stroke" fill="none" stroke="white" strokeOpacity=".15" />
      </pattern></defs>
      {[4, 8, 12, 16].map(y => <path key={y} d={`M0 ${y}h28`} fill="none" stroke="white" strokeOpacity=".2" vectorEffect="non-scaling-stroke" />)}
      {[[0, 16], [7, 12], [21, 4], [21, 0]].map(([x, y]) => <rect key={y} x={x} y={y} width="7" height="4" fill={paint('grid')} />)}
    </svg>
    <svg className="lh-product-scene" viewBox="0 0 400 308" preserveAspectRatio="xMidYMid slice">
      <defs>
        <FaceGrain id={prefix + '-grain'} />
        <linearGradient id={prefix + '-face'} x2="1" y2="1"><stop stopColor="#5fa1ff" /><stop offset="1" stopColor="#00337f" /></linearGradient>
        <linearGradient id={prefix + '-side'} x2="0" y2="1"><stop stopColor="#001a40" /><stop offset="1" stopColor="#000c1f" /></linearGradient>
        <linearGradient id={prefix + '-top'} x2="1" y2="0"><stop stopColor="#f2f7ff" /><stop offset="1" stopColor="#b8d5ff" /></linearGradient>
        <g id={prefix + '-slab'} filter={paint('grain')}>
          <path d="m0 0 20-11.5 99 57.25-20 11.5Z" fill={paint('top')} />
          <path d="m99 57.25 20-11.5v114.5l-20 11.5Z" fill={paint('side')} />
          <path d="m0 0 99 57.25v114.5L0 114.5Z" fill={paint('face')} />
          <path d="m0 0 99 57.25 20-11.5" fill="none" stroke="#eaf2ff" strokeWidth="1" />
        </g>
      </defs>
      <g transform="translate(86 88.2) scale(1.15)">
        {slabs.map(layer => <path key={layer} d="m0 114.5 20-11.5 99 57.25-20 11.5z" fill="#001a40" opacity=".45" transform={`translate(${layer * 39.6} ${layer * -22.9})`} />)}
        {slabs.map(layer => <g key={layer} transform={`translate(${layer * 39.6} ${layer * -22.9})`}>
          <g className="lh-cloud-slab" style={{animationDelay: `${layer * .22}s`}}><use href={'#' + prefix + '-slab'} /></g>
        </g>)}
      </g>
    </svg>
  </>;
}

function PhpWindow({compact}: {compact: boolean}) {
  const id = useId();
  const [x, y, w, h, floor, sx, sy] = compact ? [92, 146, 216, 170, 364, 240, 196] : [108, 70, 184, 230, 340, 230, 140];
  const right = x + w;
  const bottom = y + h;
  const shadow = `M${x - 20} ${floor}h${w}l${(floor - 400) * 7 / 6} ${400 - floor}h-${w}Z`;
  const pivot = {transformOrigin: `${sx}px ${sy + 150}px`};
  return <svg className={'lh-product-scene lh-window-' + (compact ? 'compact' : 'tall')} viewBox="0 0 400 400" preserveAspectRatio={compact ? 'xMidYMax slice' : 'xMidYMid slice'}>
    <defs>
      <clipPath id={id + '-opening'}><rect x={x} y={y} width={w} height={h} /></clipPath>
      <linearGradient id={id + '-day'} x2="0" y2="1"><stop stopColor="#ffc2a3" /><stop offset="1" stopColor="#fbf6f1" /></linearGradient>
      <linearGradient id={id + '-night'} x2="0" y2="1"><stop stopColor="#1d2462" /><stop offset="1" stopColor="#4a5cb8" /></linearGradient>
    </defs>
    <path d={`M0 ${floor}h400v${400 - floor}H0Z`} fill="#b31f00" />
    <path className="lh-window-shadow" d={shadow} fill="#ffc2a3" />
    <path className="lh-window-moonlight" d={shadow} fill="#8fa2e8" />
    <g clipPath={`url(#${id}-opening)`}>
      <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-day)`} />
      <g className="lh-window-orbit" style={pivot}><circle cx={sx} cy={sy} r="18" fill="#fff3dc" /></g>
      <g className="lh-window-night">
        <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-night)`} />
        {[[.38, .22], [.8, .16], [.58, .52], [.88, .7]].map(([left, top]) =>
          <rect key={left} x={x + w * left} y={y + h * top} width="2" height="2" fill="#eef1ff" />)}
      </g>
      <g className="lh-window-orbit" style={pivot}><g transform={`translate(${sx + 150} ${sy + 150}) rotate(90)`}>
        <path d="M8-11a14 14 0 1 0 4 20A12 12 0 0 1 8-11Z" fill="#eef1ff" />
      </g></g>
    </g>
    <path d={`M${x} ${y}l30-22v${h}l-30 22Z`} fill="#ff7a3d" />
    <path d={`M${x} ${bottom}h${w}l30-22H${x + 30}Z`} fill="#ffc2a3" clipPath={`url(#${id}-opening)`} />
    <path d={`M${x} ${y}V${bottom}H${right}`} fill="none" stroke="#ffe8db" strokeWidth="1.25" />
    <rect className="lh-window-tint" width="400" height="400" fill="#1d2462" />
  </svg>;
}

export function ProductFigure({product}: {product: Product}) {
  return <div aria-hidden="true" className={`product-figure product-figure--${product}`}>
    {product === 'cloud' ? <CloudArt /> : product === 'php' ? <><PhpWindow compact /><PhpWindow compact={false} /></> : <RustGoFigures product={product} />}
  </div>;
}
