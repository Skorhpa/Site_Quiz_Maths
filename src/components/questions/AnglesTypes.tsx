import { useState } from 'react';
import {
  C, CardFooter, CardShell, Good, Scene, StepsCorrection, VividHero, Inp,
  type AnswerState, type CardTheme,
} from './ProportionnaliteVividKit';
import { dirPt, parseDeg, type P } from './anglesData';
import {
  PAIR_TYPES, PAIR_TYPES_5E, criteriaOf, sumKindOf,
  type ComplementEx, type CriteriaEx, type CrossEx, type NumberedEx, type PairConfig, type PairQcmEx, type PairType,
  type SupplementEx, type TypesEx,
} from './anglesTypesData';
import { AngleMark, Cross, INK, Label, Ray } from './AnglesFigures';

interface CardProps<E> {
  index: number;
  exercise: E;
  theme: CardTheme;
  answer: AnswerState;
  onSubmit: (ok: boolean) => void;
}

const C1 = C.blue, C2 = C.orange;
const SUB = ['a', 'b', 'c', 'd'];

export const TYPES_THEMES: Record<TypesEx['kind'], CardTheme> = {
  pairQcm: { color: C.violet, icon: '👀', deco: '∠', tag: 'Reconnaître', title: 'De quel type sont ces angles ?', short: 'QCM : type d’angles', stars: 1 },
  criteria: { color: C.green, icon: '✅', deco: '∠', tag: 'Adjacents', title: 'Les trois conditions des angles adjacents', short: 'Adjacents ou pas ?', stars: 2 },
  numbered: { color: C.pink, icon: '🔢', deco: '✕', tag: 'Repérer', title: 'Opposés par le sommet ou supplémentaires ?', short: 'Angles numérotés', stars: 2 },
  complement: { color: C.orange, icon: '➕', deco: '°', tag: 'Calculer', title: 'Complémentaires ou supplémentaires ?', short: 'Complémentaires / supplémentaires', stars: 2 },
  supplement: { color: C.orange, icon: '➕', deco: '°', tag: 'Calculer', title: 'Angles supplémentaires', short: 'Supplémentaires', stars: 2 },
  cross: { color: C.sky, icon: '✖️', deco: '✕', tag: 'Calculer', title: 'Deux droites sécantes', short: 'Droites sécantes', stars: 2 },
};

// ── Figures ──────────────────────────────────────────────────────────────────

const W = 220, H = 170;

/** Two coloured angles in one of the course configurations. */
function PairFigure({ config }: { config: PairConfig }) {
  const { type, why, dir, a, b } = config;
  const mid: P = { x: W / 2, y: H / 2 };
  const text = (c: P, d: number, r: number, t: string, color: string) => {
    const q = dirPt(c, d, r);
    return <text x={q.x} y={q.y + 4} textAnchor="middle" style={{ fill: color, fontSize: 12, fontWeight: 700, paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4 }}>{t}</text>;
  };
  let body: React.ReactNode;

  if (type === 'opposes') {
    body = (
      <>
        <AngleMark c={mid} d1={dir} d2={dir + a} color={C1} r={26} />
        <AngleMark c={mid} d1={dir + 180} d2={dir + 180 + a} color={C2} r={26} />
        {[dir, dir + 180, dir + a, dir + 180 + a].map((d) => <Ray key={d} c={mid} d={d} len={78} />)}
      </>
    );
  } else if (type === 'supplementaires' || type === 'complementaires') {
    // two separate angles, with their measures
    const o1: P = { x: 30, y: 62 }, o2: P = { x: 130, y: 148 };
    body = (
      <>
        <AngleMark c={o1} d1={dir} d2={dir + a} color={C1} r={24} />
        <Ray c={o1} d={dir} len={90} /><Ray c={o1} d={dir + a} len={a > 55 ? 55 : 80} />
        {text(o1, dir + a / 2, 44, `${a}°`, C1)}
        <AngleMark c={o2} d1={dir} d2={dir + b} color={C2} r={20} />
        <Ray c={o2} d={dir} len={78} /><Ray c={o2} d={dir + b} len={55} />
        {text(o2, dir + b / 2, 33, `${b}°`, C2)}
      </>
    );
  } else if (type === 'adjcomp') {
    // deux angles adjacents dont la somme vaut 90° : ils forment un angle droit
    body = (
      <>
        <AngleMark c={mid} d1={dir} d2={dir + a} color={C1} r={34} />
        <AngleMark c={mid} d1={dir + a} d2={dir + 90} color={C2} r={28} />
        <Ray c={mid} d={dir} len={80} /><Ray c={mid} d={dir + 90} len={80} /><Ray c={mid} d={dir + a} len={76} />
        {text(mid, dir + a / 2, 52, `${a}°`, C1)}
        {text(mid, dir + (a + 90) / 2, 48, `${b}°`, C2)}
      </>
    );
  } else if (type === 'adjsupp') {
    const o: P = { x: W / 2, y: 128 };
    body = (
      <>
        <AngleMark c={o} d1={dir} d2={dir + a} color={C1} r={26} />
        <AngleMark c={o} d1={dir + a} d2={dir + 180} color={C2} r={21} />
        <Ray c={o} d={dir} len={95} /><Ray c={o} d={dir + 180} len={95} /><Ray c={o} d={dir + a} len={90} />
        {text(o, dir + a / 2, 46, `${a}°`, C1)}
        {text(o, dir + (a + 180) / 2, 42, `${b}°`, C2)}
      </>
    );
  } else if (why === 'twoVertices') {
    // a common line but two different vertices
    const base = dir / 3;
    const o1 = dirPt(mid, base + 180, 80), o2 = dirPt(mid, base + 180, 5);
    body = (
      <>
        <AngleMark c={o1} d1={base - a} d2={base} color={C1} r={30} />
        <AngleMark c={o2} d1={base} d2={base + b} color={C2} r={30} />
        <Ray c={o1} d={base} len={180} /><Ray c={o1} d={base - a} len={80} /><Ray c={o2} d={base + b} len={80} />
        <Label p={o1} from={dirPt(o1, base - 90, -9)} text="O" size={13} gap={12} />
        <Label p={o2} from={dirPt(o2, base - 90, 9)} text="I" size={13} gap={12} />
      </>
    );
  } else {
    // vertex shared, drawn from the left-hand side
    const gap = 25;
    const total = why === 'noSide' ? a + gap + b : why === 'overlap' ? a + b * 0.6 : a + b;
    const start = dir - total / 2;
    const v = dirPt(mid, start + total / 2 + 180, 55);
    const rays = why === 'noSide' ? [start, start + a, start + a + gap, start + total] : [start, start + a, start + total];
    body = (
      <>
        {why === 'overlap' ? (
          <>
            {/* the second angle contains the first one */}
            <AngleMark c={v} d1={start} d2={start + total} color={C2} r={48} />
            <AngleMark c={v} d1={start} d2={start + a} color={C1} r={28} />
          </>
        ) : (
          <>
            <AngleMark c={v} d1={start} d2={start + a} color={C1} r={34} />
            <AngleMark c={v} d1={start + total - b} d2={start + total} color={C2} r={28} />
          </>
        )}
        {rays.map((d) => <Ray key={d} c={v} d={d} len={118} />)}
        <Label p={v} from={dirPt(v, start + total / 2, 10)} text="O" size={13} gap={12} />
      </>
    );
  }
  // adjacent figures can point anywhere: use a square frame for them
  const free = type === 'adjacents' || type === 'adjcomp' || why === 'noSide' || why === 'overlap';
  return (
    <svg viewBox={free ? `${W / 2 - 95} ${H / 2 - 95} 190 190` : `0 0 ${W} ${H}`} className="ag-fig-svg" style={{ maxWidth: 240 }}>
      {body}
    </svg>
  );
}

// ── Widgets ──────────────────────────────────────────────────────────────────

export function Choices<T extends string>({ options, value, onChange, disabled, expected, color }: {
  options: { id: T; label: string }[]; value: T | null; onChange: (v: T) => void; disabled: boolean; expected: T; color: string;
}) {
  return (
    <div className="ag-nat">
      {options.map((o) => {
        const sel = value === o.id;
        let style: React.CSSProperties = sel ? { borderColor: color, background: `${color}26`, color } : {};
        if (disabled) {
          style = o.id === expected
            ? { borderColor: 'var(--correct)', background: 'rgba(74,222,128,0.16)', color: 'var(--correct)' }
            : sel ? { borderColor: 'var(--wrong)', background: 'rgba(248,113,113,0.14)', color: 'var(--wrong)' } : { opacity: 0.4 };
        }
        return <button key={o.id} type="button" disabled={disabled} style={style} onClick={() => onChange(o.id)}>{o.label}</button>;
      })}
    </div>
  );
}

export const setAt = <T,>(i: number, v: T) => (s: T[]) => s.map((x, j) => (j === i ? v : x));
const mark = (ok: boolean) => <strong style={{ color: ok ? 'var(--correct)' : 'var(--wrong)' }}>{ok ? '✓' : '✗'}</strong>;

export function Deg({ value, onChange, disabled, color, label, ok }: {
  value: string; onChange: (v: string) => void; disabled: boolean; color: string; label: string; ok: boolean;
}) {
  return (
    <span className="ag-deg">
      <Inp value={value} onChange={onChange} disabled={disabled} color={color} label={label} />
      <span>°</span>
      {disabled && mark(ok)}
    </span>
  );
}

// ── Cards ────────────────────────────────────────────────────────────────────

const EXPLAIN: Record<PairType, string> = {
  adjacents: 'même sommet, un côté commun, et ils sont de part et d’autre de ce côté.',
  opposes: 'même sommet, et les côtés de l’un sont dans le prolongement des côtés de l’autre.',
  supplementaires: 'la somme de leurs mesures vaut 180° (ils n’ont pas besoin de se toucher).',
  adjsupp: 'ils sont adjacents et leur somme vaut 180° : ensemble ils forment un angle plat.',
  complementaires: 'la somme de leurs mesures vaut 90° (ils n’ont pas besoin de se toucher).',
  adjcomp: 'ils sont adjacents et leur somme vaut 90° : ensemble ils forment un angle droit.',
  aucun: '',
};
const WHY_NOT: Record<NonNullable<PairConfig['why']>, string> = {
  noSide: 'ils ont le même sommet mais aucun côté commun.',
  overlap: 'ils ont un côté commun mais sont du même côté de celui-ci (ils se superposent).',
  twoVertices: 'ils n’ont pas le même sommet.',
};

function PairQcmCard({ index, exercise, theme, answer, onSubmit }: CardProps<PairQcmEx>) {
  const { items } = exercise;
  const [vals, setVals] = useState<(PairType | null)[]>(() => items.map(() => null));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const validate = () => {
    if (vals.some((v) => v === null)) { setMissing(true); return; }
    onSubmit(items.every((it, i) => vals[i] === it.type));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>Pour chaque figure, que peut-on dire des deux angles coloriés (<strong style={{ color: C1 }}>bleu</strong> et <strong style={{ color: C2 }}>orange</strong>) ? Choisis la réponse la plus complète.</Scene>
      <div className="ag-grid ag-grid-2">
        {items.map((it, i) => (
          <div key={i} className="ag-cell">
            <div className="ag-cell-tag">{SUB[i]}.</div>
            <PairFigure config={it} />
            <Choices options={exercise.five ? PAIR_TYPES_5E : PAIR_TYPES} value={vals[i]!} onChange={(v) => setVals(setAt<PairType | null>(i, v))} disabled={disabled} expected={it.type} color={theme.color} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Choisis une réponse pour chaque figure." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          labels={SUB}
          steps={items.map((it) => (
            <><Good>{PAIR_TYPES_5E.find((t) => t.id === it.type)!.label}</Good> : {it.why ? WHY_NOT[it.why] : EXPLAIN[it.type]}</>
          ))}
        />
      )}
    </CardShell>
  );
}

const CRITERIA = ['même sommet', 'un côté commun', 'de part et d’autre de ce côté'];

function CriteriaCard({ index, exercise, theme, answer, onSubmit }: CardProps<CriteriaEx>) {
  const { items } = exercise;
  const [ticks, setTicks] = useState<boolean[][]>(() => items.map(() => [false, false, false]));
  const [adj, setAdj] = useState<('oui' | 'non' | null)[]>(() => items.map(() => null));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const expected = items.map(criteriaOf);
  const validate = () => {
    if (adj.some((v) => v === null)) { setMissing(true); return; }
    onSubmit(items.every((it, i) => expected[i]!.every((e, k) => ticks[i]![k] === e) && adj[i] === (it.why ? 'non' : 'oui')));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>Pour les deux angles coloriés, <strong>coche</strong> les conditions vraies, puis dis s'ils sont <strong>adjacents</strong>.</Scene>
      <div className="ag-grid">
        {items.map((it, i) => (
          <div key={i} className="ag-cell">
            <div className="ag-cell-tag">{SUB[i]}.</div>
            <PairFigure config={it} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignSelf: 'stretch' }}>
              {CRITERIA.map((label, k) => (
                <label key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                  <input
                    type="checkbox" checked={ticks[i]![k]!} disabled={disabled}
                    onChange={() => setTicks(setAt(i, ticks[i]!.map((x, j) => (j === k ? !x : x))))}
                  />
                  <span style={{ flex: 1 }}>{label}</span>
                  {disabled && mark(ticks[i]![k] === expected[i]![k])}
                </label>
              ))}
            </div>
            <div className="ag-row-name">Adjacents ?</div>
            <Choices options={[{ id: 'oui', label: 'oui' }, { id: 'non', label: 'non' }]} value={adj[i]!} onChange={(v) => setAdj(setAt<'oui' | 'non' | null>(i, v))} disabled={disabled} expected={it.why ? 'non' : 'oui'} color={theme.color} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds « oui » ou « non » pour chaque figure." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          labels={SUB}
          steps={items.map((it) => (it.why ? <><Good>Non adjacents</Good> : {WHY_NOT[it.why]}</> : <><Good>Adjacents</Good> : les trois conditions sont réunies.</>))}
        />
      )}
    </CardShell>
  );
}

/** Two lines crossed by a third one, with the 8 angles numbered. */
function NumberedFigure({ d1, d2, t }: { d1: number; d2: number; t: number }) {
  const mid: P = { x: 170, y: 130 };
  const top = dirPt(mid, t, 55), bottom = dirPt(mid, t + 180, 55);
  const line = (c: P, d: number, len: number) => <><Ray c={c} d={d} len={len} /><Ray c={c} d={d + 180} len={len} /></>;
  const numbers = (c: P, d: number, base: number) => {
    const sides = [d, t, d + 180, t + 180, d + 360];
    return [0, 1, 2, 3].map((k) => {
      const q = dirPt(c, (sides[k]! + sides[k + 1]! + (sides[k + 1]! < sides[k]! ? 360 : 0)) / 2, 23);
      return <text key={k} x={q.x} y={q.y + 5} textAnchor="middle" style={{ fill: C.pink, fontSize: 14, fontWeight: 700 }}>{base + k + 1}</text>;
    });
  };
  return (
    <svg viewBox="0 0 340 260" className="ag-fig-svg" style={{ maxWidth: 380 }}>
      {line(mid, t, 120)}
      {line(top, d1, 125)}
      {line(bottom, d2, 125)}
      {numbers(top, d1, 0)}
      {numbers(bottom, d2, 4)}
    </svg>
  );
}

function NumberedCard({ index, exercise, theme, answer, onSubmit }: CardProps<NumberedEx>) {
  const { asked } = exercise;
  const [vals, setVals] = useState<('opp' | 'sup' | null)[]>(() => asked.map(() => null));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const validate = () => {
    if (vals.some((v) => v === null)) { setMissing(true); return; }
    onSubmit(asked.every((q, i) => vals[i] === (q.opposite ? 'opp' : 'sup')));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>Les angles désignés sont-ils <strong>opposés par le sommet</strong> ou <strong>supplémentaires</strong> ?</Scene>
      <NumberedFigure d1={exercise.d1} d2={exercise.d2} t={exercise.t} />
      <div className="ag-rows">
        {asked.map((q, i) => (
          <div key={i} className="ag-row">
            <span className="ag-row-name">Les angles <strong>{q.p[0]}</strong> et <strong>{q.p[1]}</strong></span>
            <Choices options={[{ id: 'opp', label: 'opposés par le sommet' }, { id: 'sup', label: 'supplémentaires' }]} value={vals[i]!} onChange={(v) => setVals(setAt<'opp' | 'sup' | null>(i, v))} disabled={disabled} expected={q.opposite ? 'opp' : 'sup'} color={theme.color} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds à chaque question." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={[
            <>Deux angles <strong>face à face</strong> au même croisement sont <Good>opposés par le sommet</Good> : ils ont la même mesure.</>,
            <>Deux angles <strong>voisins</strong> sur une même droite forment un angle plat : ils sont <Good>supplémentaires</Good>.</>,
          ]}
        />
      )}
    </CardShell>
  );
}

function SupplementCard({ index, exercise, theme, answer, onSubmit }: CardProps<SupplementEx>) {
  const { pairs, given } = exercise;
  const [yn, setYn] = useState<('oui' | 'non' | null)[]>(() => pairs.map(() => null));
  const [vals, setVals] = useState<string[]>(() => given.map(() => ''));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const expected = pairs.map(([a, b]) => (a + b === 180 ? 'oui' : 'non') as 'oui' | 'non');
  const oks = given.map((a, i) => parseDeg(vals[i]!) === 180 - a);
  const validate = () => {
    if (yn.some((v) => v === null) || vals.some((v) => v.trim() === '')) { setMissing(true); return; }
    onSubmit(expected.every((e, i) => yn[i] === e) && oks.every(Boolean));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}><strong>1.</strong> Les angles <em>â</em> et <em>b̂</em> sont-ils supplémentaires ?</Scene>
      <div className="ag-rows">
        {pairs.map(([a, b], i) => (
          <div key={i} className="ag-row">
            <span className="ag-row-name ag-mono">â = {a}° et b̂ = {b}°</span>
            <Choices options={[{ id: 'oui', label: 'oui' }, { id: 'non', label: 'non' }]} value={yn[i]!} onChange={(v) => setYn(setAt<'oui' | 'non' | null>(i, v))} disabled={disabled} expected={expected[i]!} color={theme.color} />
          </div>
        ))}
      </div>
      <Scene theme={theme}><strong>2.</strong> Les angles <em>â</em> et <em>b̂</em> sont supplémentaires. Calcule la mesure de <em>b̂</em>.</Scene>
      <div className="ag-rows">
        {given.map((a, i) => (
          <div key={i} className="ag-row">
            <span className="ag-row-name ag-mono">â = {a}° donc b̂ =</span>
            <Deg value={vals[i]!} onChange={(v) => setVals(setAt(i, v))} disabled={disabled} color={theme.color} label={`Supplément de ${a} degrés`} ok={oks[i]!} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds à toutes les questions." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={[
            <>Deux angles sont supplémentaires si la somme vaut 180° : {pairs.map(([a, b], i) => <span key={i}>{i > 0 && ' · '}{a} + {b} = <Good>{a + b}</Good></span>)}.</>,
            <>Pour trouver le supplément, on soustrait à 180° : {given.map((a, i) => <span key={i}>{i > 0 && ' · '}180 − {a} = <Good>{180 - a}°</Good></span>)}.</>,
          ]}
        />
      )}
    </CardShell>
  );
}

const SUM_CHOICES: { id: 'comp' | 'supp' | 'none'; label: string }[] = [
  { id: 'comp', label: 'complémentaires' },
  { id: 'supp', label: 'supplémentaires' },
  { id: 'none', label: 'ni l’un ni l’autre' },
];

function ComplementCard({ index, exercise, theme, answer, onSubmit }: CardProps<ComplementEx>) {
  const { pairs, given } = exercise;
  const [kinds, setKinds] = useState<('comp' | 'supp' | 'none' | null)[]>(() => pairs.map(() => null));
  const [vals, setVals] = useState<string[]>(() => given.map(() => ''));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const oks = given.map((g, i) => parseDeg(vals[i]!) === g.sum - g.a);
  const validate = () => {
    if (kinds.some((v) => v === null) || vals.some((v) => v.trim() === '')) { setMissing(true); return; }
    onSubmit(pairs.every((p, i) => kinds[i] === sumKindOf(p)) && oks.every(Boolean));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}><strong>1.</strong> Les angles <em>â</em> et <em>b̂</em> sont-ils <strong>complémentaires</strong> (somme 90°), <strong>supplémentaires</strong> (somme 180°), ou ni l'un ni l'autre ?</Scene>
      <div className="ag-rows">
        {pairs.map(([a, b], i) => (
          <div key={i} className="ag-row">
            <span className="ag-row-name ag-mono">â = {a}° et b̂ = {b}°</span>
            <Choices options={SUM_CHOICES} value={kinds[i]!} onChange={(v) => setKinds(setAt<'comp' | 'supp' | 'none' | null>(i, v))} disabled={disabled} expected={sumKindOf(pairs[i]!)} color={theme.color} />
          </div>
        ))}
      </div>
      <Scene theme={theme}><strong>2.</strong> Calcule la mesure de l'angle <em>b̂</em>.</Scene>
      <div className="ag-rows">
        {given.map((g, i) => (
          <div key={i} className="ag-row">
            <span className="ag-row-name ag-mono">â = {g.a}° et les angles sont {g.sum === 90 ? 'complémentaires' : 'supplémentaires'}, donc b̂ =</span>
            <Deg value={vals[i]!} onChange={(v) => setVals(setAt(i, v))} disabled={disabled} color={theme.color} label={`Angle manquant pour ${g.a} degrés`} ok={oks[i]!} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds à toutes les questions." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={[
            <>On additionne : si la somme vaut 90°, les angles sont <Good>complémentaires</Good> ; si elle vaut 180°, ils sont <Good>supplémentaires</Good>. {pairs.map(([a, b], i) => <span key={i}>{i > 0 && ' · '}{a} + {b} = <Good>{a + b}</Good></span>)}.</>,
            <>Pour trouver l'angle manquant, on soustrait à 90° (complémentaires) ou à 180° (supplémentaires) : {given.map((g, i) => <span key={i}>{i > 0 && ' · '}{g.sum} − {g.a} = <Good>{g.sum - g.a}°</Good></span>)}.</>,
          ]}
        />
      )}
    </CardShell>
  );
}

function CrossCard({ index, exercise, theme, answer, onSubmit }: CardProps<CrossEx>) {
  const { dir, m, given, names } = exercise;
  const measures = [m, 180 - m, m, 180 - m];
  const asked = [0, 1, 2, 3].filter((k) => k !== given);
  const [vals, setVals] = useState<string[]>(() => asked.map(() => ''));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const oks = asked.map((k, i) => parseDeg(vals[i]!) === measures[k]);
  const validate = () => {
    if (vals.some((v) => v.trim() === '')) { setMissing(true); return; }
    onSubmit(oks.every(Boolean));
  };
  const O: P = { x: 170, y: 120 };
  const sides = [dir, dir + m, dir + 180, dir + 180 + m, dir + 360];
  const colors = [C.blue, C.orange, C.green, C.pink];
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>Deux droites se coupent. <strong>Sans rapporteur</strong>, calcule la mesure des trois autres angles.</Scene>
      <svg viewBox="0 0 340 240" className="ag-fig-svg" style={{ maxWidth: 380 }}>
        {[0, 1, 2, 3].map((k) => <AngleMark key={k} c={O} d1={sides[k]!} d2={sides[k + 1]!} color={colors[k]!} r={k % 2 ? 22 : 28} />)}
        {[0, 1, 2, 3].map((k) => <Ray key={k} c={O} d={sides[k]!} len={110} />)}
        {[0, 1, 2, 3].map((k) => {
          const q = dirPt(O, (sides[k]! + sides[k + 1]!) / 2, 52);
          return (
            <text key={k} x={q.x} y={q.y + 5} textAnchor="middle" style={{ fill: colors[k], fontSize: 15, fontWeight: 700, paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 4 }}>
              {k === given ? `${measures[k]}°` : names[k]}
            </text>
          );
        })}
        <Cross p={O} color={INK} size={3} />
      </svg>
      <div className="ag-rows">
        {asked.map((k, i) => (
          <div key={k} className="ag-row" style={{ justifyContent: 'center' }}>
            <span className="ag-row-name" style={{ color: colors[k] }}>{names[k]} =</span>
            <Deg value={vals[i]!} onChange={(v) => setVals(setAt(i, v))} disabled={disabled} color={theme.color} label={`Mesure de l'angle ${names[k]}`} ok={oks[i]!} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Écris les trois mesures." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={[
            <>L'angle {names[(given + 2) % 4]} est <strong>opposé par le sommet</strong> à celui de {measures[given]}° : il mesure aussi <Good>{measures[given]}°</Good>.</>,
            <>Les angles {names[(given + 1) % 4]} et {names[(given + 3) % 4]} sont <strong>supplémentaires</strong> avec lui : 180 − {measures[given]} = <Good>{180 - measures[given]!}°</Good>.</>,
          ]}
        />
      )}
    </CardShell>
  );
}

export function renderTypesCard(ex: TypesEx, i: number, p: Omit<CardProps<unknown>, 'index' | 'exercise'>) {
  switch (ex.kind) {
    case 'pairQcm': return <PairQcmCard index={i} exercise={ex} {...p} />;
    case 'criteria': return <CriteriaCard index={i} exercise={ex} {...p} />;
    case 'numbered': return <NumberedCard index={i} exercise={ex} {...p} />;
    case 'supplement': return <SupplementCard index={i} exercise={ex} {...p} />;
    case 'cross': return <CrossCard index={i} exercise={ex} {...p} />;
    case 'complement': return <ComplementCard index={i} exercise={ex} {...p} />;
  }
}

// ── Rappel ───────────────────────────────────────────────────────────────────

const TILES: { title: string; text: string; color: string; config: PairConfig }[] = [
  { title: 'Adjacents', text: 'même sommet, un côté commun, de part et d’autre de ce côté', color: C.green, config: { type: 'adjacents', dir: 45, a: 45, b: 55 } },
  { title: 'Opposés par le sommet', text: 'côtés dans le prolongement : ils ont la même mesure', color: C.pink, config: { type: 'opposes', dir: -30, a: 60, b: 60 } },
  { title: 'Supplémentaires', text: 'la somme de leurs mesures vaut 180°', color: C.orange, config: { type: 'supplementaires', dir: 0, a: 22, b: 158 } },
  { title: 'Adjacents et supplémentaires', text: 'ils forment un angle plat', color: C.blue, config: { type: 'adjsupp', dir: 0, a: 48, b: 132 } },
];

export function TypesHero({ onBack }: { onBack: () => void }) {
  return (
    <VividHero
      onBack={onBack}
      crumbs={[{ label: 'Angles', color: C.blue }, { label: '🔀 Types d’angles', color: C.violet }]}
      title="Quels sont les angles particuliers ?"
      intro={<>La <strong style={{ color: C.violet }}>bissectrice</strong> d'un angle est la droite qui le partage en <strong>deux angles de même mesure</strong> (84° → 42° et 42°).</>}
      steps={[
        { emoji: '🤝', color: C.green, title: 'Adjacents', text: <>Même <strong>sommet</strong>, un <strong>côté commun</strong>, et ils sont <strong>de part et d'autre</strong> de ce côté.</> },
        { emoji: '✖️', color: C.pink, title: 'Opposés par le sommet', text: <>Même sommet et côtés dans le <strong>prolongement</strong>. Ils ont la <strong>même mesure</strong>.</> },
        { emoji: '➕', color: C.orange, title: 'Supplémentaires', text: <>La somme de leurs mesures vaut <strong>180°</strong>. S'ils sont aussi adjacents, ils forment un <strong>angle plat</strong>.</> },
      ]}
      extraVideo={{
        src: '/videos/Angles_4_angles_particuliers_6e_web.mp4',
        poster: '/videos/Angles_4_angles_particuliers_6e_apercu.jpg',
        title: 'Vidéo du cours : angles particuliers',
      }}
      videos={[
        { url: 'https://youtu.be/Zxmms-BBdos', label: 'La bissectrice' },
        { url: 'https://www.youtube.com/watch?v=W4LJSSMcMcw', label: 'Angles adjacents et supplémentaires (ne pas regarder « complémentaires »)' },
      ]}
      illusTitle="✨ Les configurations à reconnaître"
      illus={
        <div className="ag-nat-tiles">
          {TILES.map((t) => (
            <div key={t.title} className="ag-cell" style={{ borderColor: `${t.color}55`, gap: 4 }}>
              <PairFigure config={t.config} />
              <strong style={{ color: t.color, fontSize: 13, textAlign: 'center' }}>{t.title}</strong>
              <div style={{ fontSize: 11.5, color: 'var(--muted)', textAlign: 'center' }}>{t.text}</div>
            </div>
          ))}
        </div>
      }
    />
  );
}

// ── Rappels de 6ᵉ (5ᵉ) ────────────────────────────────────────────────────────

const TILES_5E: typeof TILES = [
  { title: 'Complémentaires', text: 'la somme de leurs mesures vaut 90°', color: C.sky, config: { type: 'complementaires', dir: 0, a: 35, b: 55 } },
  ...TILES.slice(2, 3),
  { title: 'Adjacents', text: TILES[0]!.text, color: C.green, config: TILES[0]!.config },
  TILES[1]!,
];

export function RappelsHero({ onBack }: { onBack: () => void }) {
  return (
    <VividHero
      onBack={onBack}
      crumbs={[{ label: 'Angles', color: C.blue }, { label: '🔁 Rappels de 6ᵉ', color: C.violet }]}
      title="Que faut-il savoir sur les angles ?"
      intro={<>En 6ᵉ, tu as vu comment <strong style={{ color: C.violet }}>nommer</strong>, <strong>mesurer</strong> et <strong>construire</strong> un angle. Il reste à bien connaître le vocabulaire des <strong>paires d'angles</strong>.</>}
      steps={[
        { emoji: '➕', color: C.sky, title: 'Complémentaires', text: <>Deux angles sont <strong>complémentaires</strong> si la somme de leurs mesures est égale à <strong>90°</strong>.</> },
        { emoji: '➕', color: C.orange, title: 'Supplémentaires', text: <>Deux angles sont <strong>supplémentaires</strong> si la somme de leurs mesures est égale à <strong>180°</strong>.</> },
        { emoji: '🤝', color: C.green, title: 'Adjacents', text: <>Même <strong>sommet</strong>, un <strong>côté commun</strong>, et ils sont <strong>de part et d'autre</strong> de ce côté.</> },
        { emoji: '✖️', color: C.pink, title: 'Opposés par le sommet', text: <>Même sommet et côtés dans le <strong>prolongement</strong> l'un de l'autre : ils ont la <strong>même mesure</strong>.</> },
      ]}
      extraVideo={{
        src: '/videos/Angles_5e_1_rappels_web.mp4',
        poster: '/videos/Angles_5e_1_rappels_apercu.jpg',
        title: 'Vidéo du cours : rappels sur les angles',
      }}
      videos={[
        { url: 'https://www.youtube.com/watch?v=W4LJSSMcMcw', label: 'Angles complémentaires et supplémentaires' },
      ]}
      illusTitle="✨ Les paires d'angles à reconnaître"
      illus={
        <div className="ag-nat-tiles">
          {TILES_5E.map((t) => (
            <div key={t.title} className="ag-cell" style={{ borderColor: `${t.color}55`, gap: 4 }}>
              <PairFigure config={t.config} />
              <strong style={{ color: t.color, fontSize: 13, textAlign: 'center' }}>{t.title}</strong>
              <div style={{ fontSize: 11.5, color: 'var(--muted)', textAlign: 'center' }}>{t.text}</div>
            </div>
          ))}
        </div>
      }
    />
  );
}
