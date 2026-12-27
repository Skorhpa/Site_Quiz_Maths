import { pick, randInt, shuffle } from './anglesData';
import { baked } from './MiniGameKit';

/** Le manchot et le vocabulaire de « Manchot canon », communs aux tirs (ManchotStage) et au final (ManchotFinale). */

const BIRD_BOX = [-34, -76, 74, 82] as const;
const BIRD = `
<path d="M-17 -30C-30 -24 -32 -10 -27 -4C-21 -6 -15 -14 -14 -22ZM17 -30C30 -24 32 -10 27 -4C21 -6 15 -14 14 -22Z" fill="#60A5FA"/>
<ellipse cx="-9" cy="0" rx="10" ry="5" fill="#FB923C"/><ellipse cx="9" cy="0" rx="10" ry="5" fill="#FB923C"/>
<path d="M0 -72C17 -72 21 -56 21 -42C23 -28 24 -2 0 -2C-24 -2 -23 -28 -21 -42C-21 -56 -17 -72 0 -72Z" fill="#60A5FA"/>
<path d="M0 -36C13 -36 16 -26 16 -19C16 -9 10 -4 0 -4C-10 -4 -16 -9 -16 -19C-16 -26 -13 -36 0 -36Z" fill="#F0EDE8"/>
<path d="M-15 -9A17 14 0 0 0 15 -9A20 24 0 0 1 -15 -9Z" fill="#1A1D27" opacity=".14"/>
<path d="M-20 -41C-8 -34 8 -34 20 -41L21 -34C8 -27 -8 -27 -21 -34Z" fill="#F472B6"/><path d="M-19 -36L-33 -30L-31 -20L-16 -31Z" fill="#F472B6"/>
<path d="M-21 -58H21" stroke="#1A1D27" stroke-width="5"/>
<circle cx="-8" cy="-57" r="9" fill="#FB923C"/><circle cx="9" cy="-57" r="9" fill="#FB923C"/>
<circle cx="-8" cy="-57" r="6" fill="#F0EDE8"/><circle cx="9" cy="-57" r="6" fill="#F0EDE8"/><circle cx="-6.500" cy="-57" r="3" fill="#1A1D27"/><circle cx="10.500" cy="-57" r="3" fill="#1A1D27"/>
<path d="M-6 -47H8L1 -39Z" fill="#FB923C"/>`;
export const birdSprite = () => baked(BIRD, BIRD_BOX);

/** Le manchot de dos, sur sa luge. */
const SLED_BOX = [-52, -88, 104, 96] as const;
const SLED = `
<path d="M-38 -2V6M38 -2V6" stroke="#7A7F94" stroke-width="7" stroke-linecap="round"/>
<path d="M-20 -38C-40 -36 -48 -22 -46 -14C-36 -14 -24 -20 -17 -28ZM20 -38C40 -36 48 -22 46 -14C36 -14 24 -20 17 -28Z" fill="#60A5FA"/>
<path d="M0 -84C18 -84 23 -68 23 -52C26 -36 27 -8 0 -8C-27 -8 -26 -36 -23 -52C-23 -68 -18 -84 0 -84Z" fill="#60A5FA"/>
<path d="M0 -84C18 -84 23 -68 23 -52C26 -36 27 -8 0 -8C16 -24 14 -62 0 -84Z" fill="#1A1D27" opacity=".14"/>
<path d="M-22 -72H22" stroke="#1A1D27" stroke-width="6"/><rect x="-7" y="-77" width="14" height="10" rx="3" fill="#FB923C"/>
<path d="M-24 -54C-8 -47 8 -47 24 -54L25 -44C8 -37 -8 -37 -25 -44Z" fill="#F472B6"/><path d="M4 -44L16 -22L26 -26L17 -46Z" fill="#F472B6"/>
<rect x="-44" y="-16" width="88" height="16" rx="8" fill="#FB923C"/><path d="M-36 -8H36" stroke="#F0EDE8" stroke-width="4" stroke-linecap="round"/>`;
export const sledSprite = () => baked(SLED, SLED_BOX);

// ── Vocabulaire ───────────────────────────────────────────────────────────────

export type Op = '+' | '−' | '×';
export interface Shot { a: number; b: number; op: Op; factors: boolean }
export const WORD: Record<Op, { the: string; name: string; from: string; parts: string }> = {
  '+': { the: 'la somme', name: 'Une somme', from: "une addition", parts: 'termes' },
  '−': { the: 'la différence', name: 'Une différence', from: "une soustraction", parts: 'termes' },
  '×': { the: 'le produit', name: 'Un produit', from: "une multiplication", parts: 'facteurs' },
};
export const OPS: Op[] = ['+', '−', '×'];
export const compute = (a: number, b: number, op: Op) => (op === '+' ? a + b : op === '−' ? a - b : a * b);
export const inWords = ({ a, b }: Pick<Shot, 'a' | 'b'>, op: Op) => `${WORD[op].the} de ${a} ${op === '×' ? 'par' : 'et de'} ${b}`;

/** Trois tunnels, un seul bon ; `why` : la règle à retenir. */
export interface Gates { ask: string; choices: string[]; good: string; lesson: string; why: string }
export function newGates(level: number): Gates {
  const op = pick(OPS), a = randInt(6, 15), b = randInt(2, 5), w = WORD[op], calc = (o: Op) => `${a} ${o} ${b}`, all = shuffle(OPS);
  const why = `${w.name} est le résultat d’${w.from}, entre des ${w.parts}`;
  const kind = pick([['words'], ['words', 'result', 'parts'], ['result', 'parts', 'factors', 'nested']][level]!);
  if (kind === 'result') return { ask: `Dans ${calc(op)} = ${compute(a, b, op)}, le nombre ${compute(a, b, op)} est…`, choices: all.map((o) => WORD[o].the), good: w.the, lesson: `${compute(a, b, op)} est ${w.the} de ${a} ${op === '×' ? 'par' : 'et de'} ${b}`, why };
  if (kind === 'parts') return { ask: `Dans ${calc(op)}, les nombres ${a} et ${b} sont…`, choices: shuffle(['les termes', 'les facteurs', 'les produits']), good: `les ${w.parts}`, lesson: `Dans ${calc(op)}, ${a} et ${b} sont les ${w.parts}`, why };
  if (kind === 'factors') return { ask: `Le calcul dont les facteurs sont ${a} et ${b}`, choices: all.map(calc), good: calc('×'), lesson: `Dans ${calc('×')}, les facteurs sont ${a} et ${b}`, why: 'On parle de facteurs dans une multiplication, et de termes dans une addition ou une soustraction' };
  if (kind === 'nested') {
    const c = randInt(6, 9), good = `${a} + ${b} × ${c}`;
    return { ask: `La somme de ${a} et du produit de ${b} par ${c}`, choices: shuffle([good, `${a} × ${b} + ${c}`, `${a} × (${b} + ${c})`]), good, lesson: `La somme de ${a} et du produit de ${b} par ${c} s’écrit ${good}`, why: `Le produit de ${b} par ${c} est l’un des deux termes de la somme` };
  }
  const ask = inWords({ a, b }, op);
  return { ask: `${ask[0]!.toUpperCase()}${ask.slice(1)}`, choices: all.map(calc), good: calc(op), lesson: `${ask[0]!.toUpperCase()}${ask.slice(1)}, c’est ${calc(op)}`, why };
}
