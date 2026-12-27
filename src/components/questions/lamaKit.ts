import { C } from './ProportionnaliteVividKit';
import { pick, randInt, shuffle } from './anglesData';
import { baked } from './MiniGameKit';

/** Personnages et formules de « Lama turbo », communs aux falaises (LamaStage) et au final (LamaFinale). */

const LAMA_BOX = [-62, -118, 128, 120] as const;
const LAMA = `
<path d="M-30 -30V-3M-16 -28V-3M14 -28V-3M27 -30V-3" stroke="#F0EDE8" stroke-width="10" stroke-linecap="round"/>
<path d="M-34 -2H-25M-20 -2H-11M10 -2H19M23 -2H32" stroke="#7A7F94" stroke-width="5" stroke-linecap="round"/>
<circle cx="-42" cy="-52" r="10" fill="#F0EDE8"/>
<path d="M-40 -46C-42 -66 -20 -68 -6 -64C6 -68 14 -66 18 -72L20 -96H42L40 -52C40 -34 32 -26 20 -26H-22C-34 -26 -40 -34 -40 -46Z" fill="#F0EDE8"/>
<path d="M-38 -38C-34 -28 -28 -26 -22 -26H20C30 -26 36 -31 39 -40C22 -33 -20 -33 -38 -38Z" fill="#1A1D27" opacity=".14"/>
<path d="M-26 -66H6L10 -40H-30Z" fill="#F472B6"/><path d="M-27 -58H7M-29 -47H9" stroke="#FB923C" stroke-width="4"/><path d="M-30 -40V-34M-20 -40V-34M-10 -40V-34M0 -40V-34M10 -40V-34" stroke="#F472B6" stroke-width="4" stroke-linecap="round"/>
<path d="M20 -102L17 -117L28 -106ZM36 -105L42 -118L45 -102Z" fill="#F0EDE8"/>
<ellipse cx="36" cy="-93" rx="20" ry="16" fill="#F0EDE8"/><ellipse cx="50" cy="-87" rx="12" ry="9" fill="#FB923C" opacity=".55"/>
<path d="M20 -108C26 -114 38 -114 42 -106C38 -100 26 -100 20 -108Z" fill="#FB923C"/>
<circle cx="33" cy="-95" r="6" fill="#1A1D27"/><circle cx="35" cy="-97" r="2" fill="#F0EDE8"/><path d="M46 -82Q52 -78 57 -83" stroke="#1A1D27" stroke-width="2.500" fill="none" stroke-linecap="round"/>
<path d="M19 -76C26 -70 36 -70 42 -76V-68C36 -62 26 -62 19 -68Z" fill="#38BDF8"/>`;

const UFO_BOX = [-92, -64, 184, 98] as const;
const UFO = `
<path d="M-40 -14C-40 -74 40 -74 40 -14Z" fill="#38BDF8"/><path d="M-24 -30C-20 -48 -8 -54 2 -54" stroke="#F0EDE8" stroke-width="5" fill="none" stroke-linecap="round"/>
<ellipse cx="6" cy="-26" rx="13" ry="15" fill="#4ADE80"/><circle cx="1" cy="-28" r="4" fill="#1A1D27"/><circle cx="12" cy="-28" r="4" fill="#1A1D27"/>
<ellipse cx="0" cy="2" rx="88" ry="24" fill="#A78BFA"/><path d="M-88 2A88 24 0 0 0 88 2A92 16 0 0 1 -88 2Z" fill="#1A1D27" opacity=".22"/>
<circle cx="-54" cy="4" r="7" fill="#FB923C"/><circle cx="-18" cy="10" r="7" fill="#F0EDE8"/><circle cx="18" cy="10" r="7" fill="#FB923C"/><circle cx="54" cy="4" r="7" fill="#F0EDE8"/>
<path d="M-26 24H26L18 33H-18Z" fill="#7A7F94"/>`;

/** Un nuage dont le dessus plat est à y = 0. */
const cloud = (tint: string) => `<g fill="${tint}"><circle cx="-46" cy="-24" r="24"/><circle cx="-14" cy="-12" r="26"/><circle cx="22" cy="-13" r="25"/><circle cx="50" cy="-25" r="22"/><rect x="-70" y="-52" width="142" height="40" rx="20"/></g><rect x="-52" y="-49" width="104" height="5" rx="2.500" fill="#F0EDE8" opacity=".6"/>`;
export const lamaSprite = () => baked(LAMA, LAMA_BOX);
export const ufoSprite = () => baked(UFO, UFO_BOX);
export const cloudSprites = () => ({ plain: baked(cloud('#F0EDE8'), CLOUD_BOX), good: baked(cloud(C.mint), CLOUD_BOX) });
const CLOUD_BOX = [-76, -54, 152, 72] as const;

// ── Les formules ──────────────────────────────────────────────────────────────

/** `traps` : hauteurs trouvées avec une erreur classique, et ce qu'il faut en dire. */
export interface Jump { formula: string; x: number; goal: number; swap: string; work: string; traps: [number, string][]; tip: string }

export const JUMPS: [() => Jump, () => Jump, () => Jump] = [
  () => {
    const a = randInt(3, 6), x = randInt(3, 8), b = randInt(2, 9), swap = `${a} × ${x} + ${b}`;
    return {
      formula: `${a}x + ${b}`, x, goal: a * x + b, swap, work: `${swap} = ${a * x} + ${b} = ${a * x + b}`,
      tip: `${a}x veut dire ${a} × x.`,
      traps: [
        [Number(`${a}${x}`) + b, `Tu as collé ${a} et ${x} pour lire ${a}${x}. Mais ${a}x veut dire ${a} × x.`],
        [a + x + b, `Tu as additionné ${a} et ${x}. Mais ${a}x veut dire ${a} × x.`],
        [a * (x + b), `Tu as calculé ${x} + ${b} en premier. La multiplication est prioritaire.`],
        [a * x, `Tu as calculé ${a} × ${x}, mais tu as oublié d'ajouter ${b}.`],
      ],
    };
  },
  () => {
    const x = randInt(4, 8), b = randInt(2, 9), minus = pick([true, false]), op = minus ? '−' : '+', by = (n: number) => (minus ? n - b : n + b);
    const swap = `${x} × ${x} ${op} ${b}`;
    return {
      formula: `x² ${op} ${b}`, x, goal: by(x * x), swap, work: `${swap} = ${x * x} ${op} ${b} = ${by(x * x)}`,
      tip: 'x² veut dire x × x.',
      traps: [
        [by(2 * x), `Tu as calculé ${x} × 2. Mais x² veut dire x × x, donc ${x} × ${x}.`],
        [Number(`${x}2`) + (minus ? -b : b), `Tu as lu ${x}2 au lieu de ${x}². x² veut dire x × x.`],
        [x * x, `Tu as calculé ${x}², mais il reste ${minus ? 'à soustraire' : 'à ajouter'} ${b}.`],
      ],
    };
  },
  () => {
    const a = randInt(2, 5), x = randInt(3, 8), b = randInt(2, 6), swap = `${a} × (${x} + ${b})`;
    return {
      formula: `${a}(x + ${b})`, x, goal: a * (x + b), swap, work: `${swap} = ${a} × ${x + b} = ${a * (x + b)}`,
      tip: `Un signe × est caché devant la parenthèse, et on calcule d'abord la parenthèse.`,
      traps: [
        [a * x + b, `Tu as calculé ${a} × ${x} + ${b}. Les parenthèses sont prioritaires : on commence par ${x} + ${b}.`],
        [a + x + b, `Tu as ajouté ${a}. Mais devant une parenthèse, c'est un signe × qui est caché.`],
        [Number(`${a}${x + b}`), `Tu as collé ${a} et ${x + b}. Devant une parenthèse, c'est un signe × qui est caché.`],
        [x + b, `Tu as calculé la parenthèse, mais il reste à multiplier par ${a}.`],
      ],
    };
  },
];

const product = (): Jump => {
  const a = randInt(3, 9), x = randInt(3, 9), swap = `${a} × ${x}`;
  return {
    formula: `${a}x`, x, goal: a * x, swap, work: `${swap} = ${a * x}`, tip: `${a}x veut dire ${a} × x.`,
    traps: [[Number(`${a}${x}`), `Tu as collé ${a} et ${x}. Mais ${a}x veut dire ${a} × x.`], [a + x, `Tu as additionné ${a} et ${x}. Mais ${a}x veut dire ${a} × x.`]],
  };
};
const minus = (): Jump => {
  const a = randInt(3, 6), x = randInt(3, 8), b = randInt(2, 8), swap = `${a} × ${x} − ${b}`;
  return {
    formula: `${a}x − ${b}`, x, goal: a * x - b, swap, work: `${swap} = ${a * x} − ${b} = ${a * x - b}`, tip: `${a}x veut dire ${a} × x.`,
    traps: [
      [Number(`${a}${x}`) - b, `Tu as collé ${a} et ${x}. Mais ${a}x veut dire ${a} × x.`],
      [a * x, `Tu as calculé ${a} × ${x}, mais il reste à soustraire ${b}.`],
      [a * x + b, `Tu as ajouté ${b} au lieu de le soustraire.`],
    ],
  };
};
const reversed = (): Jump => {
  const a = randInt(3, 6), x = randInt(3, 8), b = randInt(2, 9), swap = `${b} + ${a} × ${x}`;
  return {
    formula: `${b} + ${a}x`, x, goal: b + a * x, swap, work: `${swap} = ${b} + ${a * x} = ${b + a * x}`, tip: 'La multiplication est prioritaire.',
    traps: [
      [(b + a) * x, `Tu as calculé ${b} + ${a} en premier. La multiplication est prioritaire.`],
      [b + a + x, `Tu as tout additionné. Mais ${a}x veut dire ${a} × x.`],
      [b + Number(`${a}${x}`), `Tu as collé ${a} et ${x}. Mais ${a}x veut dire ${a} × x.`],
    ],
  };
};
const group = (): Jump => {
  const a = randInt(2, 6), b = randInt(2, 4), x = b + randInt(2, 6), swap = `${a} × (${x} − ${b})`;
  return {
    formula: `${a}(x − ${b})`, x, goal: a * (x - b), swap, work: `${swap} = ${a} × ${x - b} = ${a * (x - b)}`, tip: `Un signe × est caché devant la parenthèse, et on calcule d'abord la parenthèse.`,
    traps: [
      [a * x - b, `Tu as calculé ${a} × ${x} − ${b}. Les parenthèses sont prioritaires : on commence par ${x} − ${b}.`],
      [Number(`${a}${x - b}`), `Tu as collé ${a} et ${x - b}. Devant une parenthèse, c'est un signe × qui est caché.`],
      [x - b, `Tu as calculé la parenthèse, mais il reste à multiplier par ${a}.`],
    ],
  };
};

export interface Climb extends Jump { choices: number[] }
/** Une question du final : la bonne valeur parmi deux erreurs classiques, dans un ordre au hasard. */
export function newClimb(level: number): Climb {
  const jump = pick([[product, JUMPS[0]], [JUMPS[1], minus, reversed], [JUMPS[2], group, JUMPS[1], reversed]][level]!)();
  const wrong = [...shuffle(jump.traps.map(([v]) => v)), jump.goal + 10, jump.goal + 1].filter((v, i, all) => v > 0 && v !== jump.goal && all.indexOf(v) === i);
  return { ...jump, choices: shuffle([jump.goal, ...wrong.slice(0, 2)]) };
}
