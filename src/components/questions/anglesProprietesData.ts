/**
 * Angles (5ᵉ, chapitre 6, partie III) — propriétés de parallélisme. Données et générateurs aléatoires.
 * Mêmes conventions de figure que anglesParallelesData.ts (secteurs NE, NW, SW, SE).
 */
import { pick, randInt, shuffle, type P } from './anglesData';
import { intersect, opposite, POS_ORDER, type Geo, type Pos, type Sector } from './anglesParallelesData';

/** Mesure du secteur `pos` quand la droite et la sécante font un angle `alpha` (NE et SW). */
export const measureAt = (alpha: number, pos: Pos) => (pos === 'NE' || pos === 'SW' ? alpha : 180 - alpha);

/** Figure exacte : la droite du haut fait `alphaA` avec la sécante, celle du bas `alphaB`. */
export function geoFor(alphaA: number, alphaB: number): Geo {
  const th1 = randInt(-7, 7);
  const tau = th1 + alphaA;
  const th2 = tau - alphaB;
  const A: P = { x: randInt(150, 190), y: 70 };
  return { th1, th2, tau, A, B: intersect(A, tau, { x: A.x, y: 180 }, th2) };
}

const acuteOrObtuse = () => pick([randInt(55, 78), randInt(102, 125)]);

export type PairRel = 'corr' | 'alt';

function genPairSectors(relation: PairRel): { a: Sector; b: Sector } {
  if (relation === 'corr') {
    const pos = pick(POS_ORDER);
    return { a: { v: 'top', pos }, b: { v: 'bot', pos } };
  }
  const pos = pick<Pos>(['SE', 'SW']);
  return { a: { v: 'top', pos }, b: { v: 'bot', pos: opposite(pos) } };
}

// ── 1. Hypothèse, conclusion, choix de la propriété ───────────────────────────

export interface LogicItem { before: React.ReactNode | string; options: [string, string]; answer: string; explain: string }
export interface LogicEx { kind: 'logic'; items: LogicItem[] }

export function genLogic(): LogicEx {
  const roles: [string, string] = ['l’hypothèse', 'la conclusion'];
  const sentences: [string, string][] = [
    ['deux droites sont parallèles', 'les angles alternes-internes sont égaux'],
    ['deux angles correspondants sont égaux', 'les droites sont parallèles'],
    ['deux angles alternes-internes sont égaux', 'les droites sont parallèles'],
    ['deux droites sont parallèles', 'les angles correspondants sont égaux'],
  ];
  const role: LogicItem[] = shuffle(sentences).slice(0, 2).map(([h, c]) => {
    const askH = Math.random() < 0.5;
    return {
      before: `« Si ${h}, alors ${c}. » La partie « ${askH ? h : c} » est…`,
      options: roles,
      answer: roles[askH ? 0 : 1],
      explain: `Ce qui suit « si » est l’hypothèse (${h}) ; ce qui suit « alors » est la conclusion (${c}).`,
    };
  });
  const props: [string, string] = ['parallèles ⟹ angles égaux', 'angles égaux ⟹ parallèles'];
  const use: LogicItem[] = [
    {
      before: `On sait que (d) // (d′) et on cherche la mesure d’un angle ${pick(['alterne-interne', 'correspondant'])}. J’utilise…`,
      options: props, answer: props[0],
      explain: 'Les droites parallèles sont l’hypothèse : on en déduit que les angles sont égaux.',
    },
    {
      before: `On sait que deux angles ${pick(['alternes-internes', 'correspondants'])} mesurent ${randInt(40, 140)}° tous les deux et on veut prouver que (d) // (d′). J’utilise…`,
      options: props, answer: props[1],
      explain: 'Les angles égaux sont l’hypothèse : on en déduit que les droites sont parallèles.',
    },
  ];
  return { kind: 'logic', items: [...role, ...shuffle(use)] };
}

// ── 2. Calculer des mesures avec des droites parallèles ───────────────────────

export interface MeasureEx { kind: 'measure'; geo: Geo; alpha: number; given: Sector; asked: { s: Sector; name: string }[] }

export function genMeasure(): MeasureEx {
  const alpha = acuteOrObtuse();
  const all: Sector[] = (['top', 'bot'] as const).flatMap((v) => POS_ORDER.map((pos) => ({ v, pos })));
  const [given, ...rest] = shuffle(all);
  // au moins deux angles sur l'autre droite
  const other = rest.filter((s) => s.v !== given!.v).slice(0, 2);
  const same = rest.filter((s) => s.v === given!.v).slice(0, 1);
  const asked = shuffle([...other, ...same]).map((s, i) => ({ s, name: ['x', 'y', 'z'][i]! }));
  return { kind: 'measure', geo: geoFor(alpha, alpha), alpha, given: given!, asked };
}

// ── 3. Parallèles ou pas ? ────────────────────────────────────────────────────

export interface TestItem { geo: Geo; a: Sector; b: Sector; mA: number; mB: number; relation: PairRel }
export interface TestEx { kind: 'test'; items: TestItem[] }

export function genTest(): TestEx {
  const equal = shuffle([true, false, pick([true, false])]);
  const rels = shuffle<PairRel>(['corr', 'alt', pick<PairRel>(['corr', 'alt'])]);
  const items = equal.map((eq, i): TestItem => {
    const relation = rels[i]!;
    const alphaA = pick([randInt(55, 76), randInt(104, 125)]);
    const alphaB = eq ? alphaA : alphaA + pick([-3, -2, -1, 1, 2, 3]);
    const { a, b } = genPairSectors(relation);
    return { geo: geoFor(alphaA, alphaB), a, b, mA: measureAt(alphaA, a.pos), mB: measureAt(alphaB, b.pos), relation };
  });
  return { kind: 'test', items };
}

// ── 4. L'exemple du cours : (DE) et (CF) sont-elles parallèles ? ──────────────

export interface ProofEx { kind: 'proof'; geo: Geo; m: number; n: number; parallel: boolean }

export function genProof(): ProofEx {
  const m = randInt(65, 82);
  const parallel = Math.random() < 0.5;
  const fbg = parallel ? m : m + pick([-4, -3, -2, 2, 3, 4]);
  // EAB = secteur SE en A, CBG = secteur SW en B
  return { kind: 'proof', geo: geoFor(180 - m, 180 - fbg), m, n: 180 - fbg, parallel };
}

// ── 5 et 6. Triangles coupés par une parallèle ────────────────────────────────

export interface TriangleEx { kind: 'triangle'; a: number; c: number }
export function genTriangle(): TriangleEx {
  return { kind: 'triangle', a: randInt(50, 75), c: randInt(48, 65) };
}

export interface ShadeEx { kind: 'shade'; k: number; l: number }
export function genShade(): ShadeEx {
  return { kind: 'shade', k: randInt(45, 58), l: randInt(66, 84) };
}

export type PropEx = LogicEx | MeasureEx | TestEx | ProofEx | TriangleEx | ShadeEx;

export const buildProprietes = (): PropEx[] => [genLogic(), genMeasure(), genTest(), genProof(), genTriangle(), genShade()];
