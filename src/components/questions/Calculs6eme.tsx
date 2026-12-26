import { useState } from 'react';
import {
  C, CardFooter, CardShell, Good, Inp, Retry, Scene, StepsCorrection, VividHero, VividPage, cardResult,
  type AnswerState, type CardResult, type CardTheme, type HeroStep,
} from './ProportionnaliteVividKit';
import { Choices, setAt } from './AnglesTypes';
import { AbyssesStage } from './AbyssesStage';
import { ChenilleStage } from './ChenilleStage';
import { FuseeStage } from './FuseeStage';
import { ManchotStage } from './ManchotStage';
import {
  buildAddSub, buildMultiply, buildRegles, buildVocabulaire, fr, parseNum, same,
  type AlignEx, type CalcEx, type FirstOpEx, type PosedEx, type RowsEx, type TableEx,
} from './calculs6emeData';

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
  words: th(C.violet, '🗣️', 'Aa', 'Vocabulaire', 'Somme, différence, produit…', 'Les mots du calcul', 1),
  compute: th(C.green, '🔢', '+', 'Calculer', 'Calculer à partir d’une phrase', 'Somme, produit, différence', 1),
  complete: th(C.blue, '✍️', '…', 'Compléter', 'Le mot qui manque', 'Phrases à compléter', 1),
  translate: th(C.orange, '🔁', '=', 'Traduire', 'De la phrase au calcul', 'Traduire une phrase', 2),
  missing: th(C.pink, '🕵️', '?', 'Chercher', 'Le nombre mystère', 'Nombre manquant', 3),
  leftRight: th(C.blue, '➡️', '→', 'Règle 1', 'De la gauche vers la droite', 'Additions et soustractions', 1),
  parentheses: th(C.violet, '🫧', '( )', 'Règle 2', 'Les parenthèses d’abord', 'Parenthèses', 2),
  priority: th(C.orange, '⚡', '×', 'Règle 3', 'La multiplication est prioritaire', 'Priorité de la multiplication', 2),
  mix: th(C.green, '🧩', '=', 'Calculer', 'Toutes les règles ensemble', 'Calculs mélangés', 3),
  trueFalse: th(C.pink, '🧐', '?', 'Vérifier', 'L’élève a-t-il raison ?', 'Vrai ou faux', 2),
  shopping: th(C.sky, '🛍️', '€', 'Problème', 'Le bon calcul pour le bon problème', 'Au marché', 3),
  align: th(C.violet, '📐', ',', 'Poser', 'La virgule sous la virgule', 'Bien poser', 1),
  posedAdd: th(C.green, '➕', '+', 'Poser', 'Additions en colonnes', 'Additions posées', 2),
  posedSub: th(C.orange, '➖', '−', 'Poser', 'Soustractions en colonnes', 'Soustractions posées', 2),
  regroupAdd: th(C.blue, '🤝', '+', 'Calcul mental', 'Regrouper les termes', 'Regrouper', 2),
  electricity: th(C.sky, '💡', 'kWh', 'Problème', 'La facture d’électricité', 'Électricité', 2),
  bells: th(C.pink, '🔔', 't', 'Problème', 'Les cloches de la cathédrale', 'Les cloches', 3),
  tableUp: th(C.green, '🚀', '×', '× 10, 100, 1 000', 'Multiplier par 10, 100, 1 000', '× 10, 100, 1 000', 1),
  tableDown: th(C.blue, '🔍', '×', '× 0,1 ; 0,01', 'Multiplier par 0,1 ; 0,01 ; 0,001', '× 0,1 ; 0,01 ; 0,001', 2),
  factor: th(C.violet, '🔑', '…', 'Retrouver', 'Le facteur caché', 'Facteur caché', 2),
  regroupMul: th(C.orange, '🤝', '×', 'Calcul mental', 'Regrouper les facteurs', 'Regrouper', 2),
  comma: th(C.pink, '📍', ',', 'La virgule', 'Placer la virgule', 'Placer la virgule', 2),
  order: th(C.sky, '🎯', '≈', 'Estimer', 'L’ordre de grandeur', 'Ordre de grandeur', 2),
  rental: th(C.violet, '🚗', '€', 'Problème', 'La location de voiture', 'Location', 3),
};

/** Indice donné avant le second essai, sans la réponse. */
const HINTS: Record<string, string> = {
  words: 'Addition → somme, soustraction → différence, multiplication → produit. On additionne des termes, on multiplie des facteurs.',
  compute: 'Repère le mot somme, différence ou produit : il donne l’opération.',
  complete: 'Fais les trois opérations avec les deux nombres et regarde laquelle donne le résultat.',
  translate: 'Somme → +, différence → −, produit → ×.',
  missing: 'Écris l’opération avec un point d’interrogation à la place du nombre cherché.',
  leftRight: 'Avec seulement des + et des −, on calcule de la gauche vers la droite.',
  parentheses: 'Commence par ce qui est entre parenthèses.',
  priority: 'La multiplication passe avant l’addition et la soustraction.',
  mix: 'D’abord les parenthèses, puis les multiplications, puis de gauche à droite.',
  trueFalse: 'Refais le calcul toi-même, la multiplication en premier.',
  shopping: 'Qu’achète-t-on, et en combien d’exemplaires ? Traduis l’histoire avant de calculer.',
  align: 'Regarde où se trouvent les deux virgules.',
  posedAdd: 'Virgule sous la virgule, puis de droite à gauche sans oublier les retenues.',
  posedSub: 'Ajoute des zéros pour avoir autant de décimales, puis calcule de droite à gauche avec les retenues.',
  regroupAdd: 'Cherche d’abord les deux termes dont la somme tombe juste.',
  electricity: 'Cherche-t-on un total ou une partie ? Total → addition, partie → soustraction.',
  bells: 'Le bronze est la somme des cloches ; le cuivre est ce qui reste quand on enlève l’étain.',
  tableUp: 'Chaque chiffre prend une place 10, 100 ou 1 000 fois plus grande.',
  tableDown: 'Multiplier par 0,1 revient à diviser par 10, par 0,01 à diviser par 100.',
  factor: 'Compare la place du premier chiffre avant et après.',
  regroupMul: 'Commence par les deux facteurs dont le produit est simple.',
  comma: 'Calcule un ordre de grandeur pour placer la virgule.',
  order: 'Arrondis chaque facteur à un nombre simple, puis multiplie.',
  rental: 'Il y a un prix par jour et un prix par kilomètre : calcule-les séparément.',
};

const mark = (ok: boolean) => <strong style={{ color: ok ? 'var(--correct)' : 'var(--wrong)' }}>{ok ? '✓' : '✗'}</strong>;

// ── Cards ────────────────────────────────────────────────────────────────────

function RowsCard({ index, exercise, theme, answer, onSubmit }: CardProps<RowsEx>) {
  const { rows } = exercise;
  const [vals, setVals] = useState<string[]>(() => rows.map(() => ''));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const oks = rows.map((r, i) => (r.options ? vals[i] === r.answer : same(parseNum(vals[i]!), parseNum(r.answer)!)));
  const [first, setFirst] = useState<boolean[] | null>(null);
  /** Au second essai, les réponses justes sont bloquées ; une réponse à deux choix ratée ne se rejoue pas. */
  const retriable = (i: number) => !first?.[i] && rows[i]!.options?.length !== 2;
  const validate = () => {
    if (vals.some((v) => v.trim() === '')) { setMissing(true); return; }
    if (!first && rows.some((r, i) => !oks[i] && r.options?.length !== 2)) { setFirst(oks); setMissing(false); return; }
    onSubmit(oks.every(Boolean), cardResult(oks, !!first));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status} result={answer.result}>
      <Scene theme={theme}>{exercise.intro}</Scene>
      <div className="ag-rows">
        {rows.map((r, i) => (
          <div key={i} className="ag-row">
            <span className="ag-row-name">{r.prompt}</span>
            {r.options ? (
              <Choices options={r.options.map((o) => ({ id: o, label: o }))} value={vals[i] || null} onChange={(v) => setVals(setAt(i, v as string))} disabled={disabled || (!!first && !retriable(i))} expected={r.answer} color={theme.color} />
            ) : (
              <span className="ag-deg">
                <Inp value={vals[i]!} onChange={(v) => setVals(setAt(i, v))} disabled={disabled || (!!first && !retriable(i))} color={theme.color} label={r.prompt} />
                {r.after && <span>{r.after}</span>}
                {disabled && mark(oks[i]!)}
              </span>
            )}
            {!disabled && first && mark(first[i]!)}
          </div>
        ))}
      </div>
      {!disabled && first && <Retry><span>💡 {HINTS[exercise.theme]}</span></Retry>}
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Réponds à toutes les questions." />
      {disabled && <StepsCorrection color={theme.color} steps={rows.map((r) => <>{r.explain}</>)} />}
    </CardShell>
  );
}

/** Splits a number into [integer digits, decimal digits]. */
const parts = (x: number): [string, string] => {
  const [i, d = ''] = String(x).split('.');
  return [i!, d];
};

function Posed({ item, value, onChange, disabled, locked, color }: {
  item: PosedEx['items'][number]; value: string[]; onChange: (v: string[]) => void; disabled: boolean; locked: boolean; color: string;
}) {
  const all = [...item.nums, item.result].map(parts);
  const wi = Math.max(...all.map((p) => p[0].length));
  const wd = Math.max(...item.nums.map((x) => parts(x)[1].length));
  const expected = parts(item.result)[0].padStart(wi, ' ') + parts(item.result)[1].padEnd(wd, '0');
  const cell: React.CSSProperties = { width: 26, textAlign: 'center', fontFamily: "'DM Mono', monospace", fontSize: 18 };
  const comma = (show: boolean) => <td style={{ width: 10, fontFamily: "'DM Mono', monospace", fontSize: 18 }}>{show ? ',' : ''}</td>;
  return (
    <table style={{ margin: '0 auto', borderCollapse: 'collapse' }}>
      <tbody>
        {item.nums.map((x, r) => {
          const [i, d] = parts(x);
          return (
            <tr key={r}>
              <td style={cell}>{r > 0 ? item.op : ''}</td>
              {i.padStart(wi, ' ').split('').map((c, k) => <td key={k} style={cell}>{c.trim()}</td>)}
              {comma(d !== '')}
              {d.padEnd(wd, ' ').split('').map((c, k) => <td key={`d${k}`} style={cell}>{c.trim()}</td>)}
            </tr>
          );
        })}
        <tr>
          <td style={{ ...cell, color }}>=</td>
          {value.map((v, k) => {
            const ok = v === expected[k]!.trim() || (expected[k] === ' ' && (v === '' || v === '0'));
            const border = !disabled ? `${color}88` : ok ? 'var(--correct)' : 'var(--wrong)';
            return [
              k === wi ? <td key="c" style={{ fontSize: 18 }}>,</td> : null,
              <td key={k} style={{ padding: 1 }}>
                <input
                  inputMode="numeric" maxLength={1} value={v} disabled={disabled || locked} aria-label={`Chiffre ${k + 1} du résultat`}
                  onChange={(e) => {
                    const c = e.target.value.replace(/\D/g, '').slice(-1);
                    onChange(value.map((x, j) => (j === k ? c : x)));
                    // on calcule de droite à gauche : le curseur passe à la case de gauche
                    if (c) (e.target.closest('tr')?.querySelectorAll('input')[k - 1] as HTMLInputElement | undefined)?.focus();
                  }}
                  style={{ width: 26, height: 34, padding: 0, textAlign: 'center', fontFamily: "'DM Mono', monospace", fontSize: 18, borderRadius: 7, border: `2px solid ${border}`, background: 'var(--surface2)', color: 'var(--text)' }}
                />
              </td>,
            ];
          })}
        </tr>
      </tbody>
    </table>
  );
}

function PosedCard({ index, exercise, theme, answer, onSubmit }: CardProps<PosedEx>) {
  const { items } = exercise;
  const width = (it: PosedEx['items'][number]) =>
    Math.max(...[...it.nums, it.result].map((x) => parts(x)[0].length)) + Math.max(...it.nums.map((x) => parts(x)[1].length));
  const [vals, setVals] = useState<string[][]>(() => items.map((it) => Array.from({ length: width(it) }, () => '')));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  // the comma is printed in the grid: the digits alone give the number
  const oks = items.map((it, i) => {
    const wd = Math.max(...it.nums.map((x) => parts(x)[1].length));
    const digits = vals[i]!.map((d) => d || ' ').join('');
    const txt = `${digits.slice(0, digits.length - wd)}.${digits.slice(digits.length - wd)}`;
    return same(parseNum(txt.trim()), it.result) && !/\d\s+\d/.test(digits);
  });
  const [first, setFirst] = useState<boolean[] | null>(null);
  const validate = () => {
    if (vals.some((v) => v.every((d) => d === ''))) { setMissing(true); return; }
    if (!first && !oks.every(Boolean)) { setFirst(oks); setMissing(false); return; }
    onSubmit(oks.every(Boolean), cardResult(oks, !!first));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status} result={answer.result}>
      <Scene theme={theme}>{exercise.intro}</Scene>
      <div className="ag-grid">
        {items.map((it, i) => (
          <div key={i} className="ag-cell">
            <div className="ag-row-name ag-mono">{it.nums.map(fr).join(` ${it.op} `)} {disabled ? mark(oks[i]!) : first && mark(first[i]!)}</div>
            <Posed item={it} value={vals[i]!} onChange={(v) => setVals(setAt(i, v))} disabled={disabled} locked={!!first?.[i]} color={theme.color} />
          </div>
        ))}
      </div>
      {!disabled && first && <Retry><span>💡 {HINTS[exercise.theme]}</span></Retry>}
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Remplis les trois grilles." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={items.map((it) => <>{it.nums.map(fr).join(` ${it.op} `)} = <Good>{fr(it.result)}</Good></>)}
          conclusion={<>On aligne les unités sous les unités, les dixièmes sous les dixièmes, et on commence par la droite.</>}
        />
      )}
    </CardShell>
  );
}

function TableCard({ index, exercise, theme, answer, onSubmit }: CardProps<TableEx>) {
  const { rows, cols } = exercise;
  const [vals, setVals] = useState<string[][]>(() => rows.map(() => cols.map(() => '')));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const oks = rows.map((x, i) => cols.map((k, j) => same(parseNum(vals[i]![j]!), Math.round(x * k * 1e6) / 1e6)));
  const [first, setFirst] = useState<boolean[][] | null>(null);
  const validate = () => {
    if (vals.some((r) => r.some((v) => v.trim() === ''))) { setMissing(true); return; }
    const flat = oks.flat();
    if (!first && !flat.every(Boolean)) { setFirst(oks); setMissing(false); return; }
    onSubmit(flat.every(Boolean), cardResult(flat, !!first));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status} result={answer.result}>
      <Scene theme={theme}>{exercise.intro}</Scene>
      <div style={{ overflowX: 'auto' }}>
        <table className="ag-table">
          <thead>
            <tr><th />{cols.map((k) => <th key={k}>× {fr(k)}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((x, i) => (
              <tr key={i}>
                <th>{fr(x)}</th>
                {cols.map((k, j) => (
                  <td key={j} style={disabled || first ? { background: (disabled ? oks : first!)[i]![j] ? 'rgba(74,222,128,0.16)' : 'rgba(248,113,113,0.16)' } : undefined}>
                    <input
                      type="text" inputMode="decimal" className="pv-inp" style={{ width: 96, '--pv-c': theme.color } as React.CSSProperties}
                      value={vals[i]![j]} disabled={disabled || !!first?.[i]![j]} aria-label={`${fr(x)} fois ${fr(k)}`}
                      onChange={(e) => setVals(setAt(i, vals[i]!.map((v, n) => (n === j ? e.target.value : v))))}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!disabled && first && <Retry><span>💡 {HINTS[exercise.theme]}</span></Retry>}
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Remplis toutes les cases." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          steps={rows.map((x) => <>{cols.map((k, j) => <span key={k}>{j > 0 && ' · '}{fr(x)} × {fr(k)} = <Good>{fr(x * k)}</Good></span>)}</>)}
        />
      )}
    </CardShell>
  );
}

function FirstOpCard({ index, exercise, theme, answer, onSubmit }: CardProps<FirstOpEx>) {
  const { items } = exercise;
  const [sel, setSel] = useState<(number | null)[]>(() => items.map(() => null));
  const [step, setStep] = useState<string[]>(() => items.map(() => ''));
  const [res, setRes] = useState<string[]>(() => items.map(() => ''));
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  const okSel = items.map((it, i) => sel[i] === it.first);
  const okStep = items.map((it, i) => same(parseNum(step[i]!), it.step));
  const okRes = items.map((it, i) => same(parseNum(res[i]!), it.result));
  const [first, setFirst] = useState<{ sel: boolean; step: boolean; res: boolean }[] | null>(null);
  const validate = () => {
    if (sel.some((v) => v === null) || [...step, ...res].some((v) => v.trim() === '')) { setMissing(true); return; }
    const flat = [...okSel, ...okStep, ...okRes];
    if (!first && !flat.every(Boolean)) { setFirst(items.map((_, i) => ({ sel: okSel[i]!, step: okStep[i]!, res: okRes[i]! }))); setMissing(false); return; }
    onSubmit(flat.every(Boolean), cardResult(flat, !!first));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status} result={answer.result}>
      <Scene theme={theme}>{exercise.intro}</Scene>
      <div className="ag-rows">
        {items.map((it, i) => (
          <div key={i} className="ag-cell" style={{ alignItems: 'stretch' }}>
            <div className="ag-row" style={{ justifyContent: 'center', gap: 6 }}>
              <span className="ag-mono">{it.name} =</span>
              {it.tokens.map((t, k) => {
                if (!['+', '−', '×'].includes(t)) return <span key={k} className="ag-mono" style={{ minWidth: 0, fontSize: 20 }}>{t}</span>;
                const chosen = sel[i] === k;
                let style: React.CSSProperties = chosen ? { borderColor: theme.color, background: `${theme.color}33` } : {};
                if (disabled) style = k === it.first ? { borderColor: 'var(--correct)', background: 'rgba(74,222,128,0.18)' } : chosen ? { borderColor: 'var(--wrong)', background: 'rgba(248,113,113,0.16)' } : { opacity: 0.45 };
                return (
                  <button key={k} type="button" className="ag-chip" style={{ padding: '2px 12px', ...style }} disabled={disabled || !!first?.[i]!.sel} aria-pressed={chosen} onClick={() => setSel(setAt<number | null>(i, k))}>
                    {t}
                  </button>
                );
              })}
            </div>
            <div className="ag-row" style={{ justifyContent: 'center' }}>
              <span className="ag-deg">1ᵉʳ calcul : <Inp value={step[i]!} onChange={(v) => setStep(setAt(i, v))} disabled={disabled || !!first?.[i]!.step} color={theme.color} label={`Premier calcul de ${it.name}`} />{disabled ? mark(okStep[i]!) : first && mark(first[i]!.step)}</span>
              <span className="ag-deg">{it.name} = <Inp value={res[i]!} onChange={(v) => setRes(setAt(i, v))} disabled={disabled || !!first?.[i]!.res} color={theme.color} label={`Résultat de ${it.name}`} />{disabled ? mark(okRes[i]!) : first && mark(first[i]!.res)}</span>
            </div>
          </div>
        ))}
      </div>
      {!disabled && first && <Retry><span>💡 {HINTS[exercise.theme]}</span></Retry>}
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Choisis un signe et remplis les deux cases de chaque calcul." />
      {disabled && (
        <StepsCorrection
          color={theme.color}
          labels={items.map((it) => it.name)}
          steps={items.map((it) => <>{it.why} {it.tokens.join(' ')} : on trouve d'abord <Good>{it.step}</Good>, puis <Good>{it.result}</Good>.</>)}
        />
      )}
    </CardShell>
  );
}

function AlignCard({ index, exercise, theme, answer, onSubmit }: CardProps<AlignEx>) {
  const [sel, setSel] = useState<number | null>(null);
  const [missing, setMissing] = useState(false);
  const disabled = answer.status !== 'pending';
  /** Disposition choisie à tort au premier essai. */
  const [first, setFirst] = useState<number | null>(null);
  const validate = () => {
    if (sel === null) { setMissing(true); return; }
    const ok = exercise.layouts[sel]!.ok;
    if (first === null && !ok) { setFirst(sel); setSel(null); setMissing(false); return; }
    onSubmit(ok, cardResult([ok], first !== null));
  };
  return (
    <CardShell index={index} theme={theme} status={answer.status} result={answer.result}>
      <Scene theme={theme}>On veut calculer <strong>{exercise.calc}</strong>. {exercise.intro}</Scene>
      <div className="ag-grid">
        {exercise.layouts.map((l, i) => {
          let style: React.CSSProperties = sel === i ? { borderColor: theme.color, background: `${theme.color}26` } : {};
          if (disabled) style = l.ok ? { borderColor: 'var(--correct)', background: 'rgba(74,222,128,0.14)' } : sel === i ? { borderColor: 'var(--wrong)', background: 'rgba(248,113,113,0.14)' } : { opacity: 0.4 };
          return (
            <button key={i} type="button" className="ag-chip" disabled={disabled || first === i} aria-pressed={sel === i} onClick={() => setSel(i)} style={{ padding: 16, ...style }}>
              <pre style={{ margin: 0, fontFamily: "'DM Mono', monospace", fontSize: 18, textAlign: 'left', display: 'inline-block', borderBottom: '2px solid var(--muted)', paddingBottom: 6 }}>{l.text}</pre>
            </button>
          );
        })}
      </div>
      {!disabled && first !== null && <Retry><span>💡 {HINTS[exercise.theme]}</span></Retry>}
      <CardFooter disabled={disabled} status={answer.status} color={theme.color} onValidate={validate} showMissing={missing} missingText="Choisis une opération." />
      {disabled && <StepsCorrection color={theme.color} steps={[<>La <Good>virgule est sous la virgule</Good> : unités sous les unités, dixièmes sous les dixièmes.</>]} />}
    </CardShell>
  );
}

function renderCard(ex: CalcEx, i: number, p: Omit<CardProps<unknown>, 'index' | 'exercise'>) {
  switch (ex.kind) {
    case 'rows': return <RowsCard index={i} exercise={ex} {...p} />;
    case 'posed': return <PosedCard index={i} exercise={ex} {...p} />;
    case 'table': return <TableCard index={i} exercise={ex} {...p} />;
    case 'firstop': return <FirstOpCard index={i} exercise={ex} {...p} />;
    case 'align': return <AlignCard index={i} exercise={ex} {...p} />;
  }
}

// ── Rappels ──────────────────────────────────────────────────────────────────

interface Rappel {
  crumbs: [string, string];
  title: string;
  intro: React.ReactNode;
  steps: HeroStep[];
  illusTitle: string;
  illus: React.ReactNode;
  tip: { emoji: string; title: string; text: React.ReactNode };
  build: () => CalcEx[];
  /** Vidéo du cours : nom commun des fichiers de public/videos et titre affiché. */
  video: { base: string; title: string };
}

const Lines = ({ items }: { items: { color: string; title: string; lines: string[] }[] }) => (
  <div className="pv-ex-list">
    {items.map((it) => (
      <div key={it.title} className="pv-ex" style={{ borderColor: `${it.color}55`, background: `${it.color}12` }}>
        <strong style={{ color: it.color, fontSize: 13 }}>{it.title}</strong>
        {it.lines.map((l) => <div key={l} className="pv-ex-line" style={{ whiteSpace: 'pre' }}>{l}</div>)}
      </div>
    ))}
  </div>
);

export type CalcMode = 'vocabulaire' | 'regles' | 'additionner' | 'multiplier';

const RAPPELS: Record<CalcMode, Rappel> = {
  vocabulaire: {
    crumbs: ['Vocabulaire et règles', '🗣️ Vocabulaire'],
    title: 'Comment s’appellent les nombres et les résultats ?',
    intro: <>Chaque opération a son <strong>vocabulaire</strong> : le connaître permet de traduire une phrase en calcul.</>,
    steps: [
      { emoji: '➕', color: C.green, title: 'Addition', text: <>On ajoute des <strong>termes</strong>. Le résultat est la <strong>somme</strong>.</> },
      { emoji: '➖', color: C.orange, title: 'Soustraction', text: <>On soustrait des <strong>termes</strong>. Le résultat est la <strong>différence</strong>.</> },
      { emoji: '✖️', color: C.blue, title: 'Multiplication', text: <>On multiplie des <strong>facteurs</strong>. Le résultat est le <strong>produit</strong>.</> },
    ],
    illusTitle: '✨ Les exemples du cours',
    illus: <Lines items={[
      { color: C.green, title: 'La somme', lines: ['36,3 + 43,96 = 80,26'] },
      { color: C.orange, title: 'La différence', lines: ['29,13 − 12,6 = 16,53'] },
      { color: C.blue, title: 'Le produit', lines: ['844,7 × 3,68 = 3 108,496'] },
    ]} />,
    tip: { emoji: '🧠', title: 'Astuce', text: <>Dans « la somme de 7 et du nombre 9 », le mot <strong>somme</strong> te dit tout de suite quelle opération faire.</> },
    build: buildVocabulaire,
    video: { base: 'Calculs_6e_1_vocabulaire', title: 'Vidéo du cours : vocabulaire' },
  },
  regles: {
    crumbs: ['Vocabulaire et règles', '📏 Règles de calcul'],
    title: 'Dans quel ordre effectuer les calculs ?',
    intro: <>Le résultat dépend de l’<strong>ordre</strong> des calculs : il y a donc des règles que tout le monde suit.</>,
    steps: [
      { emoji: '➡️', color: C.blue, title: 'Règle 1', text: <>Quand il n’y a <strong>que</strong> des additions et des soustractions, on calcule de la <strong>gauche vers la droite</strong>.</> },
      { emoji: '🫧', color: C.violet, title: 'Règle 2', text: <>On commence par les calculs <strong>entre parenthèses</strong>.</> },
      { emoji: '⚡', color: C.orange, title: 'Règle 3', text: <>La <strong>multiplication</strong> est effectuée avant l’addition et la soustraction.</> },
    ],
    illusTitle: '✨ Un exemple par règle',
    illus: <Lines items={[
      { color: C.blue, title: 'Gauche → droite', lines: ['A = 45 + 5 − 2', 'A = 50 − 2', 'A = 48'] },
      { color: C.violet, title: 'Parenthèses', lines: ['C = 45 − (5 + 2)', 'C = 45 − 7', 'C = 38'] },
      { color: C.orange, title: 'Multiplication d’abord', lines: ['E = 4 + 5 × 7', 'E = 4 + 35', 'E = 39'] },
    ]} />,
    tip: { emoji: '🧠', title: 'Le piège', text: <>3 + 10 × 7 ne vaut pas 91 mais <strong>73</strong> : on calcule d’abord 10 × 7.</> },
    build: buildRegles,
    video: { base: 'Calculs_6e_2_regles_de_calcul', title: 'Vidéo du cours : règles de calcul' },
  },
  additionner: {
    crumbs: ['Nombres décimaux', '➕ Additionner et soustraire'],
    title: 'Comment additionner et soustraire des décimaux ?',
    intro: <>Dans une <strong>somme</strong>, on peut changer l’ordre des termes et les regrouper. On ne peut <strong>pas</strong> changer l’ordre des termes d’une soustraction.</>,
    steps: [
      { emoji: '📐', color: C.violet, title: 'Aligner', text: <>Unités sous les unités, dixièmes sous les dixièmes : la <strong>virgule sous la virgule</strong>.</> },
      { emoji: '➡️', color: C.blue, title: 'Commencer à droite', text: <>On peut ajouter des <strong>0</strong> pour avoir le même nombre de décimales, puis on calcule de droite à gauche.</> },
      { emoji: '🔟', color: C.orange, title: 'Retenues', text: <>On utilise des <strong>retenues</strong> si nécessaire.</> },
    ],
    illusTitle: '✨ Les exemples du cours',
    illus: <Lines items={[
      { color: C.green, title: 'Addition posée', lines: ['   478,30', '+  124,07', '+   49,15', '=  651,52'] },
      { color: C.orange, title: 'Soustraction posée', lines: ['   674,51', '−   78,10', '=  596,41'] },
      { color: C.blue, title: 'Regrouper', lines: ['2,3 + 4,9 + 1,7', '= (2,3 + 1,7) + 4,9', '= 4 + 4,9 = 8,9'] },
    ]} />,
    tip: { emoji: '🧠', title: 'Astuce', text: <>Cherche d’abord les termes dont la somme « tombe juste », comme 2,3 et 1,7.</> },
    build: buildAddSub,
    video: { base: 'Calculs_6e_3_addition_soustraction', title: 'Vidéo du cours : addition et soustraction de décimaux' },
  },
  multiplier: {
    crumbs: ['Nombres décimaux', '✖️ Multiplier'],
    title: 'Comment multiplier des nombres décimaux ?',
    intro: <>Dans un <strong>produit</strong>, on peut changer l’ordre des facteurs et les regrouper : A = 1,5 × 5,1 × 2 = 3 × 5,1 = 15,3.</>,
    steps: [
      { emoji: '🚀', color: C.green, title: '× 10, 100, 1 000', text: <>Chaque chiffre prend une place <strong>10, 100 ou 1 000 fois plus grande</strong>.</> },
      { emoji: '🔍', color: C.blue, title: '× 0,1 ; 0,01', text: <>Multiplier par <strong>0,1</strong> revient à diviser par 10, par <strong>0,01</strong> à diviser par 100.</> },
      { emoji: '🤝', color: C.orange, title: 'Regrouper', text: <>Des produits utiles : 2 × 5 = 10, 4 × 25 = 100, 8 × 125 = 1 000.</> },
    ],
    illusTitle: '✨ Les exemples du cours',
    illus: <Lines items={[
      { color: C.green, title: 'Vers la gauche', lines: ['21,783 × 10    = 217,83', '21,783 × 100   = 2 178,3', '21,783 × 1 000 = 21 783'] },
      { color: C.blue, title: 'Vers la droite', lines: ['32,4 × 0,1   = 3,24', '32,4 × 0,01  = 0,324', '32,4 × 0,001 = 0,032 4'] },
    ]} />,
    tip: { emoji: '🧠', title: 'Vérifie', text: <>Calcule un <strong>ordre de grandeur</strong> : 2,1 × 98 est proche de 2 × 100 = 200.</> },
    build: buildMultiply,
    video: { base: 'Calculs_6e_4_multiplication', title: 'Vidéo du cours : multiplication de décimaux' },
  },
};

/** Mini-jeu d'ouverture de chaque sous-quiz, au-dessus du rappel. */
const GAMES = { vocabulaire: ManchotStage, regles: AbyssesStage, additionner: FuseeStage, multiplier: ChenilleStage } satisfies Record<CalcMode, unknown>;

/** Nombre de questions notées dans une mission. */
const questionsOf = (ex: CalcEx) => {
  switch (ex.kind) {
    case 'rows': return ex.rows.length;
    case 'posed': return ex.items.length;
    case 'table': return ex.rows.length * ex.cols.length;
    case 'firstop': return ex.items.length * 3;
    case 'align': return 1;
  }
};

export function CalculsPage({ mode, accent, onBack }: { mode: CalcMode; accent: string; onBack: () => void }) {
  const r = RAPPELS[mode], Game = GAMES[mode];
  return (
    <VividPage<CalcEx>
      key={mode}
      accent={accent}
      tabs={{
        game: (goTrain) => <Game onBack={onBack} onStart={goTrain} />,
        onBack,
        lesson: (
          <VividHero
            onBack={onBack}
            crumbs={[{ label: r.crumbs[0], color: C.green }, { label: r.crumbs[1], color: C.violet }]}
            title={r.title}
            intro={r.intro}
            steps={r.steps}
            videos={[]}
            extraVideo={{ src: `/videos/${r.video.base}_web.mp4`, poster: `/videos/${r.video.base}_apercu.jpg`, title: r.video.title }}
            illusTitle={r.illusTitle}
            illus={r.illus}
          />
        ),
      }}
      questionsOf={questionsOf}
      notionOf={(ex) => `${mode}:${ex.theme}`}
      tip={r.tip}
      build={r.build}
      themeFor={(ex) => THEMES[ex.theme]!}
      renderCard={renderCard}
    />
  );
}
