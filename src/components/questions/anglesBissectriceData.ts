/**
 * Angles (6ème, chapitre 6) — « Bissectrice » : exercices 2, 3 et 4 de la fiche 9.
 * Données pures et générateurs (conventions : voir anglesData.ts).
 */
import { dirPt, pick, randInt, shuffle, type P } from './anglesData';

/** Exercice 2 : tableau angle xOy / angle xOz. */
export interface BisTableEx { kind: 'bisTable'; cols: { half: number; hidden: 'total' | 'half' }[] }

export function genBisTable(): BisTableEx {
  const halves = new Set<number>();
  while (halves.size < 6) halves.add(randInt(17, 88));
  const hidden = shuffle<'total' | 'half'>(['total', 'total', 'total', 'half', 'half', 'half']);
  return { kind: 'bisTable', cols: [...halves].map((half, i) => ({ half, hidden: hidden[i]! })) };
}

/** Exercice 3 : rapporteur posé (graduations de 10°), le premier côté sur un « 0 ». */
export interface BisCoarseItem {
  /** rotation du rapporteur. */
  rot: number;
  m: number;
  /** directions des deux côtés et de la bissectrice. */
  s1: number; s2: number; bis: number;
  names: [string, string, string];
}
export interface BisCoarseEx { kind: 'bisCoarse'; items: BisCoarseItem[] }

export function genBisCoarse(): BisCoarseEx {
  // mesures multiples de 20 : la bissectrice tombe sur une graduation
  const measures = shuffle([60, 80, 100, 120, 140]).slice(0, 4);
  const rots = shuffle([randInt(15, 25), randInt(-30, -20), randInt(195, 205), randInt(28, 38)]);
  const names = shuffle<[string, string, string]>([['x', 'A', 'y'], ['u', 'B', 'v'], ['r', 'C', 't'], ['m', 'D', 'n']]);
  const items = measures.map((m, i): BisCoarseItem => {
    const rot = rots[i]!;
    const right = Math.random() < 0.5; // le premier côté est sur le 0 de droite ou de gauche
    const s1 = right ? rot : rot + 180;
    const s2 = right ? rot + m : rot + 180 - m;
    const bis = right ? rot + m / 2 : rot + 180 - m / 2;
    const n = names[i]!;
    // la demi-droite à tracer s'appelle [t) : on évite ce nom pour un côté
    return { rot, m, s1, s2, bis, names: n[2] === 't' ? [n[0], n[1], 's'] : n };
  });
  return { kind: 'bisCoarse', items };
}

/** Exercice 4 : rapporteur mobile. */
export interface BisMeasureItem {
  s1: number; m: number; bis: number;
  vertex: P;
  names: [string, string, string];
  /** la mesure est écrite sur la figure (premier angle de la fiche). */
  shown: boolean;
}
export interface BisMeasureEx { kind: 'bisMeasure'; items: BisMeasureItem[] }

function genMeasureItem(m: number, names: [string, string, string], shown: boolean): BisMeasureItem {
  // la figure peut s'ouvrir vers le haut, la droite, la gauche ou le bas
  const base = m > 110 ? pick([90, 270]) : pick([0, 90, 180, 270]);
  const bis = base + randInt(-12, 12);
  const vertex = dirPt({ x: 240, y: 170 }, base + 180, base % 180 === 0 ? 85 : 70);
  return { s1: bis - m / 2, m, bis, vertex, names, shown };
}

export function genBisMeasure(): BisMeasureEx {
  const even = (a: number, b: number) => 2 * randInt(a / 2, b / 2);
  return {
    kind: 'bisMeasure',
    items: [
      genMeasureItem(even(40, 70), ['x', 'E', 'y'], true),
      genMeasureItem(even(100, 150), ['z', 'F', 'u'], false),
      genMeasureItem(even(26, 50), ['m', 'G', 'l'], false),
    ],
  };
}

export type BisEx = BisTableEx | BisCoarseEx | BisMeasureEx;

export const buildBissectrice = (): BisEx[] => [genBisTable(), genBisCoarse(), genBisMeasure()];
