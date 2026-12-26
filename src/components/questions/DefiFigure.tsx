import { dirPt, type P } from './anglesData';
import { arcPath } from './AnglesFigures';
import { intersect, sectorDirs, sectorMid, type Pos } from './anglesParallelesData';
import type { Figure } from './defiData';

/** Petites figures du défi du jour ; la couleur du thème est dans `--q`. */

const Q = 'var(--q)';
const L = { stroke: 'currentColor', strokeWidth: 2.5, strokeLinecap: 'round' } as const;
const Seg = ({ a, b, ...rest }: { a: P; b: P } & React.SVGProps<SVGLineElement>) => <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} {...L} {...rest} />;
const Txt = ({ p, size = 17, children }: { p: P; size?: number; children: string }) => <text x={p.x} y={p.y} dy="0.36em" fontSize={size}>{children}</text>;
const Dot = ({ p, fill = 'currentColor' }: { p: P; fill?: string }) => <circle cx={p.x} cy={p.y} r={5} fill={fill} />;
/** Secteur coloré, plus foncé pour l'angle cherché. */
const Sector = ({ o, r, d1, d2, asked = false }: { o: P; r: number; d1: number; d2: number; asked?: boolean }) => (
  <path d={arcPath(o, r, d1, d2, true)} fill={Q} fillOpacity={asked ? 0.75 : 0.32} stroke={Q} strokeWidth={2} />
);

function Svg({ w, h, label, children }: { w: number; h: number; label: string; children: React.ReactNode }) {
  return <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>{children}</svg>;
}

function Draw({ f }: { f: Figure }) {
  switch (f.t) {
    case 'table':
      return (
        <table className="dj-table"><tbody>
          {f.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} data-ask={c === '?'}>{c}</td>)}</tr>)}
        </tbody></table>
      );
    case 'axis': {
      const x = (i: number) => 25 + (i * 340) / f.ticks;
      return (
        <Svg w={400} h={110} label="Droite graduée">
          <Seg a={{ x: 8, y: 58 }} b={{ x: 388, y: 58 }} />
          <path d="M 380 51 L 391 58 L 380 65" fill="none" {...L} />
          {Array.from({ length: f.ticks + 1 }, (_, i) => <Seg key={i} a={{ x: x(i), y: 50 }} b={{ x: x(i), y: 66 }} />)}
          {f.labels.map(([i, s]) => <Txt key={i} p={{ x: x(i), y: 88 }}>{s}</Txt>)}
          <circle cx={x(f.at)} cy={58} r={8} fill={Q} stroke="currentColor" strokeWidth={2} />
          <Txt p={{ x: x(f.at), y: 28 }} size={20}>{f.name}</Txt>
        </Svg>
      );
    }
    case 'grid': {
      const at = (x: number, y: number): P => ({ x: 160 + x * 38, y: 104 - y * 38 });
      return (
        <Svg w={320} h={208} label="Points sur un quadrillage">
          {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={8 + i * 38} x2={8 + i * 38} y1={9} y2={199} stroke="currentColor" strokeOpacity={0.2} />)}
          {Array.from({ length: 6 }, (_, i) => <line key={`h${i}`} x1={8} x2={312} y1={9 + i * 38} y2={9 + i * 38} stroke="currentColor" strokeOpacity={0.2} />)}
          {f.pts.map((q) => {
            const p = at(q.x, q.y);
            return <g key={q.n}><Dot p={p} fill={q.main ? Q : undefined} /><Txt p={{ x: p.x + 14, y: p.y - 13 }}>{q.n}</Txt></g>;
          })}
        </Svg>
      );
    }
    case 'plane': {
      const at = (x: number, y: number): P => ({ x: 130 + x * 28, y: 112 - y * 28 });
      const m = at(f.x, f.y);
      return (
        <Svg w={260} h={224} label="Point M dans un repère">
          {[-4, -3, -2, -1, 1, 2, 3, 4].map((i) => <line key={`v${i}`} x1={130 + i * 28} x2={130 + i * 28} y1={14} y2={210} stroke="currentColor" strokeOpacity={0.18} />)}
          {[-3, -2, -1, 1, 2, 3].map((i) => <line key={`h${i}`} x1={12} x2={248} y1={112 + i * 28} y2={112 + i * 28} stroke="currentColor" strokeOpacity={0.18} />)}
          <Seg a={{ x: 10, y: 112 }} b={{ x: 250, y: 112 }} /><Seg a={{ x: 130, y: 214 }} b={{ x: 130, y: 10 }} />
          <path d="M 243 106 L 251 112 L 243 118 M 124 17 L 130 9 L 136 17" fill="none" {...L} />
          <Txt p={{ x: 158, y: 125 }} size={13}>1</Txt><Txt p={{ x: 120, y: 84 }} size={13}>1</Txt><Txt p={{ x: 120, y: 124 }} size={13}>0</Txt>
          <Dot p={m} fill={Q} /><Txt p={{ x: m.x + 14, y: m.y - 13 }}>M</Txt>
        </Svg>
      );
    }
    case 'angle': {
      const o: P = { x: f.deg > 90 ? 170 : 70, y: 165 }, end = f.dir + f.deg, len = 135;
      const mid = f.dir + f.deg / 2;
      return (
        <Svg w={320} h={190} label="Un angle">
          {f.half ? (
            <><Sector o={o} r={58} d1={f.dir} d2={mid} asked /><Sector o={o} r={48} d1={mid} d2={end} /></>
          ) : <Sector o={o} r={48} d1={f.dir} d2={end} />}
          <Seg a={o} b={dirPt(o, f.dir, len)} /><Seg a={o} b={dirPt(o, end, len)} />
          {f.half && <><Seg a={o} b={dirPt(o, mid, len)} strokeDasharray="7 7" stroke={Q} /><Txt p={dirPt(o, f.dir + f.deg / 4, 82)} size={22}>{f.half}</Txt></>}
          <Dot p={o} />
        </Svg>
      );
    }
    case 'split': {
      const o: P = f.total === 180 ? { x: 160, y: 140 } : { x: 90, y: 165 }, len = 135;
      return (
        <Svg w={320} h={f.total === 180 ? 162 : 185} label="Un angle partagé en deux">
          <Sector o={o} r={46} d1={0} d2={f.a} /><Sector o={o} r={56} d1={f.a} d2={f.total} asked />
          <Seg a={o} b={dirPt(o, 0, len)} /><Seg a={o} b={dirPt(o, f.a, len)} /><Seg a={o} b={dirPt(o, f.total, len)} />
          {f.total === 90 && <path d={`M ${o.x} ${o.y - 16} h 16 v 16`} fill="none" stroke="currentColor" strokeWidth={2} />}
          <Txt p={dirPt(o, f.a / 2, 74)}>{`${f.a}°`}</Txt><Txt p={dirPt(o, (f.a + f.total) / 2, 80)} size={22}>?</Txt>
        </Svg>
      );
    }
    case 'cross': {
      const o: P = { x: 160, y: 95 }, d = f.a > 90 ? -((f.a - 90) / 2) : 12, e = d + f.a;
      return (
        <Svg w={320} h={190} label="Deux droites sécantes">
          <Sector o={o} r={38} d1={d} d2={e} /><Sector o={o} r={38} d1={d + 180} d2={e + 180} asked />
          <Seg a={dirPt(o, d, 145)} b={dirPt(o, d + 180, 145)} /><Seg a={dirPt(o, e, 95)} b={dirPt(o, e + 180, 95)} />
          <Txt p={dirPt(o, d + f.a / 2, 64)}>{`${f.a}°`}</Txt><Txt p={dirPt(o, d + f.a / 2 + 180, 62)} size={22}>?</Txt>
        </Svg>
      );
    }
    case 'para': {
      const th = f.parallel ? [0, 0] : [-4, 5];
      const A: P = { x: 160 + 38 / Math.tan((f.tau * Math.PI) / 180), y: 62 }, B = intersect(A, f.tau, { x: 160, y: 138 }, th[1]!);
      const mark = (o: P, t: number, pos: Pos, asked: boolean, label?: string) => {
        const [d1, d2] = sectorDirs(t, f.tau, pos);
        return <g key={`${asked}`}><Sector o={o} r={30} d1={d1} d2={d2} asked={asked} />{label && <Txt p={dirPt(o, sectorMid(t, f.tau, pos), 51)} size={label === '?' ? 22 : 16}>{label}</Txt>}</g>;
      };
      return (
        <Svg w={320} h={200} label="Deux droites coupées par une sécante">
          {mark(A, th[0]!, f.top, false, f.labels?.[0])}
          {mark(f.same ? A : B, th[f.same ? 0 : 1]!, f.bot, !!f.labels, f.labels?.[1])}
          <Seg a={dirPt(A, th[0]!, 145)} b={dirPt(A, th[0]! + 180, 145)} /><Seg a={dirPt(B, th[1]!, 145)} b={dirPt(B, th[1]! + 180, 145)} />
          <Seg a={dirPt(A, f.tau, 58)} b={dirPt(B, f.tau + 180, 58)} />
        </Svg>
      );
    }
    case 'line': {
      const a = 125, b = 275, y = 48, x = (u: number) => a + u * (b - a);
      return (
        <Svg w={400} h={92} label="Une figure et ses points">
          <Seg a={{ x: f.kind === 'droite' ? 10 : a, y }} b={{ x: f.kind === 'segment' ? b : 390, y }} stroke={Q} strokeWidth={4} />
          {f.names.map((n, i) => <g key={n}><Seg a={{ x: x(i), y: y - 9 }} b={{ x: x(i), y: y + 9 }} /><Txt p={{ x: x(i), y: y + 28 }} size={19}>{n}</Txt></g>)}
          {f.m && <><Dot p={{ x: x(f.m.at), y }} /><Txt p={{ x: x(f.m.at), y: y - 26 }} size={19}>{f.m.n}</Txt></>}
        </Svg>
      );
    }
  }
}

export const DefiFigure = ({ figure }: { figure: Figure }) => <div className="dj-fig" style={figure.t === 'table' ? { width: 'auto' } : undefined}><Draw f={figure} /></div>;
