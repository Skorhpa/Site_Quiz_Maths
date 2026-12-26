/**
 * 5ème, chapitre 6 « Calcul littéral » — pure data and random generators for the three sub-quizzes:
 * écrire (parties I et II du cours), évaluer (III), tester une égalité (IV).
 */
import { pick, randInt, shuffle } from './anglesData';

// ── Numbers and expressions ──────────────────────────────────────────────────

const round = (x: number) => Math.round(x * 1e6) / 1e6;

/** French writing: decimal comma, real minus sign, thin space every three digits. */
export function fr(x: number): string {
  const [int, dec] = String(Math.abs(round(x))).split('.');
  const grouped = int!.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  return `${round(x) < 0 ? '−' : ''}${dec ? `${grouped},${dec}` : grouped}`;
}

/** Reads « −17 », « 3,5 » or « 1 000 ». Returns null if it is not a number. */
export function parseSigned(v: string): number | null {
  const s = v.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(',', '.');
  if (!/^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  return Number(s);
}

/** Same spelling for « 3 × a », « 3*A » and « a^2 » / « a² ». `xIsTimes`: the expression has no letter x. */
export function normExpr(v: string, xIsTimes = false): string {
  let s = v.toLowerCase().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/[*·.]/g, '×').replace(/\^2/g, '²').replace(/\^3/g, '³');
  if (xIsTimes) s = s.replace(/x/g, '×');
  return s;
}

// ── Exercise shapes ──────────────────────────────────────────────────────────

/** A question line: buttons when `options` is given, otherwise a number input or an expression input. */
export interface LitRow {
  prompt: string;
  answer: string;
  explain: string;
  /** Aide donnée avant le second essai, sans la réponse. */
  hint?: string;
  options?: string[];
  /** Accepted spellings: the input is read as an expression instead of a number. */
  accept?: string[];
  after?: string;
}

export interface RowsEx { kind: 'rows'; theme: string; intro: string; rows: LitRow[] }
export interface TableEx {
  kind: 'table';
  theme: string;
  intro: string;
  letter: string;
  values: number[];
  lines: { label: string; results: number[] }[];
  /** Asked under the table: for which value is the equality true? */
  solution?: number;
  explain: string[];
}
export interface TestEx {
  kind: 'test';
  theme: string;
  intro: string;
  items: { equality: string; when: string; left: number; right: number; leftWork: string; rightWork: string }[];
}

export type LitEx = RowsEx | TableEx | TestEx;

const rows = (theme: string, intro: string, list: LitRow[]): RowsEx => ({ kind: 'rows', theme, intro, rows: list });
const num = (prompt: string, value: number, explain: string, after?: string): LitRow => ({ prompt, answer: fr(value), explain, after });
const qcm = (prompt: string, options: string[], answer: string, explain: string): LitRow => ({ prompt, options, answer, explain });
const expr = (prompt: string, explain: string, ...accept: string[]): LitRow => ({ prompt, answer: accept[0]!, accept, explain });
const some = <T,>(list: readonly T[], n: number) => shuffle(list).slice(0, n);

// ── I et II. Écrire une expression littérale ─────────────────────────────────

const YES_NO = ['Oui', 'Non'];
const hinted = (hint: string, list: LitRow[]): LitRow[] => list.map((r) => ({ hint, ...r }));

function genRecognize(): RowsEx {
  const a = randInt(2, 9), b = randInt(11, 30), c = randInt(2, 9);
  const yes = [`${a} × x + ${b}`, `${b} − y`, `L × l`, `${a}(n + ${c})`, `t²`, `${a}ab`, `${b} : d`];
  const no = [`${a} × ${b} + ${c}`, `${b} − ${a} × ${c}`, `(${a} + ${b}) × ${c}`, `${a}²`, `${b},5 + ${a}`];
  const list = shuffle([
    ...some(yes, 3).map((e) => qcm(e, YES_NO, 'Oui', `${e} contient au moins une lettre qui désigne un nombre : c’est une expression littérale.`)),
    ...some(no, 2).map((e) => qcm(e, YES_NO, 'Non', `${e} ne contient que des nombres : c’est un calcul numérique.`)),
  ]);
  return rows('recognize', 'Est-ce une expression littérale ?', list);
}

function genSituation(): RowsEx {
  const price = pick([3, 4, 5, 6]), fee = pick([2, 7, 8, 9]);
  const scene = pick([
    { one: 'un pain au chocolat à 1,10 € et des baguettes à 1 € l’une', letter: 'x', ok: '1,10 + 1 × x', wrong: ['1,10 × x + 1', '(1,10 + 1) × x', '1,10 + 1 + x'], count: 'de baguettes' },
    { one: `des clefs USB à ${price} € l’une, avec ${fee} € de livraison`, letter: 'n', ok: `n × ${price} + ${fee}`, wrong: [`n × ${fee} + ${price}`, `(${price} + ${fee}) × n`, `n + ${price} + ${fee}`], count: 'de clefs' },
    { one: `une entrée au parc à ${fee} € et des tours de manège à ${price} € l’un`, letter: 't', ok: `${fee} + ${price} × t`, wrong: [`${fee} × t + ${price}`, `(${fee} + ${price}) × t`, `${fee} + ${price} + t`], count: 'de tours' },
  ]);
  const n = randInt(3, 8);
  return rows('situation', `On achète ${scene.one}. La lettre ${scene.letter} désigne le nombre ${scene.count}.`, [
    { ...qcm('Quelle expression donne le prix à payer, en euros ?', shuffle([scene.ok, ...scene.wrong]), scene.ok, `On paie une seule fois le prix fixe, puis le prix unitaire × ${scene.letter} : ${scene.ok}.`), hint: `Qu’est-ce qu’on paie une seule fois ? Qu’est-ce qu’on paie ${scene.letter} fois ?` },
    qcm(`Que désigne ici la lettre ${scene.letter} ?`, shuffle(['un nombre', 'un objet', 'un prix en euros']), 'un nombre', `Une lettre désigne un nombre : ici, le nombre ${scene.count}.`),
    qcm(`Si ${scene.letter} = ${n}, on remplace ${scene.letter} par…`, shuffle([String(n), `${n} €`, String(n + 1)]), String(n), `On remplace la lettre par le nombre qu’elle désigne : ${n}.`),
  ]);
}

const HELP = 'Écris le résultat sans le signe ×.';

function genRemoveTimes(): RowsEx {
  const [a, b, c] = some(['a', 'b', 'c', 'y', 'm', 't'], 3) as [string, string, string];
  const k = randInt(3, 9), p = randInt(11, 40), q = randInt(2, 9);
  const list: LitRow[] = [
    expr(`${k} × ${a} =`, `On supprime × entre un nombre et une lettre : ${k}${a}.`, `${k}${a}`),
    expr(`${a} × ${p} =`, `Le nombre s’écrit devant la lettre : ${p}${a}.`, `${p}${a}`),
    expr(`${b} × ${c} =`, `On supprime × entre deux lettres : ${b}${c}.`, `${b}${c}`, `${c}${b}`),
    expr(`${k} × (${a} − ${q}) =`, `On supprime × devant une parenthèse : ${k}(${a} − ${q}).`, `${k}(${a}-${q})`),
    expr(`${p} + ${k} × ${a} =`, `Seul le signe × disparaît : ${p} + ${k}${a}.`, `${p}+${k}${a}`, `${k}${a}+${p}`),
    expr(`${k} × ${a} + ${q} × ${b} =`, `${k}${a} + ${q}${b}.`, `${k}${a}+${q}${b}`, `${q}${b}+${k}${a}`),
    expr(`${a} × ${b} + ${k} × ${q} =`, `Entre deux nombres, on calcule : ${a}${b} + ${k * q}. On ne supprime jamais × entre deux nombres.`,
      `${a}${b}+${k * q}`, `${b}${a}+${k * q}`, `${k * q}+${a}${b}`, `${k * q}+${b}${a}`, `${a}${b}+${k}×${q}`),
  ];
  return rows('remove', HELP, hinted('Entre quoi est placé chaque signe × ? On le supprime devant une lettre ou une parenthèse, jamais entre deux nombres.', some(list, 5)));
}

function genRegroup(): RowsEx {
  const letters = some(['a', 'b', 'c', 'n'], 3);
  const make = (l: string, i: number): LitRow => {
    const x = randInt(2, 5), y = randInt(3, 9);
    const shown = [`${x} × ${y} × ${l}`, `${x} × ${l} × ${y}`, `${l} × ${x} × ${y}`][i]!;
    return expr(`${shown} =`, `On multiplie les nombres entre eux : ${x} × ${y} = ${x * y}, puis on écrit ${x * y}${l}.`, `${x * y}${l}`);
  };
  return rows('regroup', 'Simplifie le plus possible : calcule d’abord le produit des nombres.', hinted('Commence par multiplier les deux nombres entre eux, puis écris le résultat devant la lettre.', letters.map(make)));
}

function genSpecial(): RowsEx {
  const [a, b, c, d] = some(['a', 'b', 'c', 'y', 'z'], 4) as [string, string, string, string];
  return rows('special', 'Donne l’écriture la plus simple possible.', hinted('Que se passe-t-il quand on multiplie par 1 ? Et par 0 ?', shuffle([
    expr(`${a} × 1 =`, `Multiplier par 1 ne change rien : on écrit ${a} et non 1${a}.`, a),
    expr(`1 × ${b} =`, `On écrit ${b} plutôt que 1${b}.`, b),
    expr(`${c} × 0 =`, 'Un produit dont un facteur est 0 vaut 0.', '0'),
    expr(`0 × ${d} =`, 'On écrit 0 plutôt que 0 multiplié par une lettre.', '0'),
  ])));
}

function genPowers(): RowsEx {
  const [a, b] = some(['a', 'n', 'c', 'y'], 2) as [string, string];
  const k = randInt(3, 9);
  const d = pick(['1,5', '2,5', '0,4']);
  return rows('powers', 'Récris avec un carré ou un cube. Pour taper ² ou ³, tu peux écrire ^2 ou ^3.', hinted('Compte les facteurs égaux : deux pour un carré, trois pour un cube.', shuffle([
    expr(`${k} × ${k} =`, `Deux facteurs égaux à ${k} : ${k}².`, `${k}²`),
    expr(`${a} × ${a} =`, `${a} × ${a} = ${a}². Attention, ce n’est pas 2${a}.`, `${a}²`),
    expr(`${b} × ${b} × ${b} =`, `Trois facteurs égaux à ${b} : ${b}³.`, `${b}³`),
    expr(`${d} × ${d} × ${d} =`, `Trois facteurs égaux à ${d} : ${d}³.`, `${d}³`),
  ])));
}

function genExpand(): RowsEx {
  const list: LitRow[] = [
    expr('2(L + l) =', '2 × (L + l) : le signe × est caché devant la parenthèse.', '2×(l+l)'),
    expr('2πR =', 'Deux signes × sont cachés : 2 × π × R.', '2×π×r', '2×pi×r'),
    expr('7ab =', '7 × a × b.', '7×a×b', '7×b×a'),
    expr('a² + 5b =', 'a² = a × a, et 5b = 5 × b.', 'a×a+5×b', '5×b+a×a'),
    expr('4c³ =', 'c³ = c × c × c, donc 4c³ = 4 × c × c × c.', '4×c×c×c'),
    expr('3n(n + 2) =', '3 × n × (n + 2).', '3×n×(n+2)'),
  ];
  return rows('expand', 'Récris en plaçant tous les signes × sous-entendus (tu peux taper * ou x à la place de ×).', hinted('Un signe × est caché entre un nombre et une lettre, entre deux lettres et devant une parenthèse. a² vaut a × a.', some(list, 3)));
}

function genSquares(): TableEx {
  const values = some([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 6);
  return {
    kind: 'table',
    theme: 'squares',
    intro: 'Les carrés des entiers de 0 à 12 sont à connaître par cœur. Complète.',
    letter: 'n',
    values,
    lines: [{ label: 'n²', results: values.map((n) => n * n) }],
    explain: values.map((n) => `${n}² = ${n} × ${n} = ${n * n}`),
  };
}

function genPhrases(): RowsEx {
  const k = randInt(5, 9), m = randInt(2, 4);
  const all = [`y + ${k}`, `${k} − y`, `${k}(y + ${m})`, `${k}(y − ${m})`, `${k}y + ${m}`, `${k}y − ${m}`, `y + ${m * k}`];
  const list: [string, string][] = [
    [`La somme de y et de ${k}`, `y + ${k}`],
    [`La différence entre ${k} et y`, `${k} − y`],
    [`Le produit de ${k} par la somme de y et de ${m}`, `${k}(y + ${m})`],
    [`Le produit de ${k} par la différence entre y et ${m}`, `${k}(y − ${m})`],
    [`La somme du produit de ${k} par y et de ${m}`, `${k}y + ${m}`],
    [`La différence du produit de ${k} par y et de ${m}`, `${k}y − ${m}`],
  ];
  return rows('phrases', 'Choisis l’expression qui correspond à chaque phrase.', hinted('Le premier mot de la phrase (somme, différence, produit) donne la dernière opération à effectuer.', some(list, 4).map(([s, ok]) =>
    qcm(s, shuffle([ok, ...some(all.filter((e) => e !== ok), 3)]), ok, `« ${s} » s’écrit ${ok}.`))));
}

function genAbout(): RowsEx {
  return rows('about', 'n est un nombre entier. Exprime en fonction de n.', hinted('Essaie avec n = 10 : quel calcul ferais-tu ? Écris le même avec n.', some([
    expr('Le double de n :', 'Le double de n est 2 × n = 2n.', '2n', '2×n', 'n+n'),
    expr('Le triple de n :', 'Le triple de n est 3 × n = 3n.', '3n', '3×n'),
    expr('Le carré de n :', 'Le carré de n est n × n = n².', 'n²', 'n×n'),
    expr('La moitié de n :', 'La moitié de n : n/2, ou 0,5n.', 'n/2', 'n:2', 'n÷2', '0,5n', '0,5×n'),
    expr('L’entier qui suit n :', 'L’entier suivant est n + 1.', 'n+1', '1+n'),
    expr('L’entier qui précède n :', 'L’entier précédent est n − 1.', 'n-1'),
  ], 4)));
}

export const buildEcrire = (): LitEx[] => [genRecognize(), genSituation(), genRemoveTimes(), genRegroup(), genSpecial(), genPowers(), genSquares(), genExpand(), genPhrases(), genAbout()];

// ── III. Évaluer une expression littérale ────────────────────────────────────

function genValues(): RowsEx {
  const c = randInt(5, 12), k = randInt(2, 5), a = randInt(2, 4), b = randInt(2, 9);
  const ex = rows('values', `Calcule chaque expression lorsque c = ${c}.`, [
    num(`A = ${b} + c =`, b + c, `A = ${b} + ${c} = ${b + c}.`),
    num(`B = ${k}c =`, k * c, `${k}c veut dire ${k} × c : B = ${k} × ${c} = ${k * c}.`),
    num(`C = ${k} × (c − ${a}) =`, k * (c - a), `C = ${k} × (${c} − ${a}) = ${k} × ${c - a} = ${k * (c - a)}.`),
    num('D = c² =', c * c, `D = ${c} × ${c} = ${c * c}.`),
  ]);
  return { ...ex, rows: hinted('Remplace la lettre par le nombre, en remettant le signe × : 3c veut dire 3 × c.', ex.rows) };
}

function genPriority(): RowsEx {
  const x = randInt(6, 10), a = randInt(2, 6), b = randInt(2, 19), c = a * x + randInt(3, 20), d = randInt(60, 90), e = randInt(2, 5);
  const ex = rows('priority', `Calcule pour x = ${x}. La multiplication est prioritaire.`, [
    num(`A = ${a}x + ${b} =`, a * x + b, `A = ${a} × ${x} + ${b} = ${a * x} + ${b} = ${a * x + b}.`),
    num(`B = ${b} + ${e}x =`, b + e * x, `B = ${b} + ${e} × ${x} = ${b} + ${e * x} = ${b + e * x}.`),
    num(`C = ${a}x − ${c} =`, a * x - c, `C = ${a} × ${x} − ${c} = ${a * x} − ${c} = ${fr(a * x - c)}. Le résultat est négatif.`),
    num(`D = ${d} − ${e}x =`, d - e * x, `D = ${d} − ${e} × ${x} = ${d} − ${e * x} = ${d - e * x}.`),
  ]);
  return { ...ex, rows: hinted('Remplace x par sa valeur, puis calcule la multiplication en premier.', ex.rows) };
}

function genValueTable(): TableEx {
  const a = randInt(2, 9), b = randInt(5, 12), c = randInt(2, 5);
  const values = [0, 1, 2, 3, 5, 10];
  return {
    kind: 'table',
    theme: 'valueTable',
    intro: 'Complète le tableau de valeurs.',
    letter: 'x',
    values,
    lines: [
      { label: `${b} + ${a}x`, results: values.map((x) => b + a * x) },
      { label: `x² − ${c}`, results: values.map((x) => x * x - c) },
    ],
    explain: [
      `Pour x = 3 : ${b} + ${a} × 3 = ${b + 3 * a}.`,
      `Pour x = 3 : 3² − ${c} = 9 − ${c} = ${fr(9 - c)}. On calcule le carré avant de soustraire.`,
    ],
  };
}

function genDecimal(): RowsEx {
  const a = pick([2.5, 3.5, 1.5, 4.5]), b = randInt(3, 9), c = randInt(4, 8), d = randInt(14, 20);
  const sq = round(a * a);
  const ex = rows('decimal', `Calcule pour a = ${fr(a)}.`, [
    num(`E = a² + ${b}a − ${c} =`, round(sq + b * a - c), `E = ${fr(a)}² + ${b} × ${fr(a)} − ${c} = ${fr(sq)} + ${fr(b * a)} − ${c} = ${fr(sq + b * a - c)}.`),
    num(`F = (8 + a)(${d} − 2a) =`, round((8 + a) * (d - 2 * a)), `F = (8 + ${fr(a)}) × (${d} − 2 × ${fr(a)}) = ${fr(8 + a)} × ${fr(d - 2 * a)} = ${fr((8 + a) * (d - 2 * a))}.`),
  ]);
  return { ...ex, rows: hinted('a² veut dire a × a. Calcule les parenthèses et les multiplications en premier.', ex.rows) };
}

function genShop(): RowsEx {
  const price = pick([3, 4, 6]), fee = pick([2, 3, 5]), n = randInt(6, 12), m = randInt(15, 30);
  const p = (k: number) => k * price + fee;
  const ex = rows('shop', `Un site vend des clefs USB à ${price} € l’unité. La livraison coûte ${fee} €. Le prix à payer, pour n clefs, est P = n × ${price} + ${fee}.`, [
    num(`Prix pour ${n} clefs :`, p(n), `P = ${n} × ${price} + ${fee} = ${p(n)} €.`, '€'),
    num(`Prix pour ${m} clefs :`, p(m), `P = ${m} × ${price} + ${fee} = ${p(m)} €.`, '€'),
  ]);
  return { ...ex, rows: hinted('Remplace n par le nombre de clefs, puis calcule la multiplication en premier.', ex.rows) };
}

function genTide(): RowsEx {
  const h = pick([5.44, 6.06, 6.68, 6.99, 7.52, 7.83]);
  const coef = Math.round(((h - 4.2) / 3.1) * 100);
  const ex = rows('tide', 'À Brest, le coefficient de marée est C = (H − 4,2) : 3,1 × 100, où H est la hauteur d’eau maximale en mètres.', [
    num(`C pour H = ${fr(h)} m (arrondi à l’unité) :`, coef, `C = (${fr(h)} − 4,2) : 3,1 × 100 = ${fr(h - 4.2)} : 3,1 × 100 ≈ ${coef}.`),
  ]);
  return { ...ex, rows: hinted('Calcule d’abord la parenthèse, puis divise et multiplie de gauche à droite.', ex.rows) };
}

export const buildEvaluer = (): LitEx[] => [genValues(), genPriority(), genValueTable(), genDecimal(), genShop(), genTide()];

// ── IV. Tester une égalité ───────────────────────────────────────────────────

function genNumeric(): RowsEx {
  const make = (truth: boolean): LitRow => {
    const a = randInt(3, 9), b = randInt(4, 9), left = a * b;
    const right = truth ? left : left + pick([-3, -2, -1, 1, 2, 3]);
    const c = randInt(5, left - 8);
    return qcm(`${a} × ${b} = ${c} + ${right - c}`, ['Vraie', 'Fausse'], truth ? 'Vraie' : 'Fausse',
      `Gauche : ${a} × ${b} = ${left}. Droite : ${c} + ${right - c} = ${right}. ${truth ? 'Même valeur : vraie.' : 'Valeurs différentes : fausse.'}`);
  };
  const ex = rows('numeric', 'Ces égalités sont-elles vraies ou fausses ?', shuffle([make(true), make(false), make(pick([true, false]))]));
  return { ...ex, rows: hinted('Calcule chaque membre de son côté, puis compare.', ex.rows) };
}

function genSimpleTest(): TestEx {
  const k = randInt(5, 9), t = randInt(2, 7), total = t + k, other = t + randInt(1, 4);
  const item = (v: number) => ({ equality: `t + ${k} = ${total}`, when: `t = ${v}`, left: v + k, right: total, leftWork: `${v} + ${k} = ${v + k}`, rightWork: String(total) });
  return { kind: 'test', theme: 'simple', intro: 'Teste la même égalité pour deux valeurs de t.', items: shuffle([item(t), item(other)]) };
}

/** a·x + b = c·x − d, true for x = s. */
function genBothSides(theme: string, intro: string): TestEx {
  const s = randInt(3, 8), a = randInt(2, 4), c = a + randInt(1, 3), d = randInt(1, 8), b = (c - a) * s - d;
  const left = b >= 0 ? `${a}x + ${b}` : `${a}x − ${-b}`;
  const equality = `${left} = ${c}x − ${d}`;
  const item = (x: number) => ({
    equality,
    when: `x = ${x}`,
    left: a * x + b,
    right: c * x - d,
    leftWork: `${a} × ${x} ${b >= 0 ? '+' : '−'} ${Math.abs(b)} = ${fr(a * x + b)}`,
    rightWork: `${c} × ${x} − ${d} = ${fr(c * x - d)}`,
  });
  return { kind: 'test', theme, intro, items: shuffle([item(s), item(s + pick([-2, -1, 1, 2]))]) };
}

function genNegative(): TestEx {
  const k = randInt(6, 12), v = pick([1.5, 2.5, 3.5]), right = k - v;
  const item = (x: number) => ({ equality: `x + ${k} = ${fr(right)}`, when: `x = ${fr(x)}`, left: x + k, right, leftWork: `${x < 0 ? `(${fr(x)})` : fr(x)} + ${k} = ${fr(x + k)}`, rightWork: fr(right) });
  return { kind: 'test', theme: 'negative', intro: 'Attention au signe de la valeur que l’on teste.', items: shuffle([item(v), item(-v)]) };
}

function genAlways(): RowsEx {
  const k = randInt(3, 6), s = randInt(7, 19), product = k * s;
  const ex = rows('always', `On considère l’égalité ${k}x = ${product}.`, [
    num(`Pour x = 1, le membre de gauche vaut :`, k, `${k} × 1 = ${k}.`),
    qcm('L’égalité est-elle vraie pour toutes les valeurs de x ?', YES_NO, 'Non', `Pour x = 1 on obtient ${k} ≠ ${product} : ce contre-exemple suffit.`),
    num(`Pour quelle valeur de x est-elle vraie ?`, s, `${k} × ${s} = ${product}, l’égalité est vraie pour x = ${s}.`),
  ]);
  return { ...ex, rows: hinted('Remplace x par un nombre et calcule le membre de gauche.', ex.rows) };
}

function genSearch(): TableEx {
  const s = randInt(2, 6), a = randInt(4, 7), b = randInt(1, 3), c = (a - b) * s;
  const values = [1, 2, 3, 4, 5, 6];
  return {
    kind: 'table',
    theme: 'search',
    intro: `Pour quelle valeur de x l’égalité ${a}x = ${b}x + ${c} est-elle vraie ? Calcule les deux membres.`,
    letter: 'x',
    values,
    lines: [
      { label: `${a}x`, results: values.map((x) => a * x) },
      { label: `${b}x + ${c}`, results: values.map((x) => b * x + c) },
    ],
    solution: s,
    explain: [`Les deux membres sont égaux pour x = ${s} : ${a} × ${s} = ${a * s} et ${b} × ${s} + ${c} = ${b * s + c}.`],
  };
}

export const buildTester = (): LitEx[] => [
  genNumeric(), genSimpleTest(), genNegative(), genAlways(),
  genBothSides('both', 'Teste l’égalité : calcule séparément chaque membre, puis conclus.'), genSearch(),
];
