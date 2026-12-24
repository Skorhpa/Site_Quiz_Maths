/**
 * 6ème, chapitre 8 « Calculs » — pure data and random generators for « Vocabulaire et règles »
 * and for the « Nombres décimaux » sub-quizzes (additionner/soustraire, multiplier).
 * Decimals are built from integers so results are exact.
 */
import { pick, randInt, shuffle } from './anglesData';

// ── Numbers ───────────────────────────────────────────────────────────────────

const round = (x: number) => Math.round(x * 1e6) / 1e6;

/** French writing: decimal comma, thin space every three digits of the integer part. */
export function fr(x: number): string {
  const [int, dec] = String(round(x)).split('.');
  const grouped = int!.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  return dec ? `${grouped},${dec}` : grouped;
}

/** Reads « 3 108,5 » or « 3108.5 ». Returns null if it is not a number. */
export function parseNum(v: string): number | null {
  const s = v.replace(/\s+/g, '').replace(',', '.');
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(s)) return null;
  return Number(s);
}

export const same = (a: number | null, b: number) => a !== null && Math.abs(a - b) < 1e-7;

/** Random decimal with `d` decimal places, never ending with a 0. */
function dec(min: number, max: number, d: number): number {
  const f = 10 ** d;
  let n = randInt(Math.round(min * f), Math.round(max * f));
  if (d > 0 && n % 10 === 0) n += randInt(1, 9);
  return n / f;
}

// ── Exercise shapes ───────────────────────────────────────────────────────────

/** A question line: an input when `options` is absent, buttons otherwise. */
export interface Row {
  prompt: string;
  after?: string;
  answer: string;
  options?: string[];
  explain: string;
}

export interface RowsEx { kind: 'rows'; theme: string; intro: string; rows: Row[] }
export interface PosedEx { kind: 'posed'; theme: string; intro: string; items: { nums: number[]; op: '+' | '−'; result: number }[] }
export interface TableEx { kind: 'table'; theme: string; intro: string; cols: number[]; rows: number[] }
export interface FirstOpEx {
  kind: 'firstop';
  theme: string;
  intro: string;
  items: { name: string; tokens: string[]; first: number; step: number; result: number; why: string }[];
}
export interface AlignEx { kind: 'align'; theme: string; intro: string; calc: string; layouts: { text: string; ok: boolean }[] }

export type CalcEx = RowsEx | PosedEx | TableEx | FirstOpEx | AlignEx;

const rows = (theme: string, intro: string, list: Row[]): RowsEx => ({ kind: 'rows', theme, intro, rows: list });
const num = (prompt: string, value: number, explain: string, after?: string): Row => ({ prompt, answer: fr(value), explain, after });
const qcm = (prompt: string, options: string[], answer: string, explain: string): Row => ({ prompt, options, answer, explain });

// ── Vocabulaire ───────────────────────────────────────────────────────────────

const WORDS = ['somme', 'différence', 'produit', 'termes', 'facteurs'];

function genWords(): RowsEx {
  const a = dec(10, 90, 1), b = dec(2, 9, 1), c = dec(20, 60, 2), d = dec(2, 19, 1);
  return rows('words', 'Retrouve le bon mot.', shuffle([
    qcm('Le résultat d’une addition est la…', WORDS, 'somme', 'Addition → somme.'),
    qcm('Le résultat d’une soustraction est la…', WORDS, 'différence', 'Soustraction → différence.'),
    qcm('Le résultat d’une multiplication est le…', WORDS, 'produit', 'Multiplication → produit.'),
    qcm(`Dans ${fr(a)} + ${fr(b)}, les nombres ${fr(a)} et ${fr(b)} sont les…`, WORDS, 'termes', 'Dans une addition, on parle de termes.'),
    qcm(`Dans ${fr(a)} × ${fr(b)}, les nombres ${fr(a)} et ${fr(b)} sont les…`, WORDS, 'facteurs', 'Dans une multiplication, on parle de facteurs.'),
    qcm(`Dans ${fr(c)} − ${fr(d)}, les nombres ${fr(c)} et ${fr(d)} sont les…`, WORDS, 'termes', 'Dans une soustraction aussi, on parle de termes.'),
  ]).slice(0, 4));
}

function genCompute(): RowsEx {
  const a = randInt(3, 15), b = randInt(3, 15), c = randInt(2, 9), d = pick([10, 5, 7, 8]);
  const e = randInt(12, 30), f = randInt(2, 11);
  return rows('compute', 'Calcule.', shuffle([
    num(`La somme de ${a} et de ${b} est`, a + b, `Somme → addition : ${a} + ${b} = ${a + b}.`),
    num(`Le produit de ${c} par ${d} est`, c * d, `Produit → multiplication : ${c} × ${d} = ${c * d}.`),
    num(`La différence de ${e} et de ${f} est`, e - f, `Différence → soustraction : ${e} − ${f} = ${e - f}.`),
  ]));
}

const OPS3 = ['somme', 'différence', 'produit'];

function genComplete(): RowsEx {
  const a = randInt(3, 9), b = randInt(4, 9), c = randInt(20, 40), d = randInt(6, 15), e = randInt(25, 45), f = randInt(6, 15);
  return rows('complete', 'Complète chaque phrase avec « somme », « différence » ou « produit ».', shuffle([
    qcm(`Le/La … de ${a} par ${b} vaut ${a * b}.`, OPS3, 'produit', `${a} × ${b} = ${a * b} : c’est un produit.`),
    qcm(`Le/La … de ${c} et de ${d} vaut ${c - d}.`, OPS3, 'différence', `${c} − ${d} = ${c - d} : c’est une différence.`),
    qcm(`Le/La … de ${e} et de ${f} vaut ${e + f}.`, OPS3, 'somme', `${e} + ${f} = ${e + f} : c’est une somme.`),
  ]));
}

function genTranslate(): RowsEx {
  const make = (name: string, op: string): Row => {
    const b = randInt(2, 9), a = b * randInt(2, 6);
    return qcm(name.replace('A', String(a)).replace('B', String(b)), [`${a} + ${b}`, `${a} − ${b}`, `${a} × ${b}`], `${a} ${op} ${b}`,
      `Le mot-clé donne l’opération : ${a} ${op} ${b}.`);
  };
  return rows('translate', 'Quel calcul correspond à la phrase ?', shuffle([
    make('La somme de A et de B', '+'),
    make('La différence de A et de B', '−'),
    make('Le produit de A par B', '×'),
  ]));
}

function genMissing(): RowsEx {
  const a = randInt(6, 25), x = randInt(4, 20), k = randInt(3, 9), y = randInt(3, 9), m = randInt(30, 60), z = randInt(5, 25);
  return rows('missing', 'Trouve le nombre qui manque.', [
    num(`La somme de ${a} et d’un nombre vaut ${a + x}. Ce nombre est`, x, `On cherche ${a} + ? = ${a + x}, donc ? = ${a + x} − ${a} = ${x}.`),
    num(`Le produit de ${k} par un nombre vaut ${k * y}. Ce nombre est`, y, `On cherche ${k} × ? = ${k * y}. Comme ${k} × ${y} = ${k * y}, le nombre est ${y}.`),
    num(`La différence de ${m} et d’un nombre vaut ${m - z}. Ce nombre est`, z, `On cherche ${m} − ? = ${m - z}, donc ? = ${m} − ${m - z} = ${z}.`),
  ]);
}

export const buildVocabulaire = (): CalcEx[] => [genWords(), genCompute(), genComplete(), genTranslate(), genMissing()];

// ── Règles de calcul ──────────────────────────────────────────────────────────

type Item = FirstOpEx['items'][number];
const item = (name: string, tokens: (string | number)[], first: number, step: number, result: number, why: string): Item =>
  ({ name, tokens: tokens.map(String), first, step, result, why });

const firstOp = (theme: string, items: Item[]): FirstOpEx => ({
  kind: 'firstop',
  theme,
  intro: 'Clique sur le signe de l’opération à effectuer en premier, écris son résultat, puis le résultat final.',
  items,
});

const LTR = 'Seulement des additions et des soustractions : on calcule de la gauche vers la droite.';
const PAR = 'On commence par le calcul entre parenthèses.';
const PRIO = 'La multiplication est effectuée avant l’addition et la soustraction.';

function genLeftRight(): FirstOpEx {
  const a = randInt(30, 60), b = randInt(4, 15), c = randInt(2, 9);
  const d = randInt(25, 40), e = randInt(3, 10), f = randInt(3, 10);
  return firstOp('leftRight', [
    item('A', [a, '+', b, '−', c], 1, a + b, a + b - c, LTR),
    item('B', [d, '−', e, '−', f], 1, d - e, d - e - f, LTR),
  ]);
}

function genParentheses(): FirstOpEx {
  const b = randInt(3, 12), c = randInt(2, 9), a = randInt(30, 60);
  const d = randInt(3, 12), f = randInt(2, 8), e = f + randInt(2, 9);
  return firstOp('parentheses', [
    item('C', [a, '−', '(', b, '+', c, ')'], 4, b + c, a - b - c, PAR),
    item('D', [d, '×', '(', e, '−', f, ')'], 4, e - f, d * (e - f), PAR),
  ]);
}

function genPriority(): FirstOpEx {
  const a = randInt(3, 20), b = randInt(3, 9), c = randInt(3, 9);
  const d = randInt(2, 9), e = randInt(2, 9), f = d * e + randInt(2, 15);
  return firstOp('priority', shuffle([
    item('E', [a, '+', b, '×', c], 3, b * c, a + b * c, PRIO),
    item('F', [f, '−', d, '×', e], 3, d * e, f - d * e, PRIO),
  ]));
}

function genMix(): RowsEx {
  const a = randInt(2, 9), b = randInt(2, 9), c = randInt(2, 9), d = randInt(20, 40), e = randInt(2, 8), f = randInt(2, 8);
  const g = randInt(2, 4), h = randInt(2, 4); // g × h ≤ 16 < d : jamais de résultat négatif
  return rows('mix', 'Calcule en appliquant les règles (avec ton brouillon).', [
    num(`${a} × ${b} + ${c} =`, a * b + c, `D’abord ${a} × ${b} = ${a * b}, puis ${a * b} + ${c} = ${a * b + c}.`),
    num(`${d} − (${e} + ${f}) =`, d - e - f, `D’abord la parenthèse : ${e + f}. Puis ${d} − ${e + f} = ${d - e - f}.`),
    num(`(${a} + ${b}) × ${c} =`, (a + b) * c, `D’abord la parenthèse : ${a + b}. Puis ${a + b} × ${c} = ${(a + b) * c}.`),
    num(`${d} − ${g} × ${h} + ${e} =`, d - g * h + e, `D’abord ${g} × ${h} = ${g * h}, puis de gauche à droite : ${d} − ${g * h} + ${e} = ${d - g * h + e}.`),
  ]);
}

function genTrueFalse(): RowsEx {
  const make = (): Row => {
    const a = randInt(2, 9), b = randInt(5, 12), c = randInt(2, 9);
    const ok = pick([true, false]);
    const good = a + b * c, wrong = (a + b) * c;
    return qcm(`Pour ${a} + ${b} × ${c}, un élève trouve ${ok ? good : wrong}.`, ['Vrai', 'Faux'], ok ? 'Vrai' : 'Faux',
      `La multiplication d’abord : ${a} + ${b * c} = ${good}.`);
  };
  return rows('trueFalse', 'La calculatrice scientifique respecte les priorités. Et l’élève ? Réponds « Vrai » ou « Faux ».', [make(), make(), make()]);
}

function genShopping(): RowsEx {
  const m = pick([3.7, 4.2, 3.6, 4.4]), j = pick([1.5, 1.2, 1.4]);
  const A = '(2 × M) + J', B = '(M : 2) − J', Cc = '(2 × M) + (2 × J)', D = 'M − (2 × J)';
  const sub = (s: string) => s.replace('M', fr(m)).replace('J', fr(j));
  const opts = [A, B, Cc, D].map(sub);
  const list: [string, string, number][] = [
    [`Malcolm achète 2 magazines à ${fr(m)} € et 2 journaux à ${fr(j)} €.`, Cc, 2 * m + 2 * j],
    [`Corinne achète 2 kg de cerises à ${fr(m)} € le kg et un melon à ${fr(j)} €.`, A, 2 * m + j],
    [`Nathalie a ${fr(m)} € et achète 2 boissons à ${fr(j)} €.`, D, m - 2 * j],
    [`Denis partage ${fr(m)} € entre ses 2 enfants ; l’un d’eux achète une pâtisserie à ${fr(j)} €.`, B, m / 2 - j],
  ];
  const chosen = shuffle(list).slice(0, 2);
  return rows('shopping', 'Choisis le bon calcul, puis effectue-le.', chosen.flatMap(([text, expr, value]) => [
    qcm(text, opts, sub(expr), `Le calcul qui raconte la situation est ${sub(expr)}.`),
    num('Résultat (en €) :', value, `${sub(expr)} = ${fr(value)}.`, '€'),
  ]));
}

export const buildRegles = (): CalcEx[] => [genLeftRight(), genParentheses(), genPriority(), genMix(), genTrueFalse(), genShopping()];

// ── Additionner et soustraire des décimaux ────────────────────────────────────

const sum = (nums: number[]) => round(nums.reduce((s, x) => s + x, 0));

function genPosedAdd(): PosedEx {
  const list = [
    [dec(20, 90, 2), dec(20, 90, 2)],
    [pick([randInt(200, 800), dec(3, 9, 3)]), dec(10, 500, 2)],
    [dec(100, 900, 2), dec(10, 90, 2), dec(2, 9, 1)],
  ];
  return { kind: 'posed', theme: 'posedAdd', intro: 'Pose sur ton brouillon, puis écris le résultat dans la grille (un chiffre par case).', items: list.map((nums) => ({ nums, op: '+' as const, result: sum(nums) })) };
}

function genPosedSub(): PosedEx {
  const list = [
    [dec(60, 99, 3), dec(10, 40, 3)],
    [randInt(500, 900), dec(100, 400, 2)],
    [dec(11, 30, 1), dec(2, 9, 3)],
  ];
  return { kind: 'posed', theme: 'posedSub', intro: 'Pose sur ton brouillon, puis écris le résultat dans la grille (un chiffre par case).', items: list.map((nums) => ({ nums, op: '−' as const, result: round(nums[0]! - nums[1]!) })) };
}

function genAlign(): AlignEx {
  const a = dec(100, 900, 1), b = dec(10, 90, 2);
  const A = fr(a), B = fr(b);
  const w = Math.max(A.length, B.length) + 2;
  const right = `  ${A.padStart(w)}\n+ ${B.padStart(w)}`;
  const left = `  ${A.padEnd(w)}\n+ ${B.padEnd(w)}`;
  // comma under comma
  const intA = A.indexOf(','), intB = B.indexOf(',');
  const pad = Math.max(intA, intB);
  const good = `  ${' '.repeat(pad - intA)}${A}\n+ ${' '.repeat(pad - intB)}${B}`;
  return {
    kind: 'align',
    theme: 'align',
    intro: 'Quelle opération est bien posée ?',
    calc: `${A} + ${B}`,
    layouts: shuffle([{ text: good, ok: true }, { text: right, ok: false }, { text: left, ok: false }]),
  };
}

function genRegroupAdd(): RowsEx {
  const make = (): Row => {
    const t = randInt(11, 89);
    const k = randInt(2, 9) * 10;
    const a = (t % 10 === 0 ? t + 3 : t) / 10;
    const c = round(k / 10 - a > 0 ? k / 10 - a : k / 10 + 10 - a);
    const b = dec(2, 9, 1);
    const total = round(a + b + c);
    return num(`${fr(a)} + ${fr(b)} + ${fr(c)} =`, total, `On regroupe ${fr(a)} + ${fr(c)} = ${fr(round(a + c))}, puis on ajoute ${fr(b)} : ${fr(total)}.`);
  };
  return rows('regroupAdd', 'Calcule de tête en regroupant astucieusement les termes.', [make(), make(), make()]);
}

function genElectricity(): RowsEx {
  const hp = dec(25, 39, 1), hc = dec(12, 29, 1), hp2 = dec(20, 36, 1), hc2 = dec(11, 19, 1);
  const t1 = round(hp + hc), t2 = round(hp2 + hc2);
  return rows('electricity', 'Une famille relève sa consommation d’électricité : heures pleines (HP) et heures creuses (HC).', [
    num(`Samedi : ${fr(t1)} kWh au total, dont ${fr(hp)} kWh en HP. En HC :`, hc, `${fr(t1)} − ${fr(hp)} = ${fr(hc)} kWh.`, 'kWh'),
    num(`Jeudi : ${fr(t2)} kWh au total, dont ${fr(hc2)} kWh en HC. En HP :`, hp2, `${fr(t2)} − ${fr(hc2)} = ${fr(hp2)} kWh.`, 'kWh'),
    num('Sur ces deux jours, la consommation totale est', round(t1 + t2), `${fr(t1)} + ${fr(t2)} = ${fr(round(t1 + t2))} kWh.`, 'kWh'),
  ]);
}

function genBells(): RowsEx {
  const a = dec(3, 6, 3), b = dec(1, 3, 3), c = dec(0.6, 1.9, 3);
  const total = sum([a, b, c]);
  const tin = dec(0.8, 1.9, 2);
  return rows('bells', `On fabrique 3 cloches en bronze (un mélange de cuivre et d’étain). Elles pèsent ${fr(a)} t, ${fr(b)} t et ${fr(c)} t.`, [
    num('Masse totale de bronze :', total, `${fr(a)} + ${fr(b)} + ${fr(c)} = ${fr(total)} t.`, 't'),
    num(`On a utilisé ${fr(tin)} t d’étain. Masse de cuivre :`, round(total - tin), `${fr(total)} − ${fr(tin)} = ${fr(round(total - tin))} t.`, 't'),
  ]);
}

export const buildAddSub = (): CalcEx[] => [genAlign(), genPosedAdd(), genPosedSub(), genRegroupAdd(), genElectricity(), genBells()];

// ── Multiplier des décimaux ───────────────────────────────────────────────────

function genTableUp(): TableEx {
  return { kind: 'table', theme: 'tableUp', intro: 'Complète le tableau.', cols: [10, 100, 1000], rows: [randInt(120, 3000), dec(100, 900, 1), dec(2, 40, 3), dec(0.1, 0.9, 1)] };
}

function genTableDown(): TableEx {
  return { kind: 'table', theme: 'tableDown', intro: 'Complète le tableau : multiplier par 0,1 revient à diviser par 10.', cols: [0.1, 0.01, 0.001], rows: [randInt(1200, 5000), dec(20, 90, 1), randInt(3, 99)] };
}

const FACTORS = ['10', '100', '1\u202f000', '0,1', '0,01', '0,001'];

function genFactor(): RowsEx {
  const make = (k: number): Row => {
    const x = pick([dec(2, 9, 2), dec(10, 90, 1), randInt(12, 900)]);
    return qcm(`${fr(x)} × … = ${fr(round(x * k))}`, FACTORS, fr(k), `On compare la place des chiffres : ${fr(x)} × ${fr(k)} = ${fr(round(x * k))}.`);
  };
  return rows('factor', 'Par quel nombre a-t-on multiplié ?', shuffle([10, 100, 1000, 0.1, 0.01, 0.001]).slice(0, 4).map(make));
}

function genRegroupMul(): RowsEx {
  const make = ([a, b]: [number, number]): Row => {
    const x = dec(1.1, 9, pick([2, 3]));
    const k = round(a * b);
    return num(`${fr(a)} × ${fr(x)} × ${fr(b)} =`, round(k * x), `${fr(a)} × ${fr(b)} = ${fr(k)}, puis ${fr(k)} × ${fr(x)} = ${fr(round(k * x))}.`);
  };
  const pairs: [number, number][] = [[25, 4], [2.5, 4], [1.25, 8], [5, 2], [125, 8], [0.5, 2]];
  return rows('regroupMul', 'Calcule de tête en regroupant astucieusement les facteurs.', shuffle(pairs).slice(0, 3).map(make));
}

function genComma(): RowsEx {
  const a = randInt(12, 98), b = randInt(13, 49);
  const x = a % 10 === 0 ? a + 1 : a, y = b % 10 === 0 ? b + 1 : b;
  const p = x * y;
  const make = (i: number, j: number): Row => {
    const u = round(x / 10 ** i), v = round(y / 10 ** j);
    return num(`${fr(u)} × ${fr(v)} =`, round(p / 10 ** (i + j)), `On part de ${x} × ${y} = ${fr(p)}, puis on divise par ${fr(10 ** (i + j))} : ${fr(round(p / 10 ** (i + j)))}.`);
  };
  return rows('comma', `Sachant que ${x} × ${y} = ${fr(p)}, calcule sans poser.`, shuffle([make(1, 0), make(1, 1), make(2, 1), make(0, 2)]).slice(0, 3));
}

const ORDERS = ['200', '20', '2', '0,2', '0,02'];

function genOrder(): RowsEx {
  const list: [string, string, string][] = [
    ['21 × 1,05', '20', '21 × 1 ≈ 20'],
    ['0,011 × 20,1', '0,2', '0,01 × 20 = 0,2'],
    ['1,99 × 0,99', '2', '2 × 1 = 2'],
    ['19,8 × 0,0011', '0,02', '20 × 0,001 = 0,02'],
    ['2,1 × 98', '200', '2 × 100 = 200'],
  ];
  return rows('order', 'Choisis l’ordre de grandeur de chaque produit (sans calculer).', shuffle(list).slice(0, 4).map(([calc, a, why]) =>
    qcm(`${calc} ≈`, ORDERS, a, `On arrondit les facteurs : ${why}.`)));
}

function genRental(): RowsEx {
  const day = pick([30, 35, 40]), km = pick([0.4, 0.3, 0.2]), dist = randInt(8, 40) * 10, days = randInt(2, 4);
  const one = round(day + km * dist);
  return rows('rental', `Une voiture est louée ${day} € par jour, plus ${fr(km)} € par kilomètre parcouru.`, [
    num(`Prix des kilomètres pour ${dist} km :`, round(km * dist), `${dist} × ${fr(km)} = ${fr(round(km * dist))} €.`, '€'),
    num('Prix d’une journée avec ce trajet :', one, `${day} + ${fr(round(km * dist))} = ${fr(one)} €.`, '€'),
    num(`Prix de ${days} journées sans rouler :`, days * day, `${days} × ${day} = ${days * day} €.`, '€'),
  ]);
}

export const buildMultiply = (): CalcEx[] => [genTableUp(), genTableDown(), genFactor(), genRegroupMul(), genComma(), genOrder(), genRental()];
