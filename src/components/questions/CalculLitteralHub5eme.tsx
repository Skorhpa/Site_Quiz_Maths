import { useState } from 'react';
import { ModeCard } from './ModeCard';
import {
  C, CardFooter, CardShell, Good, Inp, Retry, Scene, cardResult, StepsCorrection, VividHero, VividPage, YesNo,
  type AnswerState, type CardResult, type CardTheme, type HeroStep,
} from './ProportionnaliteVividKit';
import { Choices, setAt } from './AnglesTypes';
import { ChatStage } from './ChatStage';
import { LamaStage } from './LamaStage';
import { NinjaStage } from './NinjaStage';
import {
  buildEcrire, buildEvaluer, buildTester, fr, normExpr, parseSigned,
  type LitEx, type LitRow, type RowsEx, type TableEx, type TestEx,
} from './calculLitteral5emeData';

interface CardProps<E> {
  index: number;
  exercise: E;
  theme: CardTheme;
  answer: AnswerState;
  onSubmit: (ok: boolean, result?: CardResult) => void;
}

const th = (color: string, icon: string, deco: string, tag: string, title: string, short: string, stars: number): CardTheme =>
  ({ color, icon, deco, tag, title, short, stars });

const THEMES: Record<string, CardTheme> = {
  recognize: th(C.magenta, '🔎', 'x', 'Reconnaître', 'Expression littérale ou pas ?', 'Reconnaître', 1),
  situation: th(C.orange, '🥖', 'x', 'Modéliser', 'Une lettre à la place d’un nombre', 'Situation', 2),
  remove: th(C.blue, '✂️', '×', 'Simplifier', 'Supprimer le signe ×', 'Sans le signe ×', 1),
  regroup: th(C.green, '🤝', '×', 'Simplifier', 'Regrouper les nombres', 'Regrouper', 2),
  special: th(C.pink, '✨', '1', 'Cas particuliers', 'Multiplier par 1 ou par 0', '× 1 et × 0', 1),
  powers: th(C.violet, '🧊', '²', 'Notation', 'Carré et cube', 'Carré et cube', 1),
  squares: th(C.sky, '🧠', 'n²', 'Par cœur', 'Les carrés de 0 à 12', 'Les carrés', 1),
  expand: th(C.orange, '🕵️', '×', 'Retrouver', 'Les signes × cachés', 'Les × cachés', 2),
  phrases: th(C.magenta, '🔁', '=', 'Traduire', 'De la phrase à l’expression', 'Traduire', 3),
  about: th(C.blue, '🔢', 'n', 'Exprimer', 'En fonction de n', 'En fonction de n', 2),
  values: th(C.magenta, '🎯', 'c', 'Remplacer', 'Donner une valeur à la lettre', 'Remplacer', 1),
  priority: th(C.orange, '⚡', '×', 'Calculer', 'La multiplication d’abord', 'Priorités', 2),
  valueTable: th(C.blue, '📋', 'x', 'Tableau', 'Un tableau de valeurs', 'Tableau de valeurs', 2),
  decimal: th(C.violet, '🧮', ',', 'Défi', 'Avec un nombre décimal', 'Valeur décimale', 3),
  shop: th(C.sky, '💾', '€', 'Problème', 'La commande de clefs USB', 'Clefs USB', 2),
  tide: th(C.sky, '🌊', 'C', 'Formule', 'Le coefficient de marée', 'Marée', 3),
  numeric: th(C.magenta, '⚖️', '=', 'Vocabulaire', 'Les deux membres d’une égalité', 'Vraie ou fausse', 1),
  simple: th(C.green, '🧪', 't', 'Tester', 'Vraie pour une valeur, fausse pour une autre', 'Premier test', 1),
  negative: th(C.blue, '🌡️', '−', 'Tester', 'Avec un nombre négatif', 'Nombre négatif', 2),
  always: th(C.pink, '🚩', '∀', 'Raisonner', 'Vraie pour toutes les valeurs ?', 'Contre-exemple', 2),
  both: th(C.violet, '🔬', 'x', 'Méthode', 'Une lettre des deux côtés', 'Deux membres', 3),
  search: th(C.orange, '🧭', '?', 'Chercher', 'Trouver la bonne valeur', 'Chercher x', 3),
};

const mark = (ok: boolean) => <strong style={{ color: ok ? 'var(--correct)' : 'var(--wrong)' }}>{ok ? '✓' : '✗'}</strong>;

// ── Cards ────────────────────────────────────────────────────────────────────

export function rowOk(row: LitRow, value: string): boolean {
  if (row.options) return value === row.answer;
  if (row.accept) {
    const xIsTimes = !row.accept.some((a) => a.includes('x'));
    return row.accept.some((a) => normExpr(a, xIsTimes) === normExpr(value, xIsTimes));
  }
  const n = parseSigned(value);
  return n !== null && Math.abs(n - parseSigned(row.answer)!) < 1e-7;
}

/** Message propre à une erreur d'écriture classique, s'il y en a une. */
function diagnose(row: LitRow, value: string): string | undefined {
  if (!row.accept) return undefined;
  const v = normExpr(value), expected = normExpr(row.answer);
  if (/^1[a-z]/.test(v)) return 'On n’écrit pas 1 devant une lettre.';
  if (/^0[a-z]/.test(v)) return 'Un produit dont un facteur est 0 vaut 0.';
  if (/[a-z]\d/.test(v)) return 'Le nombre s’écrit devant la lettre.';
  if (expected.includes('²') && /^2[a-z]$/.test(v)) return 'a × a n’est pas 2 × a : c’est un carré.';
  if (v.includes('×') && !expected.includes('×') && !row.answer.includes('πr')) return 'Il reste un signe × que l’on peut supprimer.';
  return undefined;
}

function RowsCard({ index, exercise, theme, answer, onSubmit }: CardProps<RowsEx>) {
  const { rows } = exercise;
  const [vals, setVals] = useState<string[]>(() => rows.map(() => ''));
  const [missing, setMissing] = useState(false);
  /** Résultat du premier essai, tant que le second est en cours. */
  const [first, setFirst] = useState<boolean[] | null>(null);
  const disabled = answer.status !== 'pending';
  const oks = rows.map((r, i) => rowOk(r, vals[i]!));
  /** Au second essai, les réponses justes sont bloquées ; un Oui / Non raté ne se rejoue pas. */
  const retriable = (i: number) => !first?.[i] && rows[i]!.options?.length !== 2;
  /** Indices généraux des lignes à refaire, chacun une seule fois. */
  const hints = [...new Set(rows.flatMap((r, i) => (first && retriable(i) && r.hint ? [r.hint] : [])))];
  const validate = () => {
    if (vals.some((v) => v.trim() === '')) { setMissing(true); return; }
    if (!first && rows.some((r, i) => !oks[i] && r.options?.length !== 2)) { setFirst(oks); setMissing(false); return; }
    onSubmit(oks.every(Boolean), cardResult(oks, !!first));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status} result={answer.result}>
      <Scene theme={theme}>{exercise.intro}</Scene>
      <div className="ag-rows">
        {rows.map((r, i) => {
          const locked = disabled || (!!first && !retriable(i));
          const flagged = !disabled && !!first && !first[i];
          return (
            <div key={i} className="ag-row">
              <span className="ag-row-name">{r.prompt}</span>
              {r.options ? (
                <Choices
                  options={r.options.map((o) => ({ id: o, label: o }))} value={vals[i] || null} onChange={(v) => setVals(setAt(i, v as string))}
                  disabled={locked} expected={r.answer} color={theme.color}
                />
              ) : (
                <span className="ag-deg">
                  <Inp value={vals[i]!} onChange={(v) => setVals(setAt(i, v))} disabled={locked} color={theme.color} label={r.prompt} wide={!!r.accept} signed />
                  {r.after && <span>{r.after}</span>}
                  {disabled && mark(oks[i]!)}
                </span>
              )}
              {!disabled && first?.[i] && mark(true)}
              {flagged && mark(false)}
              {flagged && retriable(i) && diagnose(r, vals[i]!) && <span className="pv-hint">💡 {diagnose(r, vals[i]!)}</span>}
            </div>
          );
        })}
      </div>
      {!disabled && first && <Retry>{hints.map((h) => <span key={h}>💡 {h}</span>)}</Retry>}
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds à toutes les questions." />
      {disabled && <StepsCorrection color={theme.color} steps={rows.map((r) => <>{r.explain}</>)} />}
    </CardShell>
  );
}

function TableCard({ index, exercise, theme, answer, onSubmit }: CardProps<TableEx>) {
  const [first, setFirst] = useState<boolean[][] | null>(null);
  const { values, lines, letter, solution } = exercise;
  const [vals, setVals] = useState<string[][]>(() => lines.map(() => values.map(() => '')));
  const [found, setFound] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const oks = lines.map((l, i) => l.results.map((r, j) => parseSigned(vals[i]![j]!) === r));
  const validate = () => {
    if (vals.some((r) => r.some((v) => v.trim() === '')) || (solution !== undefined && found === null)) { setMissing(true); return; }
    const marks = [...oks.flat(), ...(solution === undefined ? [] : [found === String(solution)])];
    const all = marks.every(Boolean);
    if (!first && !all) { setFirst(oks); setMissing(false); return; }
    onSubmit(all, cardResult(marks, !!first));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status} result={answer.result}>
      <Scene theme={theme}>{exercise.intro}</Scene>
      <div style={{ overflowX: 'auto' }}>
        <table className="ag-table">
          <thead>
            <tr><th>{letter}</th>{values.map((v) => <th key={v}>{fr(v)}</th>)}</tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={l.label}>
                <th>{l.label}</th>
                {values.map((v, j) => (
                  <td key={v} style={disabled || first ? { background: (disabled ? oks : first!)[i]![j] ? 'rgba(74,222,128,0.16)' : 'rgba(248,113,113,0.16)' } : undefined}>
                    <input
                      type="text" className="pv-inp" style={{ '--pv-c': theme.color } as React.CSSProperties}
                      value={vals[i]![j]} disabled={disabled || !!first?.[i]![j]} aria-label={`${l.label} pour ${letter} = ${v}`}
                      onChange={(e) => setVals(setAt(i, vals[i]!.map((x, n) => (n === j ? e.target.value : x))))}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {solution !== undefined && (
        <div className="ag-row" style={{ justifyContent: 'center', marginBottom: 14 }}>
          <span className="ag-row-name">L’égalité est vraie pour {letter} =</span>
          <Choices options={values.map((v) => ({ id: String(v), label: fr(v) }))} value={found} onChange={setFound} disabled={disabled} expected={String(solution)} color={theme.color} />
        </div>
      )}
      {!disabled && first && (
        <Retry>
          <span>💡 {theme === THEMES.squares ? 'n² veut dire n × n, pas 2 × n.' : 'Récris chaque expression avec ses signes ×, puis remplace la lettre par le nombre de la colonne.'}</span>
        </Retry>
      )}
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Remplis toutes les cases et réponds à la question." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={exercise.explain.map((e) => <>{e}</>)}
          conclusion={<>{lines.map((l) => <div key={l.label}>{l.label} : {l.results.map(fr).join(' · ')}</div>)}</>}
        />
      )}
    </CardShell>
  );
}

function TestCard({ index, exercise, theme, answer, onSubmit }: CardProps<TestEx>) {
  const { items } = exercise;
  const [first, setFirst] = useState<{ left: boolean; right: boolean; verdict: boolean }[] | null>(null);
  const [left, setLeft] = useState<string[]>(() => items.map(() => ''));
  const [right, setRight] = useState<string[]>(() => items.map(() => ''));
  const [verdict, setVerdict] = useState<(boolean | null)[]>(() => items.map(() => null));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const isTrue = items.map((it) => Math.abs(it.left - it.right) < 1e-7);
  const okL = items.map((it, i) => parseSigned(left[i]!) === it.left);
  const okR = items.map((it, i) => parseSigned(right[i]!) === it.right);
  const validate = () => {
    if ([...left, ...right].some((v) => v.trim() === '') || verdict.some((v) => v === null)) { setMissing(true); return; }
    const marks = items.map((_, i) => ({ left: okL[i]!, right: okR[i]!, verdict: verdict[i] === isTrue[i] }));
    // un Oui / Non ne se rejoue que si un calcul était faux
    if (!first && marks.some((m) => !m.left || !m.right)) { setFirst(marks); setMissing(false); return; }
    const flat = marks.flatMap((m) => [m.left, m.right, m.verdict]);
    onSubmit(flat.every(Boolean), cardResult(flat, !!first));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status} result={answer.result}>
      <Scene theme={theme}>{exercise.intro}</Scene>
      <div className="ag-rows">
        {items.map((it, i) => (
          <div key={i} className="ag-cell" style={{ alignItems: 'center' }}>
            <div className="ag-row-name">L’égalité <strong>{it.equality}</strong> pour <strong>{it.when}</strong></div>
            <div className="ag-row" style={{ justifyContent: 'center' }}>
              <span className="ag-deg">Membre de gauche : <Inp value={left[i]!} onChange={(v) => setLeft(setAt(i, v))} disabled={disabled || !!first?.[i]!.left} color={theme.color} label={`Membre de gauche pour ${it.when}`} signed />{disabled ? mark(okL[i]!) : first && mark(first[i]!.left)}</span>
              <span className="ag-deg">Membre de droite : <Inp value={right[i]!} onChange={(v) => setRight(setAt(i, v))} disabled={disabled || !!first?.[i]!.right} color={theme.color} label={`Membre de droite pour ${it.when}`} signed />{disabled ? mark(okR[i]!) : first && mark(first[i]!.right)}</span>
            </div>
            <div className="ag-row" style={{ justifyContent: 'center' }}>
              <span className="ag-row-name">L’égalité est-elle vraie ?</span>
              <YesNo choice={verdict[i]!} onChoose={(v) => setVerdict(setAt<boolean | null>(i, v))} disabled={disabled} expected={isTrue[i]!} />
            </div>
          </div>
        ))}
      </div>
      {!disabled && first && <Retry><span>💡 Calcule chaque membre de son côté : remplace la lettre par le nombre, puis fais les multiplications avant les additions et les soustractions.</span></Retry>}
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Remplis les deux membres et réponds par Oui ou Non." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={items.map((it, i) => (
            <>Pour {it.when}. Gauche : {it.leftWork}. Droite : {it.rightWork}. <Good>{fr(it.left)} {isTrue[i] ? '=' : '≠'} {fr(it.right)}</Good> : l’égalité est {isTrue[i] ? 'vraie' : 'fausse'}.</>
          ))}
        />
      )}
    </CardShell>
  );
}

/** Nombre de questions notées dans une mission. */
const questionsOf = (ex: LitEx) =>
  ex.kind === 'rows' ? ex.rows.length : ex.kind === 'table' ? ex.values.length * ex.lines.length + (ex.solution === undefined ? 0 : 1) : ex.items.length * 3;

export function renderLitCard(ex: LitEx, i: number, p: Omit<CardProps<unknown>, 'index' | 'exercise'>) {
  switch (ex.kind) {
    case 'rows': return <RowsCard index={i} exercise={ex} {...p} />;
    case 'table': return <TableCard index={i} exercise={ex} {...p} />;
    case 'test': return <TestCard index={i} exercise={ex} {...p} />;
  }
}

// ── Sous-quiz et rappels ─────────────────────────────────────────────────────

type Mode = 'ecrire' | 'evaluer' | 'tester';

interface SubQuiz {
  label: string;
  icon: string;
  desc: string;
  title: string;
  intro: React.ReactNode;
  steps: HeroStep[];
  videos: { url: string; label: string }[];
  /** Vidéos du cours : nom commun des fichiers de public/videos et titre affiché. */
  courseVideos: { base: string; title: string }[];
  illusTitle: string;
  illus: { color: string; title: string; lines?: string[]; table?: boolean }[];
  tip: { emoji: string; title: string; text: React.ReactNode };
  build: () => LitEx[];
}

/** Les carrés de 0 à 12, en deux tableaux pour tenir dans la colonne du rappel. */
const SquaresTable = () => (
  <>
    {[[0, 1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]].map((values) => (
      <table key={values[0]} className="ag-table" style={{ width: '100%', tableLayout: 'fixed', margin: '8px 0 0', fontFamily: "'DM Mono', monospace", fontSize: 14 }}>
        <tbody>
          {[['n', values], ['n²', values.map((n) => n * n)] as const].map(([label, row]) => (
            <tr key={label as string}>
              <th style={{ padding: '6px 2px' }}>{label}</th>
              {(row as number[]).map((v) => <td key={v} style={{ padding: '6px 2px' }}>{v}</td>)}
              {values.length < 7 && <td style={{ border: 'none' }} />}
            </tr>
          ))}
        </tbody>
      </table>
    ))}
  </>
);

const SUBS: Record<Mode, SubQuiz> = {
  ecrire: {
    label: 'Expression littérale et écriture simplifiée',
    icon: 'x',
    desc: '10 exercices · reconnaître, supprimer le signe ×, carré et cube, traduire une phrase',
    title: 'Qu’est-ce qu’une expression littérale et comment l’écrire ?',
    intro: <>Une <strong>expression littérale</strong> est un calcul contenant une ou plusieurs lettres qui désignent des nombres inconnus.</>,
    steps: [
      { emoji: '✂️', color: C.blue, title: 'Supprimer ×', text: <>Entre un nombre et une lettre, entre deux lettres, ou devant une parenthèse. <strong>Jamais</strong> entre deux nombres.</> },
      { emoji: '🔢', color: C.green, title: 'Le nombre devant', text: <>On écrit <strong>2a</strong> et non a2. On écrit a plutôt que 1a, et 0 plutôt que 0a.</> },
      { emoji: '🧊', color: C.violet, title: 'Carré et cube', text: <><strong>a² = a × a</strong> et <strong>a³ = a × a × a</strong>. Exemple : 10³ = 1 000.</> },
    ],
    videos: [
      { url: 'https://www.youtube.com/watch?v=zOqtjtqIv20', label: 'Vidéo : expression littérale' },
      { url: 'https://youtu.be/eBPOd0bTBro', label: 'Vidéo : simplifier une écriture (1)' },
      { url: 'https://youtu.be/x35fh5SVRMQ', label: 'Vidéo : simplifier une écriture (2)' },
    ],
    courseVideos: [
      { base: '1_expression_litterale', title: 'Vidéo du cours : expression littérale' },
      { base: '2_simplification_ecriture', title: 'Vidéo du cours : simplification d’écriture' },
    ],
    illusTitle: '✨ Les exemples du cours',
    illus: [
      { color: C.orange, title: 'À la boulangerie', lines: ['1 pain au chocolat : 1,10 €', 'x baguettes à 1 € : 1 × x €', 'Prix à payer : 1,10 + 1 × x', '', 'Avec 3 baguettes (x = 3) :', '1,10 + 1 × 3 = 4,10 €'] },
      { color: C.blue, title: 'Sans le signe ×', lines: ['3 × a = 3a', 'a × b = ab', '4 × (a − 2) = 4(a − 2)', '15 + 4 × a = 15 + 4a'] },
      { color: C.violet, title: 'Les carrés par cœur', table: true },
    ],
    tip: { emoji: '🧠', title: 'Le piège', text: <>2 × 3 n’est <strong>pas</strong> égal à 23, et a² n’est pas 2a.</> },
    build: buildEcrire,
  },
  evaluer: {
    label: 'Évaluer une expression littérale',
    icon: '=',
    desc: '6 exercices · remplacer une lettre par un nombre, tableau de valeurs, formules',
    title: 'Comment calculer la valeur d’une expression ?',
    intro: <>On <strong>évalue</strong> une expression littérale lorsqu’à chaque lettre on attribue une valeur.</>,
    steps: [
      { emoji: '✖️', color: C.blue, title: 'Remettre les ×', text: <>3c signifie <strong>3 × c</strong>, et c² signifie c × c.</> },
      { emoji: '🎯', color: C.green, title: 'Remplacer', text: <>On remplace <strong>chaque</strong> lettre par le nombre donné.</> },
      { emoji: '⚡', color: C.orange, title: 'Calculer', text: <>En respectant les priorités : parenthèses, puis multiplications et divisions, puis additions et soustractions.</> },
    ],
    videos: [{ url: 'https://www.youtube.com/shorts/2iw22jRDgtg', label: 'Vidéo : évaluer une expression' }],
    courseVideos: [{ base: '3_evaluer_expression', title: 'Vidéo du cours : évaluer une expression' }],
    illusTitle: '✨ Les exemples du cours',
    illus: [
      { color: C.green, title: 'Pour c = 8', lines: ['2 + c = 2 + 8 = 10', '3c = 3 × 8 = 24', '3 × (c − 4) = 3 × 4 = 12', 'c² = 8 × 8 = 64'] },
      { color: C.sky, title: 'Prix en fonction de n', lines: ['P = n × 4 + 3', 'n = 10 : P = 10 × 4 + 3 = 43'] },
    ],
    tip: { emoji: '🧠', title: 'Astuce', text: <>Récris d’abord l’expression avec tous les signes ×, puis remplace la lettre.</> },
    build: buildEvaluer,
  },
  tester: {
    label: 'Tester une égalité',
    icon: '⚖',
    desc: '6 exercices · les deux membres, vraie ou fausse, contre-exemple',
    title: 'Comment savoir si une égalité est vraie ?',
    intro: <>Une <strong>égalité</strong> a deux membres séparés par le signe =. Elle est vraie quand les deux membres ont la même valeur. Avec des lettres, elle peut être vraie pour certaines valeurs et fausse pour d’autres.</>,
    steps: [
      { emoji: '⬅️', color: C.blue, title: 'Gauche', text: <>On calcule le membre de gauche en remplaçant chaque lettre par le nombre donné.</> },
      { emoji: '➡️', color: C.green, title: 'Droite', text: <>On calcule <strong>séparément</strong> le membre de droite.</> },
      { emoji: '🔍', color: C.orange, title: 'Conclure', text: <>On observe si les deux résultats sont égaux, puis on conclut.</> },
    ],
    videos: [
      { url: 'https://www.youtube.com/watch?v=xZCXVgGT_Bk', label: 'Vidéo : tester une égalité (1)' },
      { url: 'https://www.youtube.com/watch?v=rDeNnniwYiU', label: 'Vidéo : tester une égalité (2)' },
    ],
    courseVideos: [{ base: '4_tester_egalite', title: 'Vidéo du cours : tester une égalité' }],
    illusTitle: '✨ Les exemples du cours : x + 2 = 2x − 3',
    illus: [
      { color: C.rose, title: 'Pour x = 8 : fausse', lines: ['x + 2 = 8 + 2 = 10', '2x − 3 = 16 − 3 = 13'] },
      { color: C.green, title: 'Pour x = 5 : vraie', lines: ['x + 2 = 5 + 2 = 7', '2x − 3 = 10 − 3 = 7'] },
    ],
    tip: { emoji: '🧠', title: 'Rédaction', text: <>Ne commence pas par écrire le signe = entre les deux membres : calcule-les <strong>chacun de leur côté</strong>.</> },
    build: buildTester,
  },
};

const MODES = Object.keys(SUBS) as Mode[];
/** Mini-jeu d'ouverture de chaque sous-quiz, au-dessus du rappel. */
const GAMES = { ecrire: NinjaStage, evaluer: LamaStage, tester: ChatStage } satisfies Record<Mode, unknown>;

export function CalculLitteralHub5eme({ accent }: { accent: string; accentSecondary?: string }) {
  const [mode, setMode] = useState<Mode | null>(null);
  if (mode === null) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 560, margin: '0 auto' }}>
        {MODES.map((m) => <ModeCard key={m} label={SUBS[m].label} icon={SUBS[m].icon} desc={SUBS[m].desc} accent={accent} onClick={() => setMode(m)} />)}
      </div>
    );
  }
  const s = SUBS[mode], Game = GAMES[mode];
  const back = () => {
    setMode(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const lesson = (
        <VividHero
          onBack={back}
          crumbs={[{ label: 'Calcul littéral', color: C.magenta }, { label: s.label, color: C.violet }]}
          title={s.title}
          intro={s.intro}
          steps={s.steps}
          videos={s.videos}
          extraVideo={s.courseVideos.map((v) => ({
            src: `/videos/Calcul_litteral_5e_${v.base}_web.mp4`,
            poster: `/videos/Calcul_litteral_5e_${v.base}_apercu.jpg`,
            title: v.title,
          }))}
          illusTitle={s.illusTitle}
          illus={
            <div className="pv-ex-list">
              {s.illus.map((it) => (
                <div key={it.title} className="pv-ex" style={{ borderColor: `${it.color}55`, background: `${it.color}12` }}>
                  <strong style={{ color: it.color, fontSize: 13 }}>{it.title}</strong>
                  {it.lines?.map((l, i) => <div key={i} className="pv-ex-line" style={{ whiteSpace: 'pre-wrap', minHeight: l ? undefined : 8 }}>{l}</div>)}
                  {it.table && <SquaresTable />}
                </div>
              ))}
            </div>
          }
        />
  );
  return (
    <VividPage<LitEx>
      key={mode}
      accent={accent}
      tabs={{ game: (goTrain) => <Game onBack={back} onStart={goTrain} />, lesson, onBack: back }}
      questionsOf={questionsOf}
      notionOf={(ex) => `${mode}:${ex.theme}`}
      tip={s.tip}
      build={s.build}
      themeFor={(ex) => THEMES[ex.theme]!}
      renderCard={renderLitCard}
    />
  );
}
