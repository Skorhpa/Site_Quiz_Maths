import { useState } from 'react';
import {
  C, CardFooter, CardShell, Good, Scene, StepsCorrection, VividHero,
  type AnswerState, type CardTheme,
} from './ProportionnaliteVividKit';
import { dirPt, type P } from './anglesData';
import { Hat, INK, Label, Ray, arcPath } from './AnglesFigures';
import { Choices, setAt } from './AnglesTypes';
import {
  POS_ORDER, RELATION_LABEL, angleName, intersect, numberOf, opposite, sameSector, sectorDirs, sectorMid,
  type Geo, type PairsEx, type PickEx, type Pos, type Relation, type SecantsEx, type Sector, type ParaEx,
} from './anglesParallelesData';

interface CardProps<E> {
  index: number;
  exercise: E;
  theme: CardTheme;
  answer: AnswerState;
  onSubmit: (ok: boolean) => void;
}

const SUB = ['a', 'b', 'c', 'd', 'e', 'f'];
const BLUE = C.blue, GREEN = C.green;

export const PARA_THEMES: Record<ParaEx['kind'] | 'pickAlt', CardTheme> = {
  pick: { color: C.blue, icon: '🎯', deco: '∠', tag: 'Correspondants', title: 'Trouve l’angle correspondant', short: 'Angle correspondant', stars: 1 },
  pickAlt: { color: C.green, icon: '🔀', deco: '∠', tag: 'Alternes-internes', title: 'Trouve l’angle alterne-interne', short: 'Angle alterne-interne', stars: 1 },
  pairs: { color: C.violet, icon: '🔢', deco: '∠', tag: 'Vocabulaire', title: 'Quel est le nom de cette paire d’angles ?', short: 'Vocabulaire des paires', stars: 2 },
  secants: { color: C.pink, icon: '🧩', deco: '∠', tag: 'Défi', title: 'Quelle sécante, quel type d’angles ?', short: 'Deux sécantes', stars: 3 },
};

// ── Figures ──────────────────────────────────────────────────────────────────

const SECTOR_R = 40;
const sectorFill = (c: string, a = 0.5) => `${c}${Math.round(a * 255).toString(16).padStart(2, '0')}`;

interface Mark { s: Sector; color: string }

/** The 4 sectors of one vertex: optionally clickable, coloured, or numbered. */
function VertexSectors({ c, theta, tau, v, marks, numbers, pickable, r = SECTOR_R }: {
  c: P; theta: number; tau: number; v: 'top' | 'bot';
  marks: Mark[]; numbers: boolean;
  pickable?: { onPick: (s: Sector) => void; disabled: boolean; color: string };
  r?: number;
}) {
  return (
    <>
      {(['NE', 'NW', 'SW', 'SE'] as Pos[]).map((pos) => {
        const [d1, d2] = sectorDirs(theta, tau, pos);
        const s: Sector = { v, pos };
        const mark = marks.find((m) => sameSector(m.s, s));
        const click = pickable && !pickable.disabled;
        return (
          <g key={pos}>
            <path
              d={arcPath(c, mark ? r * 0.82 : r, d1, d2, true)}
              className={click ? 'ag-sector' : undefined}
              fill={mark ? sectorFill(mark.color, 0.55) : click ? sectorFill(pickable!.color, 0.07) : 'transparent'}
              stroke={mark ? mark.color : click ? sectorFill(pickable!.color, 0.4) : 'none'}
              strokeWidth={mark ? 2.2 : 1}
              style={click ? { cursor: 'pointer' } : undefined}
              onClick={click ? () => pickable!.onPick(s) : undefined}
            />
            {numbers && (() => {
              const q = dirPt(c, sectorMid(theta, tau, pos), 25);
              return (
                <text x={q.x} y={q.y + 5} textAnchor="middle" pointerEvents="none"
                  style={{ fill: C.violet, fontSize: 14, fontWeight: 700, paintOrder: 'stroke', stroke: 'var(--bg)', strokeWidth: 3 }}>
                  {numberOf(s)}
                </text>
              );
            })()}
          </g>
        );
      })}
    </>
  );
}

/** Point of a line (through p, direction d) at abscissa x. */
const atX = (p: P, d: number, x: number): P => {
  const q = dirPt({ x: 0, y: 0 }, d, 1);
  const t = (x - p.x) / q.x;
  return { x, y: p.y + t * q.y };
};

/** Two lines cut by a secant (figure of the course). */
export function TwoLinesFigure({ geo, marks = [], numbers = false, letters, pickable, maxWidth = 400, children }: {
  geo: Geo; marks?: Mark[]; numbers?: boolean; letters?: PairsEx['letters'];
  pickable?: { onPick: (s: Sector) => void; disabled: boolean; color: string };
  maxWidth?: number;
  /** Extra SVG drawn on top (measures…). */
  children?: React.ReactNode;
}) {
  const { th1, th2, tau, A, B } = geo;
  const lineEnds = (V: P, th: number) => ({ l: atX(V, th, 20), r: atX(V, th, 340) });
  const a = lineEnds(A, th1), b = lineEnds(B, th2);
  return (
    <svg viewBox="0 0 360 270" className="ag-fig-svg" style={{ maxWidth }}>
      <line x1={a.l.x} y1={a.l.y} x2={a.r.x} y2={a.r.y} stroke={INK} strokeWidth={2} />
      <line x1={b.l.x} y1={b.l.y} x2={b.r.x} y2={b.r.y} stroke={INK} strokeWidth={2} />
      <Ray c={A} d={tau} len={58} />
      <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={INK} strokeWidth={2} />
      <Ray c={B} d={tau + 180} len={58} />
      <VertexSectors c={A} theta={th1} tau={tau} v="top" marks={marks} numbers={numbers} pickable={pickable} />
      <VertexSectors c={B} theta={th2} tau={tau} v="bot" marks={marks} numbers={numbers} pickable={pickable} />
      {letters && (
        <>
          <Label p={a.l} from={a.r} text={letters.L1} italic gap={10} />
          <Label p={a.r} from={a.l} text={letters.R1} italic gap={10} />
          <Label p={b.l} from={b.r} text={letters.L2} italic gap={10} />
          <Label p={b.r} from={b.l} text={letters.R2} italic gap={10} />
          <Label p={dirPt(A, tau, 58)} from={A} text={letters.U} italic gap={10} />
          <Label p={dirPt(B, tau + 180, 58)} from={B} text={letters.D} italic gap={10} />
          <Label p={A} from={dirPt(A, tau + 90 + 180, 8)} text={letters.A} gap={13} />
          <Label p={B} from={dirPt(B, tau + 90, 8)} text={letters.B} gap={13} />
        </>
      )}
      {children}
    </svg>
  );
}

/** Two secants (fiche 2, exercise 5). */
function SecantsFigure({ ex }: { ex: SecantsEx }) {
  const { th1, th2, tau1, tau2, C: Cp, D: Dp, F: Fp, E: Ep } = ex;
  const top = [Cp, Dp], bot = [Fp, Ep], taus = [tau1, tau2];
  const names = [['z', 't', 'C', 'F'], ['u', 'v', 'D', 'E']] as const;
  const marks = ex.pairs.flatMap((p, i) => {
    const col = i === 0 ? BLUE : GREEN;
    return [
      { i: p.secant, v: 'top' as const, pos: p.top, col },
      { i: p.secant, v: 'bot' as const, pos: p.relation === 'alt' ? opposite(p.top) : p.top, col },
    ];
  });
  const l1 = [atX(Cp, th1, 14), atX(Cp, th1, 346)], l2 = [atX(Fp, th2, 14), atX(Fp, th2, 346)];
  return (
    <svg viewBox="0 0 360 250" className="ag-fig-svg" style={{ maxWidth: 420 }}>
      <line x1={l1[0]!.x} y1={l1[0]!.y} x2={l1[1]!.x} y2={l1[1]!.y} stroke={INK} strokeWidth={2} />
      <line x1={l2[0]!.x} y1={l2[0]!.y} x2={l2[1]!.x} y2={l2[1]!.y} stroke={INK} strokeWidth={2} />
      {[0, 1].map((i) => (
        <g key={i}>
          <Ray c={top[i]!} d={taus[i]!} len={46} />
          <line x1={top[i]!.x} y1={top[i]!.y} x2={bot[i]!.x} y2={bot[i]!.y} stroke={INK} strokeWidth={2} />
          <Ray c={bot[i]!} d={taus[i]! + 180} len={46} />
          <Label p={dirPt(top[i]!, taus[i]!, 46)} from={top[i]!} text={names[i]![0]} italic gap={10} />
          <Label p={dirPt(bot[i]!, taus[i]! + 180, 46)} from={bot[i]!} text={names[i]![1]} italic gap={10} />
          {([['top', top, th1, names[i]![2]], ['bot', bot, th2, names[i]![3]]] as const).map(([v, pts, th, text]) => {
            // l'étiquette du sommet va dans un angle non colorié
            const used = marks.filter((m) => m.i === i && m.v === v).map((m) => m.pos);
            const free = POS_ORDER.find((q) => !used.includes(q) && q !== 'NE' && q !== 'SW') ?? POS_ORDER.find((q) => !used.includes(q))!;
            const from = dirPt(pts[i]!, sectorMid(th, taus[i]!, free) + 180, 8);
            return <Label key={v} p={pts[i]!} from={from} text={text} gap={15} />;
          })}
        </g>
      ))}
      <Label p={l1[0]!} from={l1[1]!} text="w" italic gap={10} />
      <Label p={l1[1]!} from={l1[0]!} text="r" italic gap={10} />
      <Label p={l2[0]!} from={l2[1]!} text="x" italic gap={10} />
      <Label p={l2[1]!} from={l2[0]!} text="y" italic gap={10} />
      {marks.map((m, k) => {
        const V = (m.v === 'top' ? top : bot)[m.i]!;
        const [d1, d2] = sectorDirs(m.v === 'top' ? th1 : th2, taus[m.i]!, m.pos);
        return <path key={k} d={arcPath(V, 24, d1, d2, true)} fill={sectorFill(m.col, 0.6)} stroke={m.col} strokeWidth={2} />;
      })}
    </svg>
  );
}

// ── Cards ────────────────────────────────────────────────────────────────────

const RELATIONS_4: { id: Relation; label: string }[] = (['corr', 'alt', 'opp', 'supp'] as Relation[]).map((id) => ({ id, label: RELATION_LABEL[id] }));

const WHY: Record<Relation, string> = {
  corr: 'même position par rapport à la sécante et à leur droite : ils « regardent » dans la même direction, l’un à l’extérieur de la bande et l’autre à l’intérieur, avec des sommets différents.',
  alt: 'à l’intérieur de la bande, de part et d’autre de la sécante, avec des sommets différents.',
  opp: 'même sommet, côtés dans le prolongement l’un de l’autre.',
  supp: 'même sommet, ils sont voisins sur une même droite : leur somme vaut 180°.',
};

function PickCard({ index, exercise, theme, answer, onSubmit }: CardProps<PickEx>) {
  const { relation, items } = exercise;
  const [picked, setPicked] = useState<(Sector | null)[]>(() => items.map(() => null));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const givenColor = relation === 'corr' ? BLUE : GREEN;
  const word = relation === 'corr' ? 'correspondant' : 'alterne-interne';
  const colorName = relation === 'corr' ? 'bleu' : 'vert';
  const oks = items.map((it, i) => picked[i] !== null && sameSector(picked[i]!, it.answer));
  const validate = () => {
    if (picked.some((p) => p === null)) { setMissing(true); return; }
    onSubmit(oks.every(Boolean));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>
        Dans chaque figure, clique sur l'angle <strong>{word}</strong> à l'angle <strong style={{ color: givenColor }}>{colorName}</strong>.
      </Scene>
      <div className="ag-grid ag-grid-2">
        {items.map((it, i) => {
          const marks: Mark[] = [{ s: it.given, color: givenColor }];
          if (picked[i]) marks.push({ s: picked[i]!, color: disabled ? (oks[i] ? '#4ADE80' : '#F87171') : C.orange });
          if (disabled && !oks[i]) marks.push({ s: it.answer, color: '#4ADE80' });
          return (
            <div key={i} className="ag-cell">
              <div className="ag-cell-tag">{SUB[i]}. {disabled && <strong style={{ color: oks[i] ? 'var(--correct)' : 'var(--wrong)' }}>{oks[i] ? '✓' : '✗'}</strong>}</div>
              <TwoLinesFigure
                geo={it.geo} marks={marks} maxWidth={340}
                pickable={{ onPick: (s) => setPicked(setAt<Sector | null>(i, s)), disabled, color: theme.color }}
              />
            </div>
          );
        })}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Clique sur un angle dans chaque figure." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={relation === 'corr'
            ? [
              <>Deux angles <strong>correspondants</strong> « regardent » dans la <strong>même direction</strong> : l'un est à l'<strong>extérieur</strong> de la bande formée par les deux droites, l'autre à l'<strong>intérieur</strong>.</>,
              <>Ils sont du <strong>même côté</strong> de la sécante, et n'ont <strong>pas le même sommet</strong>. La bonne réponse est en <Good>vert</Good>.</>,
            ]
            : [
              <>Deux angles <strong>alternes-internes</strong> sont tous les deux à l'<strong>intérieur</strong> de la bande formée par les deux droites.</>,
              <>Ils sont <strong>de part et d'autre</strong> de la sécante et n'ont <strong>pas le même sommet</strong>. La bonne réponse est en <Good>vert</Good>.</>,
            ]}
        />
      )}
    </CardShell>
  );
}

function PairsCard({ index, exercise, theme, answer, onSubmit }: CardProps<PairsEx>) {
  const { geo, letters, questions, naming } = exercise;
  const [vals, setVals] = useState<(Relation | null)[]>(() => questions.map(() => null));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const validate = () => {
    if (vals.some((v) => v === null)) { setMissing(true); return; }
    onSubmit(questions.every((q, i) => vals[i] === q.relation));
  };
  const nm = (s: Sector) => (naming === 'numbers' ? <strong>{numberOf(s)}</strong> : <Hat>{angleName(s, letters)}</Hat>);
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>
        {naming === 'numbers'
          ? <>La droite <em>(d)</em> coupe deux autres droites. Pour chaque paire d'angles, choisis le bon mot.</>
          : <>La droite (<em>{letters.U}{letters.D}</em>) coupe les droites (<em>{letters.L1}{letters.R1}</em>) et (<em>{letters.L2}{letters.R2}</em>). Complète les phrases.</>}
      </Scene>
      <TwoLinesFigure geo={geo} numbers={naming === 'numbers'} letters={naming === 'letters' ? letters : undefined} maxWidth={380} />
      <div className="ag-rows">
        {questions.map((q, i) => (
          <div key={i} className="ag-row">
            <span className="ag-row-name">{SUB[i] ?? i + 1}. Les angles {nm(q.a)} et {nm(q.b)} sont</span>
            <Choices options={RELATIONS_4} value={vals[i]!} onChange={(v) => setVals(setAt<Relation | null>(i, v))} disabled={disabled} expected={q.relation} color={theme.color} />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds à chaque question." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          labels={questions.map((_, i) => SUB[i] ?? String(i + 1))}
          steps={questions.map((q) => <>{nm(q.a)} et {nm(q.b)} : <Good>{RELATION_LABEL[q.relation]}</Good> — {WHY[q.relation]}</>)}
        />
      )}
    </CardShell>
  );
}

function SecantsCard({ index, exercise, theme, answer, onSubmit }: CardProps<SecantsEx>) {
  const { pairs } = exercise;
  const [secants, setSecants] = useState<(string | null)[]>(() => pairs.map(() => null));
  const [rels, setRels] = useState<(Relation | null)[]>(() => pairs.map(() => null));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const secName = ['zt', 'uv'];
  const colorWord = [<strong key="b" style={{ color: BLUE }}>bleus</strong>, <strong key="v" style={{ color: GREEN }}>verts</strong>];
  const validate = () => {
    if (secants.some((v) => v === null) || rels.some((v) => v === null)) { setMissing(true); return; }
    onSubmit(pairs.every((p, i) => secants[i] === secName[p.secant] && rels[i] === p.relation));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status}>
      <Scene theme={theme}>On considère les angles déterminés par les droites (<em>wr</em>) et (<em>xy</em>). Pour chaque paire d'angles coloriés, indique la <strong>sécante</strong> et le <strong>type</strong> d'angles.</Scene>
      <SecantsFigure ex={exercise} />
      <div className="ag-rows">
        {pairs.map((p, i) => (
          <div key={i} className="ag-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
            <span className="ag-row-name">Les angles {colorWord[i]} sont déterminés par la sécante :</span>
            <Choices
              options={[{ id: 'zt', label: '(zt)' }, { id: 'uv', label: '(uv)' }]} value={secants[i]!}
              onChange={(v) => setSecants(setAt<string | null>(i, v))} disabled={disabled} expected={secName[p.secant]!} color={theme.color}
            />
            <span className="ag-row-name">Ils sont :</span>
            <Choices
              options={RELATIONS_4.slice(0, 2)} value={rels[i]!}
              onChange={(v) => setRels(setAt<Relation | null>(i, v))} disabled={disabled} expected={p.relation} color={theme.color}
            />
          </div>
        ))}
      </div>
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Choisis une sécante et un type pour chaque paire." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={pairs.map((p, i) => (
            <>Les angles {colorWord[i]} sont coupés par la sécante <Good>({secName[p.secant]})</Good> : ils sont <Good>{RELATION_LABEL[p.relation]}</Good> — {WHY[p.relation]}</>
          ))}
        />
      )}
    </CardShell>
  );
}

export function renderParallelesCard(ex: ParaEx, i: number, p: Omit<CardProps<unknown>, 'index' | 'exercise'>) {
  switch (ex.kind) {
    case 'pick': return <PickCard index={i} exercise={ex} {...p} />;
    case 'pairs': return <PairsCard index={i} exercise={ex} {...p} />;
    case 'secants': return <SecantsCard index={i} exercise={ex} {...p} />;
  }
}

export const themeForParalleles = (ex: ParaEx): CardTheme =>
  ex.kind === 'pick' ? PARA_THEMES[ex.relation === 'alt' ? 'pickAlt' : 'pick']
    : ex.kind === 'pairs' ? { ...PARA_THEMES.pairs, ...(ex.naming === 'letters' ? { color: C.orange, tag: 'Noms d’angles', title: 'Complète les phrases', short: 'Angles nommés par des lettres', icon: '✍️' } : {}) }
      : PARA_THEMES.secants;

// ── Rappel ───────────────────────────────────────────────────────────────────

/** Exemple type du cours : deux angles rouges marqués sur la figure. */
const DEMO: Geo = (() => {
  const A: P = { x: 190, y: 70 };
  const B = intersect(A, 65, { x: 190, y: 185 }, -6);
  return { th1: 6, th2: -6, tau: 65, A, B };
})();

export function ParallelesHero({ onBack }: { onBack: () => void }) {
  const RED = '#F87171';
  return (
    <VividHero
      onBack={onBack}
      crumbs={[{ label: 'Angles', color: C.blue }, { label: '🔀 Alternes-internes et correspondants : reconnaître', color: C.violet }]}
      title="Angles alternes-internes et angles correspondants"
      intro={<>Deux droites <strong>(d)</strong> et <strong>(d')</strong> coupées par une <strong style={{ color: C.orange }}>sécante</strong> forment une « bande » entre elles. Selon leur position, deux angles reçoivent un nom particulier.</>}
      steps={[
        { emoji: '🔀', color: C.green, title: 'Alternes-internes', text: <>Ils sont à l'<strong>intérieur</strong> de la bande, <strong>de part et d'autre</strong> de la sécante, et n'ont <strong>pas le même sommet</strong>.</> },
        { emoji: '👀', color: C.blue, title: 'Correspondants', text: <>Ils « <strong>regardent</strong> » dans la <strong>même direction</strong> : l'un est à l'<strong>extérieur</strong> de la bande, l'autre à l'<strong>intérieur</strong>, et ils n'ont pas le même sommet.</> },
        { emoji: '🧮', color: C.pink, title: 'Combien de paires ?', text: <>Deux droites et une sécante déterminent <strong>2 couples</strong> d'angles alternes-internes et <strong>4 couples</strong> d'angles correspondants.</> },
      ]}
      extraVideo={{
        src: '/videos/Angles_5e_2_alternes_internes_correspondants_web.mp4',
        poster: '/videos/Angles_5e_2_alternes_internes_correspondants_apercu.jpg',
        title: 'Vidéo du cours : angles alternes-internes et correspondants',
      }}
      videos={[
        { url: 'https://youtu.be/c8CuPY-KaNM', label: 'Angles alternes-internes et correspondants (1)' },
        { url: 'https://youtu.be/ErUq2wdA_PE', label: 'Angles alternes-internes et correspondants (2)' },
      ]}
      illusTitle="✨ Les deux types de paires"
      illus={
        <div className="ag-nat-tiles">
          <div className="ag-cell" style={{ borderColor: `${C.green}55`, gap: 4 }}>
            <TwoLinesFigure geo={DEMO} marks={[{ s: { v: 'top', pos: 'SE' }, color: RED }, { s: { v: 'bot', pos: 'NW' }, color: RED }]} maxWidth={260} />
            <strong style={{ color: C.green, fontSize: 13 }}>Alternes-internes</strong>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', textAlign: 'center' }}>dans la bande, de part et d'autre de la sécante</div>
          </div>
          <div className="ag-cell" style={{ borderColor: `${C.blue}55`, gap: 4 }}>
            <TwoLinesFigure geo={DEMO} marks={[{ s: { v: 'top', pos: 'NE' }, color: RED }, { s: { v: 'bot', pos: 'NE' }, color: RED }]} maxWidth={260} />
            <strong style={{ color: C.blue, fontSize: 13 }}>Correspondants</strong>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', textAlign: 'center' }}>même position, ils « regardent » dans la même direction</div>
          </div>
        </div>
      }
    />
  );
}
