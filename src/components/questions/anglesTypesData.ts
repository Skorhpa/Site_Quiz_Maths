/**
 * Angles (6ème, chapitre 6, partie IV) — « Types d'angles » : adjacents, opposés par le sommet,
 * supplémentaires. Pure data and random generators (see anglesData.ts for conventions).
 */
import { pick, randInt, shuffle } from './anglesData';

export type PairType = 'adjacents' | 'opposes' | 'supplementaires' | 'adjsupp' | 'aucun';
export const PAIR_TYPES: { id: PairType; label: string }[] = [
  { id: 'adjacents', label: 'adjacents' },
  { id: 'opposes', label: 'opposés par le sommet' },
  { id: 'supplementaires', label: 'supplémentaires' },
  { id: 'adjsupp', label: 'adjacents et supplémentaires' },
  { id: 'aucun', label: 'rien de tout cela' },
];

/** Why two angles are not adjacent. */
export type NotAdjacent = 'noSide' | 'overlap' | 'twoVertices';

export interface PairConfig {
  type: PairType;
  /** rotation of the figure. */
  dir: number;
  /** measures of the two coloured angles. */
  a: number;
  b: number;
  /** only for type « aucun ». */
  why?: NotAdjacent;
}

function genPair(type: PairType): PairConfig {
  const tilt = randInt(-20, 20);
  switch (type) {
    case 'adjacents': {
      const a = randInt(30, 65);
      return { type, dir: randInt(0, 359), a, b: randInt(30, 135 - a) };
    }
    case 'opposes': {
      const a = pick([randInt(35, 65), randInt(115, 140)]);
      return { type, dir: randInt(0, 179), a, b: a };
    }
    case 'supplementaires': {
      const a = randInt(25, 70);
      return { type, dir: tilt / 2, a, b: 180 - a };
    }
    case 'adjsupp': {
      const a = pick([randInt(35, 70), randInt(110, 145)]);
      return { type, dir: tilt, a, b: 180 - a };
    }
    case 'aucun': {
      const why = pick(['noSide', 'overlap', 'twoVertices'] as const);
      return { type, why, dir: tilt, a: randInt(30, 45), b: randInt(30, 45) };
    }
  }
}

/** QCM: which type of pair is drawn? */
export interface PairQcmEx { kind: 'pairQcm'; items: PairConfig[] }
export function genPairQcm(): PairQcmEx {
  const types: PairType[] = shuffle<PairType>(['adjacents', 'opposes', 'supplementaires', 'adjsupp', 'aucun']).slice(0, 4);
  return { kind: 'pairQcm', items: types.map(genPair) };
}

/** Tick the three conditions of adjacent angles. */
export interface CriteriaEx { kind: 'criteria'; items: PairConfig[] }
export const criteriaOf = (c: PairConfig): [boolean, boolean, boolean] => {
  if (c.why === 'noSide') return [true, false, false];
  if (c.why === 'overlap') return [true, true, false];
  if (c.why === 'twoVertices') return [false, true, true];
  return [true, true, true];
};
export function genCriteria(): CriteriaEx {
  const [w1, w2] = shuffle(['noSide', 'overlap', 'twoVertices'] as const);
  const bad = [w1!, w2!].map((why): PairConfig => ({ ...genPair('aucun'), why }));
  return { kind: 'criteria', items: shuffle([genPair('adjacents'), ...bad]) };
}

/** A line crossing two others: 8 numbered angles, « opposés par le sommet » or « supplémentaires »? */
export interface NumberedEx {
  kind: 'numbered';
  /** directions of the two lines, and of the line crossing them. */
  d1: number; d2: number; t: number;
  asked: { p: [number, number]; opposite: boolean }[];
}
export function genNumbered(): NumberedEx {
  const d1 = randInt(-8, 12);
  const asked = shuffle([[0, true], [0, false], [4, true], [4, false]] as const).map(([base, opposite]) => {
    const k = randInt(0, 3);
    const other = opposite ? (k + 2) % 4 : (k + pick([1, 3])) % 4;
    const p = [base + k + 1, base + other + 1].sort((x, y) => x - y) as [number, number];
    return { p, opposite };
  });
  return { kind: 'numbered', d1, d2: d1 + pick([-9, -6, 6, 9]), t: pick([randInt(60, 75), randInt(108, 120)]), asked };
}

/** Are the two measures supplementary? Then compute a supplement. */
export interface SupplementEx { kind: 'supplement'; pairs: [number, number][]; given: number[] }
export function genSupplement(): SupplementEx {
  const a = randInt(25, 155), b = randInt(25, 155), c = randInt(15, 75);
  const pairs: [number, number][] = shuffle([
    [a, 180 - a],
    [b, 180 - b + pick([-10, -1, 1, 10])],
    [c, 90 - c], // complementary: a classic trap
  ]);
  return { kind: 'supplement', pairs, given: [randInt(12, 80), randInt(81, 99), randInt(100, 168)] };
}

/** Two intersecting lines, one measure given: find the three others. */
export interface CrossEx { kind: 'cross'; dir: number; m: number; given: number; names: string[] }
export function genCross(): CrossEx {
  return { kind: 'cross', dir: randInt(-15, 25), m: pick([randInt(35, 75), randInt(105, 145)]), given: randInt(0, 3), names: ['x̂', 'ŷ', 'ẑ', 't̂'] };
}

export type TypesEx = PairQcmEx | CriteriaEx | NumberedEx | SupplementEx | CrossEx;

export const buildTypes = (): TypesEx[] => [genPairQcm(), genCriteria(), genNumbered(), genSupplement(), genCross()];
