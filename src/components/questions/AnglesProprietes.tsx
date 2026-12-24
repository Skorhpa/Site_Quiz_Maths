import { useState } from 'react';
import {
  C, CardFooter, CardShell, Good, Scene, StepsCorrection, VividHero,
  type AnswerState, type CardTheme,
} from './ProportionnaliteVividKit';
import { dirPt, parseDeg, type P } from './anglesData';
import { Hat, INK, Label, arcPath } from './AnglesFigures';
import { Choices, Deg, setAt } from './AnglesTypes';
import { TwoLinesFigure } from './AnglesParalleles';
import { sectorMid, type Geo, type PairsEx, type Sector } from './anglesParallelesData';
import {
  geoFor, measureAt,
  type LogicEx, type MeasureEx, type PairRel, type ProofEx, type PropEx, type ShadeEx, type TestEx, type TriangleEx,
} from './anglesProprietesData';

interface CardProps<E> {
  index: number;
  exercise: E;
  theme: CardTheme;
  answer: AnswerState;
  onSubmit: (ok: boolean) => void;
}

const THEMES: Record<PropEx['kind'], CardTheme> = {
  logic: { color: C.violet, icon: '🧠', deco: '⟹', tag: 'Raisonner', title: 'Si… alors…', short: 'Hypothèse et conclusion', stars: 1 },
  measure: { color: C.blue, icon: '📐', deco: '∥', tag: 'Calculer', title: 'Droites parallèles : trouve les mesures', short: 'Calculer des angles', stars: 1 },
  test: { color: C.green, icon: '⚖️', deco: '∥', tag: 'Démontrer', title: 'Parallèles ou pas ?', short: 'Parallèles ou pas ?', stars: 2 },
  proof: { color: C.orange, icon: '🕵️', deco: '∠', tag: 'Enquête', title: 'Les droites (DE) et (CF) sont-elles parallèles ?', short: 'L’exemple du cours', stars: 2 },
  triangle: { color: C.pink, icon: '🔺', deco: '△', tag: 'Calculer', title: 'Une parallèle dans un triangle', short: 'Triangle', stars: 3 },
  shade: { color: C.sky, icon: '⛱️', deco: '△', tag: 'Problème', title: 'La voile d’ombrage', short: 'Voile d’ombrage', stars: 3 },
};

const RELS: { id: PairRel; label: string }[] = [{ id: 'corr', label: 'correspondants' }, { id: 'alt', label: 'alternes-internes' }];
const YN: { id: 'oui' | 'non'; label: string }[] = [{ id: 'oui', label: 'oui' }, { id: 'non', label: 'non' }];
type Yn = 'oui' | 'non' | null;

const halo: React.CSSProperties = { fontSize: 13, fontWeight: 700, paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4 };

// ── Figures ──────────────────────────────────────────────────────────────────

/** Text written inside a sector of a « two lines and a secant » figure. */
function SectorText({ geo, s, text, color }: { geo: Geo; s: Sector; text: string; color: string }) {
  const V = s.v === 'top' ? geo.A : geo.B;
  const q = dirPt(V, sectorMid(s.v === 'top' ? geo.th1 : geo.th2, geo.tau, s.pos), 56);
  return <text x={q.x} y={q.y + 4} textAnchor="middle" style={{ ...halo, fill: color }}>{text}</text>;
}

const noLetters: PairsEx['letters'] = { L1: '', R1: '', L2: '', R2: '', U: '', D: '', A: '', B: '' };
const dLetters: PairsEx['letters'] = { ...noLetters, R1: '(d1)', R2: '(d2)', U: '(d)' };

function AnglesFigure({ geo, angles, letters = dLetters, maxWidth = 340 }: {
  geo: Geo; angles: { s: Sector; text: string; color: string }[]; letters?: PairsEx['letters']; maxWidth?: number;
}) {
  return (
    <TwoLinesFigure geo={geo} marks={angles.map(({ s, color }) => ({ s, color }))} letters={letters} maxWidth={maxWidth}>
      {angles.map((a, i) => <SectorText key={i} geo={geo} s={a.s} text={a.text} color={a.color} />)}
    </TwoLinesFigure>
  );
}

interface TriAngle { at: 'top' | 'left' | 'right' | 'E' | 'F'; text: string; color: string }

/** A triangle cut by a parallel to its base: top, left, right, and E (left side), F (right side). */
function TriFigure({ a, c, names, angles }: {
  a: number; c: number; names: { top: string; left: string; right: string; E: string; F: string }; angles: TriAngle[];
}) {
  const rad = (d: number) => (d * Math.PI) / 180;
  // triangle drawn with its real angles, then fitted in the box
  const b = 180 - a - c;
  const side = Math.sin(rad(c)) / Math.sin(rad(a));
  const raw = { x: side * Math.cos(rad(b)), h: side * Math.sin(rad(b)) };
  const k = Math.min(280, 220 / raw.h);
  const x0 = 180 - (k * Math.max(1, raw.x)) / 2;
  const left: P = { x: x0, y: 250 }, right: P = { x: x0 + k, y: 250 };
  const top: P = { x: x0 + k * raw.x, y: 250 - k * raw.h };
  const lerp = (p: P, q: P, t: number): P => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  const E = lerp(top, left, 0.55), F = lerp(top, right, 0.55);
  const pts = { top, left, right, E, F };
  const dir = (p: P, q: P) => ((Math.atan2(p.y - q.y, q.x - p.x) * 180) / Math.PI + 360) % 360;
  const arms: Record<TriAngle['at'], [P, P]> = {
    top: [left, right], left: [right, top], right: [top, left], E: [top, F], F: [E, top],
  };
  const centre: P = { x: (left.x + right.x + top.x) / 3, y: (left.y + right.y + top.y) / 3 };
  return (
    <svg viewBox="0 0 360 285" className="ag-fig-svg" style={{ maxWidth: 360 }}>
      {angles.map((g, i) => {
        const V = pts[g.at];
        const [p, q] = arms[g.at];
        let d1 = dir(V, p), d2 = dir(V, q);
        if ((d2 - d1 + 360) % 360 > 180) [d1, d2] = [d2, d1];
        const span = (d2 - d1 + 360) % 360;
        const t = dirPt(V, d1 + span / 2, 40);
        return (
          <g key={i}>
            <path d={arcPath(V, 22, d1, d1 + span, true)} fill={`${g.color}66`} stroke={g.color} strokeWidth={1.6} />
            <text x={t.x} y={t.y + 4} textAnchor="middle" style={{ ...halo, fill: g.color }}>{g.text}</text>
          </g>
        );
      })}
      <polygon points={`${top.x},${top.y} ${left.x},${left.y} ${right.x},${right.y}`} fill="none" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
      <line x1={E.x} y1={E.y} x2={F.x} y2={F.y} stroke={INK} strokeWidth={2} />
      {(['top', 'left', 'right', 'E', 'F'] as const).map((key) => <Label key={key} p={pts[key]} from={centre} text={names[key]} gap={14} />)}
    </svg>
  );
}

// ── Cards ────────────────────────────────────────────────────────────────────

function LogicCard({ index, exercise, theme, answer, onSubmit }: CardProps<LogicEx>) {
  const { items } = exercise;
  const [vals, setVals] = useState<(string | null)[]>(() => items.map(() => null));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const validate = () => {
    if (vals.some((v) => v === null)) { setMissing(true); return; }
    onSubmit(items.every((it, i) => vals[i] === it.answer));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>Une propriété s'écrit « <strong>Si</strong> (hypothèse), <strong>alors</strong> (conclusion) ». Réponds à chaque question.</Scene>
      <div className="ag-rows">
        {items.map((it, i) => (
          <div key={i} className="ag-row">
            <span className="ag-row-name">{it.before}</span>
            <Choices options={it.options.map((o) => ({ id: o, label: o }))} value={vals[i]!} onChange={(v) => setVals(setAt<string | null>(i, v))} disabled={disabled} expected={it.answer} color={theme.color} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds à toutes les questions." />
      {disabled && <StepsCorrection color={theme.color} steps={items.map((it) => <>{it.explain}</>)} />}
    </CardShell>
  );
}

function MeasureCard({ index, exercise, theme, answer, onSubmit }: CardProps<MeasureEx>) {
  const { geo, alpha, given, asked } = exercise;
  const [vals, setVals] = useState<string[]>(() => asked.map(() => ''));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const expected = asked.map((q) => measureAt(alpha, q.s.pos));
  const oks = expected.map((m, i) => parseDeg(vals[i]!) === m);
  const validate = () => {
    if (vals.some((v) => v.trim() === '')) { setMissing(true); return; }
    onSubmit(oks.every(Boolean));
  };
  const g = measureAt(alpha, given.pos);
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>Les droites (d1) et (d2) sont <strong>parallèles</strong>. Calcule la mesure des angles x, y et z (la figure n'est pas à mesurer).</Scene>
      <AnglesFigure
        geo={geo} maxWidth={420}
        angles={[{ s: given, text: `${g}°`, color: C.orange }, ...asked.map((q) => ({ s: q.s, text: q.name, color: C.blue }))]}
      />
      <div className="ag-rows">
        {asked.map((q, i) => (
          <div key={q.name} className="ag-row" style={{ justifyContent: 'center' }}>
            <span className="ag-row-name ag-mono">{q.name} =</span>
            <Deg value={vals[i]!} onChange={(v) => setVals(setAt(i, v))} disabled={disabled} color={theme.color} label={`Mesure de ${q.name}`} ok={oks[i]!} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Écris les trois mesures." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={[
            <>Comme (d1) // (d2), les angles <strong>alternes-internes</strong> sont égaux, et les angles <strong>correspondants</strong> aussi.</>,
            <>Deux angles voisins sur une même droite sont <strong>supplémentaires</strong> : il n'y a donc que deux mesures, <Good>{g}°</Good> et 180 − {g} = <Good>{180 - g}°</Good>.</>,
          ]}
          conclusion={<>{asked.map((q, i) => `${q.name} = ${expected[i]}°`).join(' · ')}</>}
        />
      )}
    </CardShell>
  );
}

function TestCard({ index, exercise, theme, answer, onSubmit }: CardProps<TestEx>) {
  const { items } = exercise;
  const [rels, setRels] = useState<(PairRel | null)[]>(() => items.map(() => null));
  const [par, setPar] = useState<Yn[]>(() => items.map(() => null));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const expected = items.map((it) => (it.mA === it.mB ? 'oui' : 'non') as 'oui' | 'non');
  const validate = () => {
    if (rels.some((v) => v === null) || par.some((v) => v === null)) { setMissing(true); return; }
    onSubmit(items.every((it, i) => rels[i] === it.relation && par[i] === expected[i]));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>Pour chaque figure, donne le <strong>type</strong> des deux angles, puis dis si (d1) et (d2) sont <strong>parallèles</strong>. Ne te fie pas à l'œil !</Scene>
      <div className="ag-grid ag-grid-2">
        {items.map((it, i) => (
          <div key={i} className="ag-cell">
            <div className="ag-cell-tag">{'abc'[i]}.</div>
            <AnglesFigure geo={it.geo} angles={[{ s: it.a, text: `${it.mA}°`, color: C.orange }, { s: it.b, text: `${it.mB}°`, color: C.green }]} />
            <div className="ag-row-name">Ces angles sont…</div>
            <Choices options={RELS} value={rels[i]!} onChange={(v) => setRels(setAt<PairRel | null>(i, v))} disabled={disabled} expected={it.relation} color={theme.color} />
            <div className="ag-row-name">(d1) // (d2) ?</div>
            <Choices options={YN} value={par[i]!} onChange={(v) => setPar(setAt<Yn>(i, v))} disabled={disabled} expected={expected[i]!} color={theme.color} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds aux deux questions pour chaque figure." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          labels={['a', 'b', 'c']}
          steps={items.map((it) => {
            const name = RELS.find((r) => r.id === it.relation)!.label;
            return it.mA === it.mB
              ? <>Les droites (d1) et (d2) forment avec la sécante (d) des angles {name} <Good>égaux</Good> ({it.mA}°), donc elles <Good>sont parallèles</Good>.</>
              : <>Les angles {name} ne sont <strong>pas égaux</strong> ({it.mA}° et {it.mB}°), donc (d1) et (d2) <Good>ne sont pas parallèles</Good>.</>;
          })}
        />
      )}
    </CardShell>
  );
}

const PROOF_LETTERS: PairsEx['letters'] = { L1: 'D', R1: 'E', L2: 'C', R2: 'F', U: '', D: 'G', A: 'A', B: 'B' };

function ProofCard({ index, exercise, theme, answer, onSubmit }: CardProps<ProofEx>) {
  const { geo, m, n, parallel } = exercise;
  const [val, setVal] = useState('');
  const [rel, setRel] = useState<PairRel | null>(null);
  const [par, setPar] = useState<Yn>(null);
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const fbg = 180 - n;
  const okVal = parseDeg(val) === fbg;
  const expected = parallel ? 'oui' : 'non';
  const validate = () => {
    if (val.trim() === '' || rel === null || par === null) { setMissing(true); return; }
    onSubmit(okVal && rel === 'corr' && par === expected);
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>On sait que <Hat>EAB</Hat> = <strong>{m}°</strong> et <Hat>CBG</Hat> = <strong>{n}°</strong>. Les points A, B et G sont alignés, ainsi que C, B et F.</Scene>
      <AnglesFigure
        geo={geo} letters={PROOF_LETTERS} maxWidth={420}
        angles={[{ s: { v: 'top', pos: 'SE' }, text: `${m}°`, color: C.green }, { s: { v: 'bot', pos: 'SW' }, text: `${n}°`, color: C.orange }]}
      />
      <div className="ag-rows">
        <div className="ag-row">
          <span className="ag-row-name">1. <Hat>FBG</Hat> =</span>
          <Deg value={val} onChange={setVal} disabled={disabled} color={theme.color} label="Mesure de l'angle FBG" ok={okVal} />
        </div>
        <div className="ag-row">
          <span className="ag-row-name">2. Les angles <Hat>EAB</Hat> et <Hat>FBG</Hat> sont</span>
          <Choices options={RELS} value={rel} onChange={setRel} disabled={disabled} expected="corr" color={theme.color} />
        </div>
        <div className="ag-row">
          <span className="ag-row-name">3. (DE) // (CF) ?</span>
          <Choices options={YN} value={par} onChange={setPar} disabled={disabled} expected={expected} color={theme.color} />
        </div>
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds aux trois questions." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={[
            <><Hat>CBG</Hat> et <Hat>FBG</Hat> sont supplémentaires : <Hat>FBG</Hat> = 180° − {n}° = <Good>{fbg}°</Good>.</>,
            <><Hat>EAB</Hat> et <Hat>FBG</Hat> sont <Good>correspondants</Good>, avec la sécante (AB).</>,
            parallel
              ? <>Ils sont <strong>égaux</strong> ({m}°), donc les droites (DE) et (CF) <Good>sont parallèles</Good>.</>
              : <>Ils ne sont <strong>pas égaux</strong> ({m}° et {fbg}°), donc (DE) et (CF) <Good>ne sont pas parallèles</Good>.</>,
          ]}
        />
      )}
    </CardShell>
  );
}

function TriangleCard({ index, exercise, theme, answer, onSubmit }: CardProps<TriangleEx>) {
  const { a, c } = exercise;
  const [vals, setVals] = useState<string[]>(['', '']);
  const [rel, setRel] = useState<PairRel | null>(null);
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const expected = [c, 180 - a - c];
  const oks = expected.map((m, i) => parseDeg(vals[i]!) === m);
  const validate = () => {
    if (rel === null || vals.some((v) => v.trim() === '')) { setMissing(true); return; }
    onSubmit(rel === 'corr' && oks.every(Boolean));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>Les segments [EF] et [BC] sont <strong>parallèles</strong>. On veut calculer la mesure de l'angle <Hat>AEF</Hat>.</Scene>
      <TriFigure
        a={a} c={c} names={{ top: 'A', left: 'B', right: 'C', E: 'E', F: 'F' }}
        angles={[{ at: 'top', text: `${a}°`, color: '#F87171' }, { at: 'right', text: `${c}°`, color: '#F87171' }, { at: 'E', text: '?', color: C.green }]}
      />
      <div className="ag-rows">
        <div className="ag-row">
          <span className="ag-row-name">1. Les angles <Hat>AFE</Hat> et <Hat>ACB</Hat> sont</span>
          <Choices options={RELS} value={rel} onChange={setRel} disabled={disabled} expected="corr" color={theme.color} />
        </div>
        {['AFE', 'AEF'].map((name, i) => (
          <div key={name} className="ag-row">
            <span className="ag-row-name">{i + 2}. <Hat>{name}</Hat> =</span>
            <Deg value={vals[i]!} onChange={(v) => setVals(setAt(i, v))} disabled={disabled} color={theme.color} label={`Mesure de l'angle ${name}`} ok={oks[i]!} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds aux trois questions." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={[
            <><Hat>AFE</Hat> et <Hat>ACB</Hat> sont <Good>correspondants</Good> et (EF) // (BC), donc ils sont égaux : <Hat>AFE</Hat> = <Good>{c}°</Good>.</>,
            <>La somme des angles du triangle AEF vaut 180° : <Hat>AEF</Hat> = 180° − {a}° − {c}° = <Good>{180 - a - c}°</Good>.</>,
          ]}
        />
      )}
    </CardShell>
  );
}

function ShadeCard({ index, exercise, theme, answer, onSubmit }: CardProps<ShadeEx>) {
  const { k, l } = exercise;
  const o = 180 - k - l;
  const [par, setPar] = useState<Yn>(null);
  const [vals, setVals] = useState<string[]>(['', '', '']);
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const names = ['MLN', 'KNL', 'LNO'];
  const expected = [180 - l, o, 180 - o];
  const oks = expected.map((m, i) => parseDeg(vals[i]!) === m);
  const validate = () => {
    if (par === null || vals.some((v) => v.trim() === '')) { setMissing(true); return; }
    onSubmit(par === 'oui' && oks.every(Boolean));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>Une voile d'ombrage en deux parties : K, L, M sont alignés, ainsi que K, N, O. On donne <Hat>KLN</Hat> = <strong>{l}°</strong>, <Hat>KMO</Hat> = <strong>{l}°</strong>, <Hat>MKO</Hat> = <strong>{k}°</strong> et <Hat>KOM</Hat> = <strong>{o}°</strong>.</Scene>
      <TriFigure
        a={k} c={o} names={{ top: 'K', left: 'M', right: 'O', E: 'L', F: 'N' }}
        angles={[
          { at: 'top', text: `${k}°`, color: C.blue }, { at: 'left', text: `${l}°`, color: C.orange },
          { at: 'right', text: `${o}°`, color: C.violet }, { at: 'E', text: `${l}°`, color: C.orange },
        ]}
      />
      <div className="ag-rows">
        <div className="ag-row">
          <span className="ag-row-name">a. (LN) // (MO) ?</span>
          <Choices options={YN} value={par} onChange={setPar} disabled={disabled} expected="oui" color={theme.color} />
        </div>
        {names.map((name, i) => (
          <div key={name} className="ag-row">
            <span className="ag-row-name">{'bcd'[i]}. <Hat>{name}</Hat> =</span>
            <Deg value={vals[i]!} onChange={(v) => setVals(setAt(i, v))} disabled={disabled} color={theme.color} label={`Mesure de l'angle ${name}`} ok={oks[i]!} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds à toutes les questions." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          labels={['a', 'b', 'c', 'd']}
          steps={[
            <><Hat>KLN</Hat> et <Hat>KMO</Hat> sont des angles <strong>correspondants égaux</strong>, donc (LN) <Good>//</Good> (MO).</>,
            <><Hat>MLN</Hat> et <Hat>KLN</Hat> sont supplémentaires : 180° − {l}° = <Good>{180 - l}°</Good>.</>,
            <>Comme (LN) // (MO), les angles correspondants <Hat>KNL</Hat> et <Hat>KOM</Hat> sont égaux : <Good>{o}°</Good>.</>,
            <><Hat>LNO</Hat> et <Hat>KNL</Hat> sont supplémentaires : 180° − {o}° = <Good>{180 - o}°</Good>.</>,
          ]}
        />
      )}
    </CardShell>
  );
}

export function renderProprietesCard(ex: PropEx, i: number, p: Omit<CardProps<unknown>, 'index' | 'exercise'>) {
  switch (ex.kind) {
    case 'logic': return <LogicCard index={i} exercise={ex} {...p} />;
    case 'measure': return <MeasureCard index={i} exercise={ex} {...p} />;
    case 'test': return <TestCard index={i} exercise={ex} {...p} />;
    case 'proof': return <ProofCard index={i} exercise={ex} {...p} />;
    case 'triangle': return <TriangleCard index={i} exercise={ex} {...p} />;
    case 'shade': return <ShadeCard index={i} exercise={ex} {...p} />;
  }
}

export const themeForProprietes = (ex: PropEx): CardTheme => THEMES[ex.kind];

// ── Rappel ───────────────────────────────────────────────────────────────────

const DEMO = geoFor(115, 115);
const TILES: { title: string; color: string; a: Sector; b: Sector }[] = [
  { title: 'Alternes-internes égaux', color: C.green, a: { v: 'top', pos: 'SE' }, b: { v: 'bot', pos: 'NW' } },
  { title: 'Correspondants égaux', color: C.blue, a: { v: 'top', pos: 'NW' }, b: { v: 'bot', pos: 'NW' } },
];

export function ProprietesHero({ onBack }: { onBack: () => void }) {
  const m = measureAt(115, 'SE'), n = measureAt(115, 'NW');
  return (
    <VividHero
      onBack={onBack}
      crumbs={[{ label: 'Angles', color: C.blue }, { label: '∥ Propriétés de parallélisme', color: C.violet }]}
      title="Comment les angles prouvent-ils que deux droites sont parallèles ?"
      intro={<>Une propriété se compose d'une <strong style={{ color: '#F87171' }}>hypothèse</strong> « si… » et d'une <strong style={{ color: C.green }}>conclusion</strong> « alors… ». Elle vaut pour les angles <strong>alternes-internes</strong> comme pour les angles <strong>correspondants</strong>.</>}
      steps={[
        { emoji: '📐', color: C.blue, title: 'Calculer un angle', text: <><strong>Si</strong> deux droites sont parallèles, <strong>alors</strong> les angles alternes-internes (ou correspondants) sont égaux.</> },
        { emoji: '🔎', color: C.green, title: 'Prouver le parallélisme', text: <><strong>Si</strong> deux angles alternes-internes (ou correspondants) sont égaux, <strong>alors</strong> les droites sont parallèles.</> },
        { emoji: '🚫', color: C.orange, title: 'Pas parallèles', text: <>Si ces deux angles ne sont <strong>pas égaux</strong>, les droites ne sont <strong>pas parallèles</strong>.</> },
      ]}
      extraVideo={{
        src: '/videos/Angles_5e_3_proprietes_parallelisme_web.mp4',
        poster: '/videos/Angles_5e_3_proprietes_parallelisme_apercu.jpg',
        title: 'Vidéo du cours : propriétés de parallélisme',
      }}
      videos={[
        { url: 'https://youtu.be/v7XmtQhOP9I', label: 'Démontrer que des droites sont parallèles' },
        { url: 'https://youtu.be/FJVt0P83iCQ', label: 'Calculer un angle avec des droites parallèles' },
      ]}
      illusTitle="✨ Sur ces figures, (d1) // (d2)"
      illus={
        <div className="ag-nat-tiles">
          {TILES.map((t, i) => (
            <div key={t.title} className="ag-cell" style={{ borderColor: `${t.color}55`, gap: 4 }}>
              <AnglesFigure
                geo={DEMO} maxWidth={260}
                angles={[{ s: t.a, text: `${i === 0 ? m : n}°`, color: t.color }, { s: t.b, text: `${i === 0 ? m : n}°`, color: t.color }]}
              />
              <strong style={{ color: t.color, fontSize: 13, textAlign: 'center' }}>{t.title}</strong>
            </div>
          ))}
        </div>
      }
    />
  );
}
