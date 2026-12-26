import { natureOf, NATURES, pick, randInt, shuffle } from './anglesData';
import { opposite, type Pos } from './anglesParallelesData';

/**
 * Banque du « Défi du jour » : des questions courtes (une dizaine de secondes chacune), à choix, pour tous les thèmes
 * du niveau. Dans les textes, {3/4} s'affiche en fraction et ^ABC^ en nom d'angle.
 */

export type DefiLevel = '6eme' | '5eme';

export type Figure =
  | { t: 'axis'; ticks: number; labels: [number, string][]; at: number; name: string }
  | { t: 'grid'; pts: { n: string; x: number; y: number; main?: boolean }[] }
  | { t: 'plane'; x: number; y: number }
  | { t: 'angle'; deg: number; dir: number; label?: string; half?: string }
  | { t: 'split'; total: 90 | 180; a: number }
  | { t: 'cross'; a: number }
  | { t: 'para'; tau: number; parallel: boolean; top: Pos; bot: Pos; labels?: [string, string]; same?: boolean }
  | { t: 'line'; kind: 'segment' | 'droite' | 'demi-droite'; names: [string, string]; m?: { n: string; at: number } }
  | { t: 'table'; rows: string[][] };

interface Body {
  ask: string;
  /** Le calcul ou l'expression, en grand. */
  big?: string;
  options: string[];
  answer: string;
  explain: string;
  figure?: Figure;
}
export interface DefiQuestion extends Body { theme: Theme; notion: string }

export interface Theme {
  id: string;
  label: string;
  icon: string;
  color: string;
  /** Page du thème, pour réviser. */
  href: string;
  /** Sous-quiz dont les missions ratées font aussi remonter ce thème. */
  subs?: string[];
  make: Record<string, () => Body>;
}

// ── Outils ───────────────────────────────────────────────────────────────────

const fr = (x: number) => String(Math.round(x * 1e6) / 1e6).replace('-', '−').replace('.', ',');
/** Nombre relatif entre parenthèses s'il est négatif. */
const par = (x: number) => (x < 0 ? `(${fr(x)})` : fr(x));

type Extra = Pick<Body, 'big' | 'figure'>;

/** Réponse et trois pièges au plus, mélangés. */
const choice = (ask: string, answer: string, wrong: string[], explain: string, extra: Extra = {}): Body => ({
  ask, answer, explain, ...extra, options: shuffle([answer, ...[...new Set(wrong)].filter((w) => w !== answer).slice(0, 3)]),
});
/** Choix dont l'ordre a un sens (Oui / Non, <, >…). */
const fixed = (ask: string, options: string[], answer: string, explain: string, extra: Extra = {}): Body => ({ ask, options, answer, explain, ...extra });

/** Réponse numérique : les erreurs classiques d'abord, complétées par des valeurs proches. */
function num(ask: string, x: number, wrong: number[], explain: string, { unit = '', step = 1, signed = false, ...extra }: Extra & { unit?: string; step?: number; signed?: boolean } = {}): Body {
  const near = [1, -1, 2, -2, 3].map((k) => x + k * step);
  const show = (v: number) => `${fr(v)}${unit}`;
  return choice(ask, show(x), [...wrong, ...near].filter((v) => signed || v >= 0).map(show), explain, extra);
}

const FRACS: [number, number][] = [[2, 3], [3, 4], [2, 5], [3, 5], [5, 6], [4, 7], [3, 8], [5, 9], [1, 4]];
/** Pièges en fractions : aucun n'est égal à la bonne réponse ni à un autre piège. */
const fracs = (n: number, d: number, list: [number, number][]) =>
  list.filter(([a, b], i) => a * d !== n * b && !list.slice(0, i).some(([u, v]) => a * v === u * b)).map(([a, b]) => `{${a}/${b}}`);

const OUI_NON = ['Oui', 'Non'];

// ── Calculs communs aux deux niveaux ─────────────────────────────────────────

const priorite = (): Body => {
  const a = randInt(3, 15), b = randInt(3, 9), c = randInt(2, 6);
  return num('Calcule.', a + b * c, [(a + b) * c, a + b + c], `La multiplication d’abord : ${a} + ${b * c} = ${a + b * c}.`, { big: `${a} + ${b} × ${c}` });
};
const parentheses = (): Body => {
  const a = randInt(3, 8), c = randInt(2, 5), b = c + randInt(2, 6);
  return num('Calcule.', a * (b - c), [a * b - c, a * (b + c)], `Les parenthèses d’abord : ${a} × ${b - c} = ${a * (b - c)}.`, { big: `${a} × (${b} − ${c})` });
};
const gaucheDroite = (): Body => {
  const b = randInt(3, 9), c = randInt(2, 7), a = b + c + randInt(3, 15);
  return num('Calcule.', a - b + c, [a - b - c, a + b + c], `De gauche à droite : ${a - b} + ${c} = ${a - b + c}.`, { big: `${a} − ${b} + ${c}` });
};

const TABLES: Omit<Theme, 'color'> = {
  id: 'tables', label: 'Tables', icon: '×', href: 'tables',
  make: {
    produit: () => {
      const a = randInt(3, 9), b = randInt(4, 9);
      return num('Combien font…', a * b, [(a + 1) * b, a * (b - 1), a * (b + 1)], `${a} × ${b} = ${a * b}.`, { big: `${a} × ${b}` });
    },
    trou: () => {
      const a = randInt(3, 9), b = randInt(4, 9);
      return num('Quel nombre manque ?', b, [], `${b} × ${a} = ${a * b}.`, { big: `? × ${a} = ${a * b}` });
    },
  },
};

const OBJETS = ['cahiers', 'stylos', 'croissants', 'tickets', 'gommes', 'pommes'];
const PROPORTION: Omit<Theme, 'color'> = {
  id: 'proportionnalite', label: 'Proportionnalité', icon: '∝', href: 'proportionnalite',
  make: {
    prix: () => {
      const u = randInt(2, 6), a = randInt(2, 4), b = randInt(5, 9), o = pick(OBJETS);
      return num(`${a} ${o} coûtent ${a * u} €. Combien coûtent ${b} ${o} ?`, b * u, [a * u + b - a, (b - 1) * u, (b + 1) * u], `Un seul coûte ${u} €, donc ${b} × ${u} = ${b * u} €.`, { unit: ' €' });
    },
    tableau: () => {
      const k = randInt(3, 7), a = randInt(2, 4), b = randInt(5, 9);
      return num('Ce tableau est proportionnel. Quel nombre manque ?', b * k, [a * k + b - a, (b + 1) * k, (b - 1) * k], `On multiplie par ${k} : ${b} × ${k} = ${b * k}.`, { figure: { t: 'table', rows: [[fr(a), fr(b)], [fr(a * k), '?']] } });
    },
    coefficient: () => {
      const k = randInt(3, 8), a = randInt(2, 4), b = randInt(5, 9);
      return num('Par quel nombre multiplie-t-on la première ligne pour obtenir la seconde ?', k, [a * k - a, b], `${a} × ${k} = ${a * k} et ${b} × ${k} = ${b * k}.`, { figure: { t: 'table', rows: [[fr(a), fr(b)], [fr(a * k), fr(b * k)]] } });
    },
    reconnaitre: () => {
      const k = randInt(2, 6), a = randInt(2, 3), b = randInt(4, 6), c = randInt(7, 9), ok = Math.random() < 0.5;
      const last = ok ? c * k : b * k + (c - b) * (k - 1);
      return fixed('Ce tableau est-il proportionnel ?', OUI_NON, ok ? 'Oui' : 'Non', ok ? `On multiplie toujours par ${k}.` : `${b} × ${k} = ${b * k}, mais ${c} × ${k} = ${c * k} et non ${last}.`, { figure: { t: 'table', rows: [[a, b, c].map(fr), [a * k, b * k, last].map(fr)] } });
    },
  },
};

// ── Angles ───────────────────────────────────────────────────────────────────

const deg = { unit: '°', step: 10 };
/** Mesure qui n'est ni 90° ni trop proche. */
const slanted = () => pick([randInt(35, 75), randInt(105, 145)]);

const supplementaires = (): Body => {
  const a = pick([randInt(25, 80), randInt(100, 155)]);
  return num('Les deux angles forment un angle plat. Combien mesure l’angle « ? » ?', 180 - a, [Math.abs(90 - a), a, 360 - a], `180 − ${a} = ${180 - a}.`, { ...deg, figure: { t: 'split', total: 180, a } });
};
const opposes = (): Body => {
  const a = slanted();
  return num('Combien mesure l’angle « ? » ?', a, [180 - a, Math.abs(90 - a)], 'Deux angles opposés par le sommet ont la même mesure.', { ...deg, figure: { t: 'cross', a } });
};

// ── 5ᵉ ───────────────────────────────────────────────────────────────────────

const FRACTIONS: Omit<Theme, 'color'> = {
  id: 'fractions', label: 'Fractions', icon: '½', href: 'fractions-hub',
  make: {
    simplifier: () => {
      const [a, b] = pick(FRACS), k = randInt(2, 6);
      return choice('Simplifie au maximum.', `{${a}/${b}}`, fracs(a, b, [[a, b * k], [a + 1, b], [a, b + 1], [b, a]]), `On divise en haut et en bas par ${k}.`, { big: `{${a * k}/${b * k}}` });
    },
    additionner: () => {
      const d = randInt(3, 6), k = randInt(2, 3), a = randInt(1, d - 1), b = randInt(1, d);
      const n = a * k + b, D = d * k;
      return choice('Calcule.', `{${n}/${D}}`, fracs(n, D, [[a + b, d + D], [a + b, D], [n, d + D], [n + 1, D]]), `{${a}/${d}} = {${a * k}/${D}}, puis {${a * k}/${D}} + {${b}/${D}} = {${n}/${D}}.`, { big: `{${a}/${d}} + {${b}/${D}}` });
    },
    comparer: () => {
      const d = randInt(3, 7), k = randInt(2, 4), a = randInt(1, d - 1), c = Math.max(1, a * k + randInt(-1, 1));
      const s = a * k < c ? '<' : a * k > c ? '>' : '=';
      return fixed('Quel signe faut-il ?', ['<', '=', '>'], s, `{${a}/${d}} = {${a * k}/${d * k}} : on compare ${a * k} et ${c}.`, { big: `{${a}/${d}} … {${c}/${d * k}}` });
    },
    completer: () => {
      const [a, b] = pick(FRACS), k = randInt(2, 6);
      return num('Quel nombre manque ?', a * k, [a + b * k - b, a, (a + 1) * k], `${b} × ${k} = ${b * k}, donc ${a} × ${k} = ${a * k}.`, { big: `{${a}/${b}} = {?/${b * k}}` });
    },
    multiplier: () => {
      const [a, b] = pick(FRACS), k = pick([2, 4, 5, 7].filter((n) => n % b !== 0));
      return choice('Calcule.', `{${k * a}/${b}}`, fracs(k * a, b, [[k * a, k * b], [a, k * b], [k + a, b], [k * a + 1, b]]), `Seul le numérateur est multiplié : ${k} × ${a} = ${k * a}.`, { big: `${k} × {${a}/${b}}` });
    },
  },
};

const CALCULS_5E: Omit<Theme, 'color'> = {
  id: 'calculs', label: 'Calculs', icon: '÷', href: 'calculs-hub',
  make: {
    priorite, parentheses,
    soustraction: () => {
      const b = randInt(2, 6), c = randInt(3, 6), a = b * c + randInt(4, 20);
      return num('Calcule.', a - b * c, [(a - b) * c, a - b - c, a - b + c], `La multiplication d’abord : ${a} − ${b * c} = ${a - b * c}.`, { big: `${a} − ${b} × ${c}` });
    },
    reste: () => {
      const d = randInt(4, 9), r = randInt(1, d - 1), qt = randInt(4, 9), n = d * qt + r;
      return num(`Quel est le reste de la division euclidienne de ${n} par ${d} ?`, r, [qt, d], `${n} = ${d} × ${qt} + ${r}.`);
    },
    quotient: () => {
      const d = randInt(4, 9), r = randInt(1, d - 1), qt = randInt(4, 9), n = d * qt + r;
      return num(`Quel est le quotient de la division euclidienne de ${n} par ${d} ?`, qt, [qt + 1, r, qt - 1], `${n} = ${d} × ${qt} + ${r}.`);
    },
    developper: () => {
      const a = randInt(4, 9), b = randInt(2, 3);
      return choice('Quel calcul donne le même résultat ?', `${a} × 100 + ${a} × ${b}`, [`${a} × 100 + ${b}`, `${a} × 100 × ${b}`, `${a} + 100 × ${b}`], `${100 + b} = 100 + ${b}, et ${a} multiplie chaque terme.`, { big: `${a} × ${100 + b}` });
    },
    factoriser: () => {
      const a = randInt(3, 9), b = randInt(11, 18), c = 20 - b;
      return num('Calcule astucieusement.', a * 20, [a * b + c, 20 + a, 2 * a * 20], `${a} est en facteur : ${a} × (${b} + ${c}) = ${a} × 20.`, { big: `${a} × ${b} + ${a} × ${c}`, step: 10 });
    },
  },
};

const LITTERAL: Omit<Theme, 'color'> = {
  id: 'litteral', label: 'Calcul littéral', icon: 'x', href: 'calcul-litteral', subs: ['ecrire', 'evaluer', 'tester'],
  make: {
    ecrire: () => {
      const n = randInt(2, 9), m = randInt(2, 5);
      const [big, ok, wrong, why] = pick<[string, string, string[], string]>([
        [`${n} × x`, `${n}x`, [`${n} + x`, `${n} − x`, `${n}x²`], 'On supprime le signe × devant une lettre.'],
        ['a × a', 'a²', ['2a', 'a2', 'a + 2'], 'a multiplié par lui-même : c’est « a au carré ».'],
        ['x + x + x', '3x', ['x³', '3 + x', 'x²'], 'On ajoute 3 fois x : 3 × x.'],
        [`${n} × a × b`, `${n}ab`, [`${n} + ab`, `${n}a + b`, `${n}(a + b)`], 'On supprime les deux signes ×.'],
        [`${n} × (x + ${m})`, `${n}(x + ${m})`, [`${n}x + ${m}`, `${n} + x + ${m}`, `${n}x${m}`], 'On supprime le signe × devant une parenthèse, et on garde la parenthèse.'],
        [`y × ${n} × y`, `${n}y²`, [`${2 * n}y`, `${n}y`, `${n} + y²`], `y × y = y², et le nombre se place devant.`],
        ['1 × b', 'b', ['1b²', '1 + b', '1'], 'Multiplier par 1 ne change rien, et on n’écrit pas ce 1.'],
      ]);
      return choice('Simplifie l’écriture.', ok, wrong, why, { big });
    },
    evaluer: () => {
      const a = randInt(2, 6), x = randInt(2, 9), b = randInt(1, 9);
      return num(`Combien vaut cette expression pour x = ${x} ?`, a * x + b, [10 * a + x + b, a + x + b, a * (x + b)], `${a} × ${x} + ${b} = ${a * x + b}.`, { big: `${a}x + ${b}` });
    },
    carre: () => {
      const x = randInt(3, 9), b = randInt(1, 9);
      return num(`Combien vaut cette expression pour x = ${x} ?`, x * x + b, [2 * x + b, x + 2 + b, (x + 1) * (x + 1) + b], `${x} × ${x} + ${b} = ${x * x + b}.`, { big: `x² + ${b}` });
    },
    tester: () => {
      const a = randInt(2, 5), x = randInt(2, 7), b = randInt(1, 9), ok = Math.random() < 0.5, c = a * x + b + (ok ? 0 : pick([-1, 1, 2]));
      return fixed(`L’égalité est-elle vraie pour x = ${x} ?`, OUI_NON, ok ? 'Oui' : 'Non', `${a} × ${x} + ${b} = ${a * x + b}${ok ? '' : `, et non ${c}`}.`, { big: `${a}x + ${b} = ${c}` });
    },
    situation: () => {
      const n = randInt(2, 6), p = randInt(2, 5);
      return choice(`Un cahier coûte x €. Quel est le prix de ${n} cahiers et d’un stylo à ${p} € ?`, `${n}x + ${p}`, [`${n}(x + ${p})`, `${n + p}x`, `x + ${n * p}`], `${n} cahiers coûtent ${n}x, puis on ajoute une fois ${p}.`);
    },
  },
};

const CRITERES: Record<number, string> = {
  2: 'il se termine par 0, 2, 4, 6 ou 8', 3: 'la somme de ses chiffres est un multiple de 3', 5: 'il se termine par 0 ou 5', 9: 'la somme de ses chiffres est un multiple de 9',
};
/** Trois nombres distincts tirés par `gen` et qui ne vérifient pas `bad`. */
function others(gen: () => number, bad: (n: number) => boolean): number[] {
  const out = new Set<number>();
  while (out.size < 3) { const n = gen(); if (!bad(n)) out.add(n); }
  return [...out];
}
const ARITH: Omit<Theme, 'color'> = {
  id: 'arithmetique', label: 'Arithmétique', icon: '÷÷', href: 'arith-hub',
  make: {
    critere: () => {
      const d = pick([2, 3, 5, 9]), x = d * randInt(Math.ceil(110 / d), Math.floor(980 / d));
      // piège : pour 3 et 9, des nombres qui se terminent par 3 ou 9
      const gen = () => (d === 3 || d === 9 ? randInt(11, 97) * 10 + pick([3, 9, 6]) : randInt(110, 980));
      return choice(`Quel nombre est divisible par ${d} ?`, fr(x), others(gen, (n) => n % d === 0).map(fr), `${x} est divisible par ${d} : ${CRITERES[d]}.`);
    },
    diviseur: () => {
      const n = pick([12, 18, 20, 24, 28, 30, 36, 40, 42, 48]);
      const divs = Array.from({ length: n - 2 }, (_, i) => i + 2).filter((d) => d < n && n % d === 0), d = pick(divs.filter((v) => v > 2));
      return choice(`Quel nombre est un diviseur de ${n} ?`, fr(d), [2 * n, ...others(() => randInt(5, n - 1), (v) => n % v === 0)].map(fr), `${n} = ${d} × ${n / d}. (${2 * n} est un multiple de ${n}.)`);
    },
    multiple: () => {
      const d = randInt(6, 9), k = randInt(4, 9), x = d * k;
      return choice(`Quel nombre est un multiple de ${d} ?`, fr(x), others(() => x + randInt(-9, 9), (v) => v % d === 0).map(fr), `${x} = ${d} × ${k}.`);
    },
    plusGrand: () => {
      const d = randInt(4, 9), k = randInt(4, 9), n = d * k + randInt(1, d - 1);
      return num(`Quel est le plus grand multiple de ${d} inférieur à ${n} ?`, d * k, [d * (k + 1), d * (k - 1), n - 1], `${d} × ${k} = ${d * k}, et ${d} × ${k + 1} = ${d * (k + 1)} dépasse ${n}.`);
    },
  },
};

const RELATIFS: Omit<Theme, 'color'> = {
  id: 'relatifs', label: 'Relatifs', icon: '±', href: 'relatifs',
  make: {
    additionner: () => {
      const a = -randInt(2, 9), b = pick([-1, 1]) * randInt(2, 9), s = a + b;
      return num('Calcule.', s, [-s, a - b, b - a], b < 0 ? 'Même signe : on ajoute les distances à zéro et on garde le signe −.' : 'Signes contraires : on soustrait les distances à zéro et on garde le signe du plus éloigné de zéro.', { big: `${par(a)} + ${par(b)}`, signed: true });
    },
    soustraire: () => {
      const a = pick([-1, 1]) * randInt(2, 9), b = -randInt(2, 9), s = a - b;
      return num('Calcule.', s, [a + b, -s, b - a], `Soustraire ${fr(b)}, c’est ajouter ${-b} : ${fr(a)} + ${-b} = ${fr(s)}.`, { big: `${fr(a)} − ${par(b)}`, signed: true });
    },
    oppose: () => {
      const a = pick([-1, 1]) * randInt(2, 20);
      return num(`Quel est l’opposé de ${fr(a)} ?`, -a, [a, 0], 'On change le signe du nombre.', { signed: true });
    },
    comparer: () => {
      const a = randInt(6, 12), b = randInt(1, 5);
      return choice('Quel est le plus petit nombre ?', fr(-a), [fr(-b), fr(randInt(0, 4)), fr(a)], `${fr(-a)} est le plus à gauche sur la droite graduée.`);
    },
    axe: () => {
      const x = pick([-5, -4, -3, -2, 2, 3, 4]);
      return num('Quelle est l’abscisse du point A ?', x, [-x], x < 0 ? `A est à gauche de 0, à ${-x} graduations.` : `A est à droite de 0, à ${x} graduations.`, { signed: true, figure: { t: 'axis', ticks: 12, labels: [[6, '0'], [7, '1']], at: x + 6, name: 'A' } });
    },
    repere: () => {
      const x = pick([-3, -2, 2, 3]), y = pick([-3, -2, -1, 1, 2, 3].filter((v) => Math.abs(v) !== Math.abs(x)));
      const c = (u: number, v: number) => `(${fr(u)} ; ${fr(v)})`;
      return choice('Quelles sont les coordonnées du point M ?', c(x, y), [c(y, x), c(-x, y), c(x, -y)], 'On lit d’abord l’abscisse (horizontale), puis l’ordonnée (verticale).', { figure: { t: 'plane', x, y } });
    },
  },
};

const SYMETRIE: Omit<Theme, 'color'> = {
  id: 'symetrie', label: 'Symétrie centrale', icon: '↻', href: 'symetrie-centrale',
  make: {
    image: () => {
      const x = pick([-3, -2, 2, 3]), y = pick([-2, -1, 1, 2].filter((v) => Math.abs(v) !== Math.abs(x)));
      const names = shuffle(['B', 'C', 'D', 'E']);
      const spots: [number, number][] = [[-x, -y], [x, -y], [-x, y], [-x, 0]];
      return fixed('Quel point est le symétrique de A par rapport à O ?', ['B', 'C', 'D', 'E'], names[0]!, `O doit être le milieu du segment [A${names[0]}].`, { figure: { t: 'grid', pts: [{ n: 'O', x: 0, y: 0, main: true }, { n: 'A', x, y, main: true }, ...spots.map(([u, v], i) => ({ n: names[i]!, x: u, y: v }))] } });
    },
    longueur: () => {
      const l = randInt(3, 9);
      return num(`Un segment mesure ${l} cm. Combien mesure son symétrique par rapport à un point ?`, l, [2 * l, l / 2, l + 2], 'La symétrie centrale conserve les longueurs.', { unit: ' cm' });
    },
    milieu: () => {
      const l = randInt(3, 9);
      return num(`M′ est le symétrique de M par rapport à O, et OM = ${l} cm. Combien vaut MM′ ?`, 2 * l, [l, l / 2, l + 2], `O est le milieu de [MM′] : 2 × ${l} = ${2 * l}.`, { unit: ' cm' });
    },
    angle: () => {
      const a = randInt(4, 15) * 5;
      return num(`Un angle mesure ${a}°. Combien mesure son symétrique par rapport à un point ?`, a, [180 - a, 2 * a, 90 - a], 'La symétrie centrale conserve les angles.', deg);
    },
    droite: () => choice('Le symétrique d’une droite (d) par rapport à un point est une droite…', 'parallèle à (d)', ['perpendiculaire à (d)', 'sécante avec (d)'], 'Deux droites symétriques par rapport à un point sont parallèles.'),
    demiTour: () => choice('Une symétrie centrale, c’est faire…', 'un demi-tour', ['un quart de tour', 'un pliage', 'un agrandissement'], 'La figure tourne d’un demi-tour autour du centre.'),
  },
};

const ANGLES_5E: Omit<Theme, 'color'> = {
  id: 'angles', label: 'Angles', icon: '∠', href: 'angles',
  make: {
    supplementaires, opposes,
    complementaires: () => {
      const a = pick([randInt(20, 40), randInt(50, 70)]);
      return num('Ces deux angles sont complémentaires. Combien mesure l’angle « ? » ?', 90 - a, [180 - a, a, 100 - a], `90 − ${a} = ${90 - a}.`, { ...deg, figure: { t: 'split', total: 90, a } });
    },
    paralleles: () => {
      const tau = pick([randInt(55, 75), randInt(105, 125)]), corr = Math.random() < 0.5;
      const top = corr ? pick<Pos>(['NE', 'NW', 'SW', 'SE']) : pick<Pos>(['SW', 'SE']), bot = corr ? top : opposite(top);
      const m = top === 'NE' || top === 'SW' ? tau : 180 - tau;
      return num('Les deux droites sont parallèles. Combien mesure l’angle « ? » ?', m, [180 - m, Math.abs(90 - m)], `Angles ${corr ? 'correspondants' : 'alternes-internes'} et droites parallèles : même mesure.`, { ...deg, figure: { t: 'para', tau, parallel: true, top, bot, labels: [`${m}°`, '?'] } });
    },
    nommer: () => {
      const tau = pick([randInt(58, 75), randInt(105, 120)]), kind = pick(['corr', 'alt', 'opp'] as const);
      const top = kind === 'alt' ? pick<Pos>(['SW', 'SE']) : pick<Pos>(['NE', 'NW', 'SW', 'SE']);
      const NAMES = { corr: 'correspondants', alt: 'alternes-internes', opp: 'opposés par le sommet' };
      const WHY = { corr: 'Ils regardent dans la même direction.', alt: 'Ils sont entre les deux droites, de part et d’autre de la sécante.', opp: 'Même sommet, et les côtés sont dans le prolongement.' };
      return choice('Comment appelle-t-on ces deux angles ?', NAMES[kind], Object.values(NAMES), WHY[kind], { figure: { t: 'para', tau, parallel: false, top, bot: kind === 'corr' ? top : opposite(top), same: kind === 'opp' } });
    },
  },
};

// ── 6ᵉ ───────────────────────────────────────────────────────────────────────

const MOTS = ['une somme', 'une différence', 'un produit', 'un quotient'];
const CALCULS_6E: Omit<Theme, 'color'> = {
  id: 'calculs', label: 'Vocabulaire et règles', icon: '( )', href: 'vocabulaire-regles', subs: ['vocabulaire', 'regles'],
  make: {
    priorite, parentheses, gaucheDroite,
    mot: () => {
      const a = randInt(8, 15), b = randInt(2, 7);
      const [op, ok] = pick([['+', MOTS[0]!], ['−', MOTS[1]!], ['×', MOTS[2]!]] as const);
      return choice('Comment s’appelle le résultat de ce calcul ?', ok, MOTS, `Le signe ${op} donne ${ok}.`, { big: `${a} ${op} ${b}` });
    },
    termes: () => {
      const a = randInt(6, 15), b = randInt(2, 5), mul = Math.random() < 0.5;
      return fixed(`Dans ce calcul, ${a} et ${b} sont les…`, ['termes', 'facteurs'], mul ? 'facteurs' : 'termes', mul ? 'Dans une multiplication, on parle de facteurs.' : 'Dans une addition, on parle de termes.', { big: `${a} ${mul ? '×' : '+'} ${b}` });
    },
    traduire: () => {
      const a = randInt(2, 6), b = randInt(3, 6), c = randInt(7, 9);
      return choice(`Quel calcul est « le produit de ${a} par la somme de ${b} et ${c} » ?`, `${a} × (${b} + ${c})`, [`${a} × ${b} + ${c}`, `${a} + ${b} × ${c}`, `(${a} + ${b}) × ${c}`], 'La somme se calcule d’abord : elle est entre parenthèses.');
    },
  },
};

const RANGS = [['dizaines', 0], ['unités', 1], ['dixièmes', 2], ['centièmes', 3]] as const;
const DECIMAUX: Omit<Theme, 'color'> = {
  id: 'decimaux', label: 'Nombres décimaux', icon: '0,1', href: 'decimaux', subs: ['additionner', 'multiplier'],
  make: {
    chiffre: () => {
      const d = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 4), [nom, i] = pick(RANGS);
      return choice(`Quel est le chiffre des ${nom} ?`, fr(d[i]!), d.map(fr), 'Avant la virgule : dizaines, unités. Après : dixièmes, centièmes.', { big: `${d[0]}${d[1]},${d[2]}${d[3]}` });
    },
    fraction: () => {
      const n = pick([randInt(1, 9), randInt(10, 29)]) * 10 + randInt(1, 9), D = pick([10, 100]);
      return choice('Quelle est son écriture décimale ?', fr(n / D), [n / (D * 10), n * D, D === 10 ? n / 100 : n / 10].map(fr), `On divise ${n} par ${D}.`, { big: `{${n}/${D}}` });
    },
    comparer: () => {
      const u = randInt(1, 9), t = randInt(4, 9);
      return choice('Quel est le plus grand nombre ?', fr(u + t / 10), [u + (t - 1) / 10 + randInt(2, 9) / 100, u + (t - 2) / 10 + randInt(11, 99) / 1000, u + randInt(11, 99) / 1000].map(fr), 'On compare d’abord les dixièmes ; le nombre de chiffres ne compte pas.');
    },
    puissance: () => {
      const a = randInt(12, 98) / 10, k = pick([10, 100, 0.1]);
      return choice('Calcule.', fr(a * k), [a * 10, a * 100, a / 10, a * 1000].map(fr), k === 0.1 ? 'Multiplier par 0,1, c’est diviser par 10.' : `Chaque chiffre prend une valeur ${k} fois plus grande.`, { big: `${fr(a)} × ${fr(k)}` });
    },
    ajouter: () => {
      const a = randInt(12, 58) / 10, b = randInt(1, 4) + randInt(1, 9) / 100;
      return num('Calcule.', a + b, [a + Math.floor(b) + (b % 1) * 10, a + b + 1, a + b - 0.1], 'On ajoute les dixièmes avec les dixièmes, les centièmes avec les centièmes.', { big: `${fr(a)} + ${fr(b)}`, step: 0.1 });
    },
    virgule: () => {
      const a = randInt(2, 9), b = randInt(3, 9), both = Math.random() < 0.5, r = a * b;
      return choice('Calcule.', fr(r / (both ? 100 : 10)), [r / 10, r / 100, r, r / 1000].map(fr), `${a} × ${b} = ${r}, puis on place la virgule.`, { big: `0,${a} × ${both ? '0,' : ''}${b}` });
    },
    intercaler: () => {
      const u = randInt(1, 9), t = randInt(1, 8), x = u + t / 10;
      return choice(`Quel nombre est entre ${fr(x)} et ${fr(x + 0.1)} ?`, fr(x + randInt(1, 9) / 100), [u + t / 100, x + 0.2, x - randInt(1, 9) / 100].map(fr), `${fr(x)} = ${fr(x)}0 et ${fr(x + 0.1)} = ${fr(x + 0.1)}0.`);
    },
    axe: () => {
      const u = randInt(0, 8), k = pick([2, 3, 4, 6, 7, 8]);
      return num('Quelle est l’abscisse du point A ?', u + k / 10, [u + k / 100, u + (k - 1) / 10, u + (k + 1) / 10], `L’unité est partagée en 10 : chaque graduation vaut 0,1.`, { step: 0.1, figure: { t: 'axis', ticks: 10, labels: [[0, fr(u)], [10, fr(u + 1)]], at: k, name: 'A' } });
    },
  },
};

const paire = () => pick<[string, string]>([['A', 'B'], ['C', 'D'], ['E', 'F'], ['R', 'S'], ['M', 'N']]);
const ecrit = (kind: 'segment' | 'droite' | 'demi-droite', [a, b]: [string, string]) => (kind === 'segment' ? `[${a}${b}]` : kind === 'droite' ? `(${a}${b})` : `[${a}${b})`);
const GEOMETRIE: Omit<Theme, 'color'> = {
  id: 'geometrie', label: 'Géométrie', icon: '↔', href: 'geometrie',
  make: {
    notation: () => {
      const names = paire(), kind = pick(['segment', 'droite', 'demi-droite'] as const), [a, b] = names;
      return choice('Quelle est la bonne notation ?', ecrit(kind, names), [`[${a}${b}]`, `(${a}${b})`, `[${a}${b})`, `[${b}${a})`], { segment: 'Un crochet de chaque côté : le segment s’arrête aux deux points.', droite: 'Des parenthèses : la droite continue des deux côtés.', 'demi-droite': `Le crochet est du côté de l’origine ${a}.` }[kind], { figure: { t: 'line', kind, names } });
    },
    nature: () => {
      const names = paire(), kind = pick(['segment', 'droite', 'demi-droite'] as const);
      return choice(`Que désigne ${ecrit(kind, names)} ?`, `${kind === 'segment' ? 'un' : 'une'} ${kind}`, ['un segment', 'une droite', 'une demi-droite'], 'Crochet : on s’arrête. Parenthèse : on continue.');
    },
    appartenance: () => {
      const names = paire(), kind = pick(['segment', 'droite', 'demi-droite'] as const), at = pick([-0.5, 0.45, 1.45]);
      const ok = kind === 'droite' || (at > 0 && (kind === 'demi-droite' || at < 1)), n = names[0] === 'M' ? 'K' : 'M';
      return fixed('Quel symbole faut-il ?', ['∈', '∉'], ok ? '∈' : '∉', ok ? `${n} est sur ${ecrit(kind, names)}.` : `${ecrit(kind, names)} s’arrête avant ${n}.`, { big: `${n} … ${ecrit(kind, names)}`, figure: { t: 'line', kind: 'droite', names, m: { n, at } } });
    },
    secantes: () => choice('Deux droites qui se coupent en un point sont…', 'sécantes', ['parallèles', 'alignées', 'confondues'], 'Leur point commun est leur point d’intersection.'),
  },
};

const ANGLES_6E: Omit<Theme, 'color'> = {
  id: 'angles', label: 'Angles', icon: '∠', href: 'angles',
  make: {
    supplementaires, opposes,
    nature: () => {
      const m = pick([randInt(15, 85), 90, randInt(95, 170), 180]);
      return fixed(`Un angle mesure ${m}°. Quelle est sa nature ?`, NATURES, natureOf(m), 'Aigu : moins de 90°. Droit : 90°. Obtus : entre 90° et 180°. Plat : 180°.');
    },
    estimer: () => {
      const all = [30, 70, 120, 160], m = pick(all);
      return fixed('Environ combien mesure cet angle ?', all.map((v) => `${v}°`), `${m}°`, `Compare avec l’angle droit : il est ${m < 90 ? 'plus petit' : 'plus grand'}.`, { figure: { t: 'angle', deg: m, dir: m > 90 ? 0 : 10 } });
    },
    sommet: () => {
      const [a, b, c] = shuffle(['A', 'B', 'C', 'E', 'K', 'R']);
      return choice(`Quel est le sommet de l’angle ^${a}${b}${c}^ ?`, b!, [a!, c!], 'Le sommet s’écrit toujours au milieu.');
    },
    bissectrice: () => {
      const h = randInt(5, 14) * 5;
      return num(`La bissectrice partage un angle de ${2 * h}°. Combien mesure l’angle « ? » ?`, h, [2 * h, 4 * h, Math.abs(180 - 2 * h)], `La bissectrice coupe l’angle en deux angles égaux : ${2 * h} ÷ 2 = ${h}.`, { ...deg, figure: { t: 'angle', deg: 2 * h, dir: 5, half: '?' } });
    },
  },
};

// ── Thèmes de chaque niveau, dans l'ordre de la roue ─────────────────────────

const colored = (color: string, t: Omit<Theme, 'color'>): Theme => ({ ...t, color });
export const THEMES: Record<DefiLevel, Theme[]> = {
  '6eme': [
    colored('#6EE7C0', CALCULS_6E), colored('#FB923C', DECIMAUX), colored('#60A5FA', GEOMETRIE),
    colored('#F472B6', TABLES), colored('#A78BFA', ANGLES_6E), colored('#4ADE80', PROPORTION),
  ],
  '5eme': [
    colored('#34D399', FRACTIONS), colored('#E879F9', LITTERAL), colored('#38BDF8', CALCULS_5E), colored('#FB923C', RELATIFS), colored('#A78BFA', SYMETRIE),
    colored('#6EE7C0', PROPORTION), colored('#F472B6', TABLES), colored('#60A5FA', ANGLES_5E), colored('#FB7185', ARITH),
  ],
};

// ── Tirage ───────────────────────────────────────────────────────────────────

/** Tirage sans remise de n éléments, d'autant plus probables que leur poids est grand. */
const weighted = <T,>(list: T[], weight: (x: T) => number, n: number): T[] =>
  list.map((x) => ({ x, key: Math.random() ** (1 / weight(x)) })).sort((a, b) => b.key - a.key).slice(0, n).map((e) => e.x);

/** Cinq thèmes différents ; les thèmes et les notions souvent ratés sortent plus souvent. */
export function drawDefi(level: DefiLevel, count: number, misses: Record<string, number>): DefiQuestion[] {
  const worst = (prefix: string) => Math.max(0, ...Object.entries(misses).filter(([k]) => k.startsWith(prefix)).map(([, v]) => v));
  return weighted(THEMES[level], (t) => 1 + worst(`defi-${level}:${t.id}.`) + Math.max(0, ...(t.subs ?? []).map((s) => worst(`${s}:`))), count).map((theme) => {
    const notion = (k: string) => `defi-${level}:${theme.id}.${k}`;
    const [key] = weighted(Object.keys(theme.make), (k) => 1 + 2 * (misses[notion(k)] ?? 0), 1);
    return { ...theme.make[key!]!(), theme, notion: notion(key!) };
  });
}
