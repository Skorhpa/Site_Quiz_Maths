/**
 * Angles (5ᵉ, chapitre 6, partie II) — angles alternes-internes et angles correspondants.
 * Géométrie d'une figure « deux droites et une sécante » et générateurs d'exercices.
 *
 * Convention : sur chaque sommet, les quatre angles sont repérés par leur position par rapport à la sécante
 * (orientée vers le haut) et à la droite : NE, NW, SW, SE. Numérotation du livre : 1=NW 2=NE 3=SE 4=SW (sommet du haut),
 * 5=NW 6=NE 7=SE 8=SW (sommet du bas).
 */
import { dirPt, norm360, pick, randInt, shuffle, type P } from './anglesData';

export type Vertex = 'top' | 'bot';
export type Pos = 'NE' | 'NW' | 'SW' | 'SE';
export const POS_ORDER: Pos[] = ['NE', 'NW', 'SW', 'SE'];
export const opposite = (p: Pos): Pos => POS_ORDER[(POS_ORDER.indexOf(p) + 2) % 4]!;

export interface Sector { v: Vertex; pos: Pos }
export const sameSector = (a: Sector, b: Sector) => a.v === b.v && a.pos === b.pos;

/** Numéro (1 à 8) d'un angle selon la numérotation du livre. */
const NUM: Record<Pos, number> = { NW: 1, NE: 2, SE: 3, SW: 4 };
export const numberOf = ({ v, pos }: Sector) => NUM[pos] + (v === 'bot' ? 4 : 0);

export type Relation = 'corr' | 'alt' | 'opp' | 'supp';
export const RELATION_LABEL: Record<Relation, string> = {
  corr: 'correspondants',
  alt: 'alternes-internes',
  opp: 'opposés par le sommet',
  supp: 'supplémentaires',
};

/** Relation entre deux angles de la figure (null si ce n'est aucune des quatre du programme). */
export function relationOf(a: Sector, b: Sector): Relation | null {
  if (a.v === b.v) {
    if (a.pos === b.pos) return null;
    return opposite(a.pos) === b.pos ? 'opp' : 'supp';
  }
  if (a.pos === b.pos) return 'corr';
  if (opposite(a.pos) === b.pos) {
    const top = a.v === 'top' ? a : b;
    return top.pos === 'SE' || top.pos === 'SW' ? 'alt' : null; // alternes-internes = à l'intérieur de la bande
  }
  return null;
}

// ── Géométrie ────────────────────────────────────────────────────────────────

/** Directions [d1, d2] (sens trigonométrique) du secteur `pos` pour une droite de direction θ et une sécante de direction τ. */
export function sectorDirs(theta: number, tau: number, pos: Pos): [number, number] {
  switch (pos) {
    case 'NE': return [theta, tau];
    case 'NW': return [tau, theta + 180];
    case 'SW': return [theta + 180, tau + 180];
    case 'SE': return [tau + 180, theta + 360];
  }
}

/** Direction de la bissectrice d'un secteur. */
export function sectorMid(theta: number, tau: number, pos: Pos): number {
  const [d1, d2] = sectorDirs(theta, tau, pos);
  return d1 + norm360(d2 - d1) / 2;
}

/** Intersection de la droite (p, direction dp) et de la droite (q, direction dq). */
export function intersect(p: P, dp: number, q: P, dq: number): P {
  const origin: P = { x: 0, y: 0 };
  const a = dirPt(origin, dp, 1), b = dirPt(origin, dq, 1);
  const cross = (u: P, v: P) => u.x * v.y - u.y * v.x;
  const s = cross({ x: q.x - p.x, y: q.y - p.y }, b) / cross(a, b);
  return { x: p.x + s * a.x, y: p.y + s * a.y };
}

export interface Geo {
  /** directions des deux droites et de la sécante. */
  th1: number; th2: number; tau: number;
  A: P; B: P;
}

/** Une droite du haut, une droite du bas, et une sécante qui les coupe en A et en B. */
export function genGeo(): Geo {
  const th1 = randInt(-8, 8);
  const th2 = th1 + pick([randInt(-12, -5), randInt(5, 12)]);
  const tau = pick([randInt(58, 80), randInt(100, 122)]);
  const A: P = { x: randInt(140, 200), y: 70 };
  const B = intersect(A, tau, { x: A.x, y: 175 }, th2);
  return { th1, th2, tau, A, B };
}

// ── Exercices ────────────────────────────────────────────────────────────────

/** Fiche 2, ex. 1 et 2 : cliquer sur l'angle correspondant / alterne-interne à l'angle donné. */
export interface PickItem { geo: Geo; given: Sector; answer: Sector }
export interface PickEx { kind: 'pick'; relation: 'corr' | 'alt'; items: PickItem[] }

function genPickItem(relation: 'corr' | 'alt'): PickItem {
  const geo = genGeo();
  const v: Vertex = pick<Vertex>(['top', 'bot']);
  const pos = relation === 'alt'
    ? pick<Pos>(v === 'top' ? ['SE', 'SW'] : ['NE', 'NW'])
    : pick(POS_ORDER);
  const other: Vertex = v === 'top' ? 'bot' : 'top';
  return { geo, given: { v, pos }, answer: { v: other, pos: relation === 'alt' ? opposite(pos) : pos } };
}
export const genPick = (relation: 'corr' | 'alt'): PickEx => ({
  kind: 'pick', relation, items: [genPickItem(relation), genPickItem(relation)],
});

/** Fiche 2, ex. 3 et 4 : « les angles … et … sont… » (numéros ou noms de lettres). */
export interface PairsEx {
  kind: 'pairs';
  naming: 'numbers' | 'letters';
  geo: Geo;
  /** lettres de la figure (mode `letters`) : extrémités gauche/droite des deux droites, haut/bas de la sécante. */
  letters: { L1: string; R1: string; L2: string; R2: string; U: string; D: string; A: string; B: string };
  questions: { a: Sector; b: Sector; relation: Relation }[];
}

function sectorOfRelation(relation: Relation): [Sector, Sector] {
  const v: Vertex = pick<Vertex>(['top', 'bot']);
  const pos = pick(POS_ORDER);
  switch (relation) {
    case 'corr': return [{ v: 'top', pos }, { v: 'bot', pos }];
    case 'alt': {
      const p = pick<Pos>(['SE', 'SW']);
      return [{ v: 'top', pos: p }, { v: 'bot', pos: opposite(p) }];
    }
    case 'opp': return [{ v, pos }, { v, pos: opposite(pos) }];
    case 'supp': return [{ v, pos }, { v, pos: POS_ORDER[(POS_ORDER.indexOf(pos) + pick([1, 3])) % 4]! }];
  }
}

export function genPairs(naming: 'numbers' | 'letters'): PairsEx {
  const relations: Relation[] = naming === 'numbers'
    ? ['corr', 'corr', 'alt', 'alt', 'opp', 'supp']
    : ['corr', 'alt', 'supp', 'opp', pick<Relation>(['corr', 'alt'])];
  const seen = new Set<string>();
  const questions: PairsEx['questions'] = [];
  for (const relation of shuffle(relations)) {
    for (let k = 0; k < 20; k++) {
      let [a, b] = sectorOfRelation(relation);
      if (Math.random() < 0.5) [a, b] = [b, a];
      const key = [numberOf(a), numberOf(b)].sort().join('-');
      if (seen.has(key)) continue;
      seen.add(key);
      questions.push({ a, b, relation });
      break;
    }
  }
  const [L1, R1, L2, R2, U, D] = shuffle('xyzwrtuvmnps'.split('')).slice(0, 6) as [string, string, string, string, string, string];
  return { kind: 'pairs', naming, geo: genGeo(), letters: { L1, R1, L2, R2, U, D, A: 'A', B: 'B' }, questions };
}

/** Nom d'un angle à partir des lettres de la figure : ex. zAr. */
export function angleName(s: Sector, l: PairsEx['letters']): string {
  const V = s.v === 'top' ? l.A : l.B;
  const Lf = s.v === 'top' ? l.L1 : l.L2;
  const Rt = s.v === 'top' ? l.R1 : l.R2;
  switch (s.pos) {
    case 'NE': return `${l.U}${V}${Rt}`;
    case 'NW': return `${Lf}${V}${l.U}`;
    case 'SW': return `${Lf}${V}${l.D}`;
    case 'SE': return `${Rt}${V}${l.D}`;
  }
}

/** Fiche 2, ex. 5 : deux sécantes, deux paires d'angles coloriées — quelle sécante, quel type ? */
export interface SecantsEx {
  kind: 'secants';
  th1: number; th2: number; tau1: number; tau2: number;
  C: P; D: P; F: P; E: P;
  /** pair 0 (bleue) et pair 1 (verte) : sécante (0 ou 1) qui les détermine, et relation. */
  pairs: { secant: 0 | 1; relation: 'corr' | 'alt'; top: Pos }[];
}

export function genSecants(): SecantsEx {
  const th1 = randInt(-6, 6), th2 = randInt(-6, 6);
  const tau1 = pick([randInt(62, 78), randInt(102, 118)]);
  const tau2 = pick([randInt(62, 78), randInt(102, 118)]);
  const C: P = { x: 105, y: 75 };
  const D = dirPt(C, th1, 150);
  const base: P = { x: 40, y: 175 };
  const F = intersect(C, tau1, base, th2), E = intersect(D, tau2, base, th2);
  const first = Math.random() < 0.5 ? 0 : 1;
  const rels = shuffle<'corr' | 'alt'>(['corr', 'alt']);
  const pairs = [0, 1].map((i) => {
    const relation = rels[i]!;
    return { secant: (i === 0 ? first : 1 - first) as 0 | 1, relation, top: pick<Pos>(relation === 'alt' ? ['SE', 'SW'] : POS_ORDER) };
  });
  return { kind: 'secants', th1, th2, tau1, tau2, C, D, F, E, pairs };
}

export type ParaEx = PickEx | PairsEx | SecantsEx;

export const buildParalleles = (): ParaEx[] => [genPick('corr'), genPick('alt'), genPairs('numbers'), genPairs('letters'), genSecants()];
