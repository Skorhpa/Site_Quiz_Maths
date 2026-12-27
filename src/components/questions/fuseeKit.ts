import { pick, randInt, shuffle } from './anglesData';
import { fr } from './calculs6emeData';
import { baked } from './MiniGameKit';

/** Dessins de « Virgule spatiale », communs aux trajets (FuseeStage) et au final (FuseeFinale). */

const ROCKET_BOX = [-190, -70, 210, 140] as const;
const ROCKET = `
<path d="M-140 -24L-178 -60H-146L-98 -24ZM-140 24L-178 60H-146L-98 24Z" fill="#FB923C"/>
<path d="M-150 -13L-166 -20V20L-150 13Z" fill="#1F2330"/>
<path d="M-152 -27H-62C-30 -27 -8 -11 0 0C-8 11 -30 27 -62 27H-152Z" fill="#F0EDE8"/>
<path d="M-152 14H-50C-28 14 -10 7 -2 2C-12 13 -32 27 -62 27H-152Z" fill="#1A1D27" opacity=".14"/>
<path d="M-46 -26C-24 -21 -7 -9 0 0C-7 9 -24 21 -46 26C-38 10 -38 -10 -46 -26Z" fill="#F472B6"/>
<rect x="-138" y="-27" width="13" height="54" fill="#FB923C"/>
<rect x="-164" y="-4" width="52" height="8" rx="4" fill="#FB923C"/>
<circle cx="-78" cy="0" r="14" fill="#1A1D27"/><circle cx="-78" cy="0" r="9.5" fill="#38BDF8"/>
<path d="M-84 -4A8 8 0 0 1 -76 -7.500" stroke="#F0EDE8" stroke-width="3" stroke-linecap="round" fill="none"/>`;

const panel = (y: number) => `
<rect x="52" y="${y}" width="96" height="58" rx="5" fill="#60A5FA"/>
<path d="M76 ${y}V${y + 58}M100 ${y}V${y + 58}M124 ${y}V${y + 58}M52 ${y + 29}H148" stroke="#1F2330" stroke-width="2.500" opacity=".55"/>`;
/** Station vue de côté : la porte d'amarrage est en (0, 0). */
const SPACE_STATION_BOX = [-6, -120, 260, 240] as const;
const SPACE_STATION = `
<rect x="95" y="-110" width="10" height="220" fill="#7A7F94"/>${panel(-108)}${panel(50)}
<rect x="0" y="-18" width="13" height="36" rx="3" fill="#FB923C"/>
<rect x="11" y="-13" width="18" height="26" fill="#1F2330"/>
<rect x="28" y="-29" width="136" height="58" rx="15" fill="#F0EDE8"/>
<path d="M28 10H164V14A15 15 0 0 1 149 29H43A15 15 0 0 1 28 14Z" fill="#1A1D27" opacity=".14"/>
<path d="M52 -6H140" stroke="#38BDF8" stroke-width="11" stroke-dasharray="13 9"/>
<rect x="164" y="-19" width="58" height="38" rx="9" fill="#A78BFA"/>
<path d="M222 0H238M238 -20C228 -10 228 10 238 20" stroke="#F0EDE8" stroke-width="5" fill="none" stroke-linecap="round"/>`;
const METEOR_BOX = [-66, -62, 132, 124] as const;
const meteor = (color: string, turn: number) => `<g transform="rotate(${turn})">
<path d="M-54 -18L-30 -52L10 -56L46 -36L60 2L44 40L8 56L-32 48L-58 18Z" fill="${color}"/><path d="M60 2L44 40L8 56L-32 48L-58 18C-20 34 30 26 60 2Z" fill="#1A1D27" opacity=".2"/>
<circle cx="-30" cy="-26" r="10" fill="#1A1D27" opacity=".22"/><circle cx="30" cy="-34" r="7" fill="#1A1D27" opacity=".22"/><circle cx="36" cy="28" r="9" fill="#1A1D27" opacity=".22"/><circle cx="-26" cy="32" r="7" fill="#1A1D27" opacity=".22"/></g>`;
export const meteorSprites = () => [baked(meteor('#FB923C', 0), METEOR_BOX), baked(meteor('#F472B6', 70), METEOR_BOX), baked(meteor('#38BDF8', 150), METEOR_BOX)];
export const rocketSprite = () => baked(ROCKET, ROCKET_BOX);
export const stationSprite = () => baked(SPACE_STATION, SPACE_STATION_BOX);

// ── Questions du final ────────────────────────────────────────────────────────

/** Calcul de tête et trois résultats ; tout est en centièmes, donc avec des entiers. `traps` : erreurs classiques. */
export interface Sum { ask: string; goal: number; traps: [number, string][]; choices: number[] }
export const show = (n: number) => fr(n / 100);
const many = (n: number, unit: string) => `${n} ${unit}${n > 1 ? 's' : ''}`;
export function newSum(level: number): Sum {
  const plus = level === 0 || (level === 2 && Math.random() < 0.5), op = plus ? '+' : '−', by = (a: number, b: number) => (plus ? a + b : a - b);
  const u = randInt(5, 9), v = randInt(1, 4), kind = pick([['int', 'mixed'], ['int', 'mixed'], ['carry']][level]!);
  let a: number, b: number, traps: [number, string][];
  if (kind === 'int') { // 7,5 + 2 : le 2 compte des unités
    a = u * 100 + randInt(4, 9) * 10; b = v * 100;
    traps = [[by(a, v * 10), `Tu as compté ${many(v, 'dixième')}. Mais ${v} est un nombre entier : ${v > 1 ? 'ce sont' : 'c’est'} ${many(v, 'unité')}.`], [by(a, v), `Tu as compté ${many(v, 'centième')}. Mais ${v} est un nombre entier : ${v > 1 ? 'ce sont' : 'c’est'} ${many(v, 'unité')}.`]];
  } else if (kind === 'mixed') { // 2,45 + 1,3 : pas autant de décimales
    const e = randInt(1, 4), dc = randInt(5, plus ? 5 : 9) * 10 + randInt(4, 6);
    a = u * 100 + dc; b = v * 100 + e * 10;
    traps = [[by(a, v * 10 + e), `Tu as calé les nombres à droite. Il faut mettre la virgule sous la virgule.`], [by(a, v * 100 + e), `Tu as compté ${many(e, 'centième')}. Dans ${show(b)}, le ${e} est le chiffre des dixièmes.`]];
  } else if (plus) { // 3,7 + 1,45 : avec une retenue
    const d = randInt(6, 9), e = randInt(5, 9), c = randInt(1, 9);
    a = u * 100 + d * 10; b = v * 100 + e * 10 + c;
    traps = [[a + b - 100, 'Tu as oublié la retenue : 10 dixièmes font 1 unité.'], [(u + v) * 100 + d + e * 10 + c, `Tu as compté ${d} centièmes. Dans ${show(a)}, le ${d} est le chiffre des dixièmes.`]];
  } else { // 10 − 3,6
    const d = randInt(1, 9); a = pick([10, 12, 15, 20]) * 100; b = v * 100 + d * 10;
    traps = [[a - b + 100, 'Tu as oublié la retenue : il a fallu prendre 1 unité pour avoir 10 dixièmes.'], [a - v * 100 + d * 10, `Tu as bien enlevé ${many(v, 'unité')}, mais pas ${d > 1 ? `les ${d} dixièmes` : 'le dixième'}.`]];
  }
  const goal = by(a, b), wrong = [...traps.map(([n]) => n), goal + 100, goal + 10].filter((n, i, all) => n !== goal && n > 0 && all.indexOf(n) === i);
  return { ask: `${show(a)} ${op} ${show(b)}`, goal, traps, choices: shuffle([goal, ...wrong.slice(0, 2)]) };
}
