import { useState } from 'react';
import {
  C, CardFooter, CardShell, CorrectionFrame, Good, Scene, StepsCorrection, VividHero,
  type AnswerState, type CardTheme,
} from './ProportionnaliteVividKit';
import { angleBetween, dirPt, natureOf, parseDeg, type P } from './anglesData';
import { AngleCanvas, AngleMark, Cross, Hat, Label, ProtNudge, Protractor, Ray, fitProtractor, type ProtState } from './AnglesFigures';
import { Deg, setAt } from './AnglesTypes';
import type { BisCoarseEx, BisCoarseItem, BisEx, BisMeasureEx, BisMeasureItem, BisTableEx } from './anglesBissectriceData';

interface CardProps<E> {
  index: number;
  exercise: E;
  theme: CardTheme;
  answer: AnswerState;
  onSubmit: (ok: boolean) => void;
}

const SUB = ['a', 'b', 'c', 'd'];
const GOOD = '#4ADE80';
const BAD = '#F87171';
/** Tolérance (en degrés) sur la position de la bissectrice construite. */
const TOL = 2;

export const BIS_THEMES: Record<BisEx['kind'], CardTheme> = {
  bisTable: { color: C.violet, icon: '➗', deco: '°', tag: 'Calculer', title: 'La bissectrice et les mesures', short: 'Compléter le tableau', stars: 1 },
  bisCoarse: { color: C.pink, icon: '✏️', deco: '◠', tag: 'Construire', title: 'Construis la bissectrice (rapporteur posé)', short: 'Rapporteur posé', stars: 2 },
  bisMeasure: { color: C.orange, icon: '🛠️', deco: '◠', tag: 'Construire', title: 'Construis la bissectrice avec ton rapporteur', short: 'Rapporteur mobile', stars: 3 },
};

// ── 1. Tableau ───────────────────────────────────────────────────────────────

function TableCard({ index, exercise, theme, answer, onSubmit }: CardProps<BisTableEx>) {
  const { cols } = exercise;
  const [vals, setVals] = useState<string[]>(() => cols.map(() => ''));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const expected = cols.map((c) => (c.hidden === 'total' ? c.half * 2 : c.half));
  const oks = expected.map((e, i) => parseDeg(vals[i]!) === e);
  const validate = () => {
    if (vals.some((v) => v.trim() === '')) { setMissing(true); return; }
    onSubmit(oks.every(Boolean));
  };
  const O: P = { x: 40, y: 30 };
  const cell = (i: number, row: 'total' | 'half') => {
    const col = cols[i]!;
    if (col.hidden !== row) return <span className="ag-mono">{row === 'total' ? col.half * 2 : col.half}°</span>;
    return (
      <Deg
        value={vals[i]!} onChange={(v) => setVals(setAt(i, v))} disabled={disabled} color={theme.color}
        label={`${row === 'total' ? 'Angle xOy' : 'Angle xOz'}, colonne ${i + 1}`} ok={oks[i]!}
      />
    );
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>La demi-droite [O<em>z</em>) est la <strong>bissectrice</strong> de l'angle <Hat>xOy</Hat>. Complète le tableau.</Scene>
      <svg viewBox="0 0 300 200" className="ag-fig-svg" style={{ maxWidth: 320 }}>
        <AngleMark c={O} d1={-10} d2={-38} color={theme.color} r={42} />
        <AngleMark c={O} d1={-38} d2={-66} color={theme.color} r={36} />
        {/* petits traits identiques : les deux angles ont la même mesure */}
        {[-24, -52].map((d, k) => {
          const a = dirPt(O, d, k ? 30 : 36), b = dirPt(O, d, k ? 43 : 49);
          return <line key={d} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={theme.color} strokeWidth={2} />;
        })}
        <Ray c={O} d={-10} len={230} />
        <Ray c={O} d={-38} len={210} />
        <Ray c={O} d={-66} len={165} />
        <Label p={O} from={{ x: O.x + 10, y: O.y + 10 }} text="O" gap={14} />
        <Label p={dirPt(O, -10, 230)} from={O} text="x" italic gap={10} />
        <Label p={dirPt(O, -38, 210)} from={O} text="z" italic gap={10} />
        <Label p={dirPt(O, -66, 165)} from={O} text="y" italic gap={10} />
      </svg>
      <div style={{ overflowX: 'auto', paddingBottom: 2 }}>
        <table className="ag-table">
          <tbody>
            <tr><th><Hat>xOy</Hat></th>{cols.map((_, i) => <td key={i}>{cell(i, 'total')}</td>)}</tr>
            <tr><th><Hat>xOz</Hat></th>{cols.map((_, i) => <td key={i}>{cell(i, 'half')}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Complète toutes les cases du tableau." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={[
            <>La bissectrice partage l'angle en <strong>deux angles de même mesure</strong> : <Hat>xOz</Hat> est la <Good>moitié</Good> de <Hat>xOy</Hat>.</>,
            <>Pour trouver la moitié, on <strong>divise par 2</strong> : {cols.filter((c) => c.hidden === 'half').map((c, i) => <span key={i}>{i > 0 && ' · '}{c.half * 2} ÷ 2 = <Good>{c.half}°</Good></span>)}.</>,
            <>Pour retrouver l'angle entier, on <strong>multiplie par 2</strong> : {cols.filter((c) => c.hidden === 'total').map((c, i) => <span key={i}>{i > 0 && ' · '}{c.half} × 2 = <Good>{c.half * 2}°</Good></span>)}.</>,
          ]}
        />
      )}
    </CardShell>
  );
}

// ── Résultat d'une construction ──────────────────────────────────────────────

function Feedback({ tag, m, got }: { tag: string; m: number; got: number | null }) {
  const half = m / 2;
  const ok = got !== null && Math.abs(got - half) <= TOL;
  return (
    <p style={{ fontSize: 13.5, margin: '6px 0' }}>
      <strong>{tag}.</strong> L'angle mesure {m}°, la bissectrice le partage en deux angles de {m} ÷ 2 = <Good>{half}°</Good>.
      {got !== null && <> Ta demi-droite fait <strong style={{ color: ok ? 'var(--correct)' : 'var(--wrong)' }}>{got}°</strong> avec le premier côté {ok ? '✓' : '✗'}.</>}
    </p>
  );
}

/** Angle entre le premier côté et la demi-droite tracée, orienté vers l'intérieur de l'angle (sinon > 90). */
const gotHalf = (s1: number, dir: number | null) => (dir === null ? null : Math.round(angleBetween(s1, dir)));
const isBisector = (dir: number | null, bis: number) => dir !== null && angleBetween(dir, bis) <= TOL;

// ── 2. Rapporteur posé, gradué tous les 10° ──────────────────────────────────

const R_COARSE = 105;

function CoarseFigure({ item, dir, setDir, disabled, color }: {
  item: BisCoarseItem; dir: number | null; setDir: (d: number) => void; disabled: boolean; color: string;
}) {
  const { rot, s1, s2, bis, names } = item;
  const O: P = { x: 0, y: 0 };
  const len = R_COARSE + 26;
  // le cadre contient toute demi-droite (et son étiquette) tracée du côté du rapporteur
  const around = Array.from({ length: 13 }, (_, k) => dirPt(O, rot + k * 15, len + 14));
  const { c, w, h } = fitProtractor(R_COARSE, rot, [...around, dirPt(O, s1, len + 16), dirPt(O, s2, len + 16)], 14);
  return (
    <AngleCanvas
      w={w} h={h} maxWidth={360}
      ray={{ from: c, dir, len: len - 6, refDir: s1, set: setDir, disabled, color, label: 't' }}
      overlay={disabled ? <Ray c={c} d={bis} len={len} color={GOOD} width={1.8} /> : undefined}
    >
      <Protractor c={c} r={R_COARSE} rot={rot} coarse />
      <Ray c={c} d={s1} len={len} />
      <Ray c={c} d={s2} len={len} />
      <Label p={dirPt(c, s1, len)} from={c} text={names[0]} italic gap={11} />
      <Label p={c} from={dirPt(c, bis, 8)} text={names[1]} gap={14} />
      <Label p={dirPt(c, s2, len)} from={c} text={names[2]} italic gap={11} />
    </AngleCanvas>
  );
}

function CoarseCard({ index, exercise, theme, answer, onSubmit }: CardProps<BisCoarseEx>) {
  const { items } = exercise;
  const [dirs, setDirs] = useState<(number | null)[]>(() => items.map(() => null));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const validate = () => {
    if (dirs.some((d) => d === null)) { setMissing(true); return; }
    onSubmit(items.every((it, i) => isBisector(dirs[i]!, it.bis)));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>
        Construis la <strong>bissectrice</strong> de chaque angle : le rapporteur, gradué <strong>tous les 10°</strong>, est déjà posé.
        Clique (ou touche) dans la figure, puis fais glisser l'extrémité de la demi-droite [<em>t</em>).
      </Scene>
      <div className="ag-grid ag-grid-2">
        {items.map((it, i) => (
          <div key={i} className="ag-cell">
            <div className="ag-cell-tag">
              {SUB[i]}. Angle <Hat>{it.names.join('')}</Hat>{' '}
              {disabled && <strong style={{ color: isBisector(dirs[i]!, it.bis) ? GOOD : BAD }}>{isBisector(dirs[i]!, it.bis) ? '✓' : '✗'}</strong>}
            </div>
            <CoarseFigure item={it} dir={dirs[i]!} setDir={(d) => setDirs(setAt<number | null>(i, d))} disabled={disabled} color={theme.color} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Trace la bissectrice sur chaque figure." />
      {disabled && (
        <CorrectionFrame color={theme.color}>
          <p>On compte les graduations de 10 en 10 entre les deux côtés pour trouver la mesure de l'angle, on la divise par 2, puis on compte à partir du premier côté.</p>
          {items.map((it, i) => <Feedback key={i} tag={SUB[i]!} m={it.m} got={gotHalf(it.s1, dirs[i]!)} />)}
          <p style={{ fontSize: 13, color: 'var(--muted)' }}>La bissectrice est tracée en vert. On accepte à {TOL}° près.</p>
        </CorrectionFrame>
      )}
    </CardShell>
  );
}

// ── 3. Rapporteur mobile ─────────────────────────────────────────────────────

const W = 480, H = 340, R = 110, ARM = 160;

function MeasureFigure({ item, dir, setDir, disabled, color }: {
  item: BisMeasureItem; dir: number | null; setDir: (d: number) => void; disabled: boolean; color: string;
}) {
  const { s1, m, bis, vertex: O, names, shown } = item;
  const s2 = s1 + m;
  const [prot, setProt] = useState<ProtState>(() => ({ c: { x: O.x > W / 2 ? R + 16 : W - R - 40, y: H - 18 }, rot: 0 }));
  return (
    <>
      <AngleCanvas
        w={W} h={H} minWidth={460} prot={prot} setProt={setProt} protR={R} snapPoints={[O]} snapDirs={[s1, s2]}
        ray={{ from: O, dir, len: ARM, refDir: s1, set: setDir, disabled, color, label: 't' }}
        overlay={disabled ? <Ray c={O} d={bis} len={ARM} color={GOOD} width={1.8} /> : undefined}
      >
        {shown && (
          <>
            <AngleMark c={O} d1={s1} d2={s2} color={color} r={32} />
            <text x={dirPt(O, bis, 56).x} y={dirPt(O, bis, 56).y + 5} textAnchor="middle" style={{ fill: color, fontSize: 14, fontWeight: 700 }}>{m}°</text>
          </>
        )}
        <Ray c={O} d={s1} len={ARM} />
        <Ray c={O} d={s2} len={ARM} />
        <Label p={dirPt(O, s1, ARM)} from={O} text={names[0]} italic gap={11} />
        <Label p={O} from={dirPt(O, bis, 8)} text={names[1]} gap={15} />
        <Label p={dirPt(O, s2, ARM)} from={O} text={names[2]} italic gap={11} />
        <Cross p={O} size={3} />
      </AngleCanvas>
      <ProtNudge prot={prot} setProt={setProt} disabled={disabled} />
    </>
  );
}

function MeasureCard({ index, exercise, theme, answer, onSubmit }: CardProps<BisMeasureEx>) {
  const { items } = exercise;
  const [dirs, setDirs] = useState<(number | null)[]>(() => items.map(() => null));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const validate = () => {
    if (dirs.some((d) => d === null)) { setMissing(true); return; }
    onSubmit(items.every((it, i) => isBisector(dirs[i]!, it.bis)));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>
        À l'aide du <strong>rapporteur</strong>, construis la bissectrice de chaque angle. Fais glisser le rapporteur (centre sur le sommet),
        tourne-le avec la poignée ↻, puis clique dans la figure pour tracer la demi-droite [<em>t</em>).
      </Scene>
      <div className="ag-rows">
        {items.map((it, i) => (
          <div key={i} className="ag-cell">
            <div className="ag-cell-tag">
              {SUB[i]}. Bissectrice de l'angle <Hat>{it.names.join('')}</Hat>{it.shown ? ` (${it.m}°)` : ' : mesure-le d’abord'}{' '}
              {disabled && <strong style={{ color: isBisector(dirs[i]!, it.bis) ? GOOD : BAD }}>{isBisector(dirs[i]!, it.bis) ? '✓' : '✗'}</strong>}
            </div>
            <MeasureFigure item={it} dir={dirs[i]!} setDir={(d) => setDirs(setAt<number | null>(i, d))} disabled={disabled} color={theme.color} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Trace la bissectrice sur chaque figure." />
      {disabled && (
        <CorrectionFrame color={theme.color}>
          <p>1. On mesure l'angle. 2. On divise la mesure par 2. 3. Sans bouger le rapporteur, on marque cette mesure en partant du même « 0 », puis on trace la demi-droite depuis le sommet.</p>
          {items.map((it, i) => <Feedback key={i} tag={`${SUB[i]} (angle ${natureOf(it.m)})`} m={it.m} got={gotHalf(it.s1, dirs[i]!)} />)}
          <p style={{ fontSize: 13, color: 'var(--muted)' }}>Les bissectrices sont tracées en vert. On accepte à {TOL}° près.</p>
        </CorrectionFrame>
      )}
    </CardShell>
  );
}

export function renderBisCard(ex: BisEx, i: number, p: Omit<CardProps<unknown>, 'index' | 'exercise'>) {
  switch (ex.kind) {
    case 'bisTable': return <TableCard index={i} exercise={ex} {...p} />;
    case 'bisCoarse': return <CoarseCard index={i} exercise={ex} {...p} />;
    case 'bisMeasure': return <MeasureCard index={i} exercise={ex} {...p} />;
  }
}

// ── Rappel ───────────────────────────────────────────────────────────────────

export function BissectriceHero({ onBack }: { onBack: () => void }) {
  const A: P = { x: 45, y: 130 };
  return (
    <VividHero
      onBack={onBack}
      crumbs={[{ label: 'Angles', color: C.blue }, { label: '➗ Bissectrice', color: C.violet }]}
      title="Qu’est-ce que la bissectrice d’un angle ?"
      intro={<>La <strong style={{ color: C.violet }}>bissectrice</strong> d'un angle est la droite qui partage cet angle en <strong>deux angles de même mesure</strong>.</>}
      steps={[
        { emoji: '📐', color: C.blue, title: 'Mesurer', text: <>On mesure l'angle avec le <strong>rapporteur</strong>.</> },
        { emoji: '➗', color: C.orange, title: 'Partager', text: <>On <strong>divise</strong> la mesure par 2.</> },
        { emoji: '✏️', color: C.green, title: 'Tracer', text: <>On marque un point à cette mesure, puis on trace depuis le <strong>sommet</strong>.</> },
      ]}
      videos={[{ url: 'https://youtu.be/Zxmms-BBdos', label: 'La bissectrice' }]}
      illusTitle="✨ Exemple du cours"
      illus={
        <>
          <svg viewBox="0 0 240 215" className="ag-fig-svg" style={{ maxWidth: 260 }}>
            <AngleMark c={A} d1={22} d2={64} color={C.pink} r={46} />
            <AngleMark c={A} d1={-20} d2={22} color={C.pink} r={40} />
            <Ray c={A} d={64} len={115} />
            <Ray c={A} d={22} len={175} />
            <Ray c={A} d={-20} len={170} />
            {([[43, '42°'], [1, '42°']] as const).map(([d, t]) => {
              const q = dirPt(A, d, 68);
              return <text key={d} x={q.x} y={q.y + 5} textAnchor="middle" style={{ fill: C.pink, fontSize: 14, fontWeight: 700 }}>{t}</text>;
            })}
            <Label p={A} from={{ x: A.x + 10, y: A.y }} text="A" gap={14} />
            <Label p={dirPt(A, 64, 115)} from={A} text="B" gap={11} />
            <Label p={dirPt(A, 22, 175)} from={A} text="C" gap={11} />
            <Label p={dirPt(A, -20, 170)} from={A} text="D" gap={11} />
          </svg>
          <p style={{ fontSize: 12.5, color: 'var(--muted)', textAlign: 'center' }}>
            <Hat>BAD</Hat> mesure 84°. La bissectrice (AC) le partage en deux angles de <strong>42°</strong>.
          </p>
        </>
      }
    />
  );
}
