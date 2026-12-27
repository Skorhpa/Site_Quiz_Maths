import { pick, randInt, shuffle } from './anglesData';
import { baked } from './MiniGameKit';

/** Le chat et les égalités de « Chat perché », communs aux traversées (ChatStage) et au final (ChatFinale). */

const CAT_BOX = [-52, -152, 104, 118] as const;
const CAT = `
<path d="M-18 -58C-46 -56 -50 -82 -38 -92" stroke="#FB923C" stroke-width="9" fill="none" stroke-linecap="round"/>
<path d="M-12 -62L-16 -40M12 -62L16 -40" stroke="#FB923C" stroke-width="10" stroke-linecap="round"/>
<path d="M-21 -92C-25 -62 -20 -52 0 -52C20 -52 25 -62 21 -92Z" fill="#FB923C"/><path d="M-11 -84C-14 -64 -10 -56 0 -56C10 -56 14 -64 11 -84Z" fill="#F0EDE8"/>
<path d="M-27 -118L-29 -147L-9 -134ZM27 -118L29 -147L9 -134Z" fill="#FB923C"/><path d="M-23 -126L-24 -139L-14 -132ZM23 -126L24 -139L14 -132Z" fill="#F472B6"/>
<ellipse cx="0" cy="-114" rx="30" ry="25" fill="#FB923C"/><path d="M-4 -138H4L2 -127H-2ZM-15 -136L-9 -138L-8 -128ZM15 -136L9 -138L8 -128Z" fill="#1A1D27" opacity=".28"/>
<ellipse cx="0" cy="-104" rx="14" ry="10" fill="#F0EDE8"/>
<circle cx="-12" cy="-117" r="7.500" fill="#F0EDE8"/><circle cx="12" cy="-117" r="7.500" fill="#F0EDE8"/><circle cx="-11" cy="-116" r="4" fill="#1A1D27"/><circle cx="13" cy="-116" r="4" fill="#1A1D27"/>
<path d="M-4 -108H4L0 -103Z" fill="#F472B6"/><path d="M0 -103Q-4 -97 -8 -100M0 -103Q4 -97 8 -100M-18 -105L-34 -109M-18 -101L-34 -99M18 -105L34 -109M18 -101L34 -99" stroke="#1A1D27" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M-15 -90L0 -84L15 -90V-78L0 -84L-15 -78Z" fill="#A78BFA"/>`;
export const catSprite = () => baked(CAT, CAT_BOX);

// ── Les égalités ──────────────────────────────────────────────────────────────

/** Un membre : son écriture, sa valeur pour un x donné et le calcul écrit. */
export interface Side { text: string; at: (x: number) => number; work: (x: number) => string }
export interface Test { left: Side; right: Side; choices: number[] }

const linear = (a: number, b: number): Side => ({
  text: `${a}x${b ? ` + ${b}` : ''}`, at: (x) => a * x + b, work: (x) => `${a} × ${x}${b ? ` + ${b}` : ''} = ${a * x + b}`,
});
/** La bonne valeur et trois autres, dans l'ordre croissant. */
const around = (s: number, more: number[] = []) => {
  const others = shuffle([s - 2, s - 1, s + 1, s + 2, s + 3].filter((v) => v >= 1 && !more.includes(v)));
  return [s, ...more, ...others].slice(0, 4).sort((a, b) => a - b);
};
export const TESTS: (() => Test)[] = [
  () => {
    const s = randInt(3, 8), b = randInt(4, 9), c = s + b;
    return { left: { text: `x + ${b}`, at: (x) => x + b, work: (x) => `${x} + ${b} = ${x + b}` }, right: { text: String(c), at: () => c, work: () => String(c) }, choices: around(s, [c + b]) };
  },
  () => {
    const s = randInt(3, 7), b = randInt(2, 4), a = b + randInt(1, 3);
    return { left: linear(a, 0), right: linear(b, (a - b) * s), choices: around(s) };
  },
  () => {
    const s = randInt(4, 7), b = randInt(2, s - 1);
    return { left: { text: 'x²', at: (x) => x * x, work: (x) => `${x} × ${x} = ${x * x}` }, right: linear(b, s * (s - b)), choices: around(s) };
  },
];

/** Une égalité du final, et la valeur de x pour laquelle il faut la tester. */
export interface Claim { left: Side; right: Side; x: number; holds: boolean }
export function newClaim(level: number): Claim {
  const times = (): Test => { const s = randInt(3, 9), a = randInt(2, 6), c = a * s; return { left: linear(a, 0), right: { text: String(c), at: () => c, work: () => String(c) }, choices: around(s) }; };
  const both = (): Test => {
    const s = randInt(2, 6), a = randInt(3, 5), b = randInt(1, 9), c = (a - 1) * s + b;
    return { left: linear(a, b), right: { text: `x + ${c}`, at: (x) => x + c, work: (x) => `${x} + ${c} = ${x + c}` }, choices: around(s) };
  };
  const { left, right, choices } = pick([[TESTS[0]!, times], [TESTS[1]!, both, times], [TESTS[2]!, TESTS[1]!, both]][level]!)();
  const good = choices.filter((x) => left.at(x) === right.at(x)), bad = choices.filter((x) => left.at(x) !== right.at(x)), holds = Math.random() < 0.5;
  return { left, right, x: pick(holds ? good : bad), holds };
}
