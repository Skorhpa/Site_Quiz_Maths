import { C } from './ProportionnaliteVividKit';
import { pick, randInt, shuffle } from './anglesData';
import { fr } from './calculs6emeData';
import { alpha, baked } from './MiniGameKit';

/** Dessins de « Méga chenille », communs aux ponts à réparer (ChenilleStage) et au final (ChenilleFinale). */

export const FAT = 54;       // épaisseur de la chenille à l'échelle 1

const wheel = (x: number) => `<circle cx="${x}" cy="-14" r="15" fill="#1A1D27"/><circle cx="${x}" cy="-14" r="7" fill="#F0EDE8"/>`;
const CAR_BOX = [-88, -100, 176, 104] as const;
const TRUCK = `
<rect x="-82" y="-90" width="104" height="72" rx="8" fill="#F0EDE8"/>
<path d="M-82 -34H22V-26A8 8 0 0 1 14 -18H-74A8 8 0 0 1 -82 -26Z" fill="#1A1D27" opacity=".14"/>
<path d="M-62 -66H2A32 32 0 0 1 -62 -66Z" fill="#34D399"/><path d="M-55 -66H-5A25 25 0 0 1 -55 -66Z" fill="#FB7185"/>
<path d="M-42 -59V-54M-30 -57V-50M-18 -59V-54" stroke="#1A1D27" stroke-width="4" stroke-linecap="round"/>
<path d="M26 -18V-70H48C62 -70 72 -54 78 -40V-24A6 6 0 0 1 72 -18Z" fill="#F472B6"/>
<path d="M38 -60H48C56 -60 63 -50 67 -41H38Z" fill="#38BDF8"/><circle cx="75" cy="-30" r="5" fill="#F0EDE8"/>
<rect x="-86" y="-22" width="168" height="7" rx="3" fill="#7A7F94"/>${wheel(-52)}${wheel(50)}`;
const ANT = `
<path d="M-46 -24L-62 0M-30 -24L-28 0M-14 -26L2 0M4 -28L24 0" stroke="#FB923C" stroke-width="5" stroke-linecap="round"/>
<ellipse cx="-46" cy="-32" rx="27" ry="17" fill="#FB923C"/><ellipse cx="-8" cy="-30" rx="17" ry="12" fill="#FB923C"/>
<path d="M-72 -28A27 17 0 0 0 -20 -28Z" fill="#1A1D27" opacity=".16"/>
<circle cx="24" cy="-38" r="18" fill="#FB923C"/><path d="M30 -54C36 -72 48 -74 54 -70M22 -55C22 -74 34 -84 42 -82" stroke="#FB923C" stroke-width="4" fill="none" stroke-linecap="round"/>
<circle cx="31" cy="-41" r="6.500" fill="#F0EDE8"/><circle cx="33" cy="-41" r="3" fill="#1A1D27"/><path d="M26 -29Q32 -25 37 -30" stroke="#1A1D27" stroke-width="2.500" fill="none" stroke-linecap="round"/>
<path d="M-60 -78C-54 -92 -14 -92 -8 -78C-2 -62 -22 -42 -34 -40C-46 -42 -66 -62 -60 -78Z" fill="#FB7185"/>
<path d="M-52 -88L-34 -82L-16 -88L-26 -97H-42Z" fill="#34D399"/>
<path d="M-46 -72V-68M-34 -70V-66M-22 -72V-68M-40 -58V-54M-28 -58V-54" stroke="#F0EDE8" stroke-width="3.500" stroke-linecap="round"/>`;

const DRONE_BOX = [-70, -34, 140, 72] as const;
const DRONE = `
<path d="M-52 -20H52" stroke="#7A7F94" stroke-width="6" stroke-linecap="round"/>
<path d="M-68 -29H-36M36 -29H68" stroke="#F0EDE8" stroke-width="5" stroke-linecap="round"/>
<rect x="-34" y="-28" width="68" height="36" rx="17" fill="#A78BFA"/><path d="M-32 -4H32A17 17 0 0 1 17 8H-17A17 17 0 0 1 -32 -4Z" fill="#1A1D27" opacity=".18"/>
<circle cx="-13" cy="-12" r="5" fill="#F0EDE8"/><circle cx="13" cy="-12" r="5" fill="#F0EDE8"/>
<path d="M-15 8H15L24 28H-24Z" fill="#7A7F94"/><rect x="-26" y="26" width="52" height="9" rx="4" fill="#E879F9"/>`;
export const truckSprite = () => baked(TRUCK, CAR_BOX);
export const antSprite = () => baked(ANT, CAR_BOX);
export const droneSprite = () => baked(DRONE, DRONE_BOX);

/** Chenille de 300 px de long : dos à y = 0, de x = 0 à x = 300. */
export function drawCaterpillar(ctx: CanvasRenderingContext2D, t: number, wave: number, mood: 'ok' | 'oh') {
  const r = FAT / 2;
  const at = (i: number) => Math.sin(t * 7 - i * 0.9) * wave;
  for (let i = 0; i < 7; i++) {
    const x = r + i * 35, y = r + at(i);
    ctx.fillStyle = C.orange;
    ctx.beginPath(); ctx.ellipse(x - 8, y + r - 1, 8, 5, 0, 0, 7); ctx.ellipse(x + 9, y + r - 1, 8, 5, 0, 0, 7); ctx.fill();
  }
  for (let i = 0; i < 7; i++) {
    const x = r + i * 35, y = r + at(i);
    ctx.fillStyle = i % 2 ? C.mint : C.green; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = alpha('#1A1D27', 0.14); ctx.beginPath(); ctx.arc(x, y, r, 0.35, Math.PI - 0.35); ctx.fill();
    ctx.fillStyle = C.violet; ctx.beginPath(); ctx.arc(x, y - 4, 7, 0, 7); ctx.fill();
  }
  const hx = 268, hy = 23 + at(7);
  ctx.strokeStyle = C.green; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx - 8, hy - 26); ctx.quadraticCurveTo(hx - 14, hy - 48, hx - 24, hy - 50); ctx.moveTo(hx + 8, hy - 26); ctx.quadraticCurveTo(hx + 12, hy - 48, hx + 22, hy - 50); ctx.stroke();
  ctx.fillStyle = C.pink; ctx.beginPath(); ctx.arc(hx - 25, hy - 50, 6, 0, 7); ctx.arc(hx + 23, hy - 50, 6, 0, 7); ctx.fill();
  ctx.fillStyle = C.mint; ctx.beginPath(); ctx.arc(hx, hy, 32, 0, 7); ctx.fill();
  ctx.fillStyle = alpha('#1A1D27', 0.12); ctx.beginPath(); ctx.arc(hx, hy, 32, 0.45, Math.PI - 0.45); ctx.fill();
  ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.arc(hx - 9, hy - 7, 10, 0, 7); ctx.arc(hx + 14, hy - 7, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#1A1D27'; ctx.beginPath(); ctx.arc(hx - 6, hy - 6, 5, 0, 7); ctx.arc(hx + 17, hy - 6, 5, 0, 7); ctx.fill();
  ctx.fillStyle = alpha(C.pink, 0.8); ctx.beginPath(); ctx.arc(hx - 18, hy + 9, 5, 0, 7); ctx.arc(hx + 24, hy + 9, 5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#1A1D27'; ctx.lineWidth = 3; ctx.beginPath();
  if (mood === 'ok') ctx.arc(hx + 3, hy + 8, 9, 0.3, Math.PI - 0.3); else ctx.arc(hx + 3, hy + 14, 5, 0, 7);
  ctx.stroke();
}

// ── Questions du final ────────────────────────────────────────────────────────

/**
 * La chenille mesure `from` cm. `factor` : on cherche par quoi multiplier pour boucher le trou de `goal` cm ; sinon, le
 * facteur est donné et on cherche la longueur obtenue. Une réponse est toujours une puissance de 10.
 */
export interface Hole { factor: boolean; digits: number; low: number; power: number; choices: number[] }
/** digits × 10^e, sans erreur d'arrondi. */
export const size = (h: Hole, power: number) => fr(Number(`${h.digits}e${h.low + power}`));
export const times = (power: number) => `× ${fr(Number(`1e${power}`))}`;
export function newHole(level: number): Hole {
  const power = pick([[1, 2, 3], [-1, -2, 1, 2], [-1, -2, -3, 2, 3]][level]!);
  const digits = randInt(1, 9) * 10 + randInt(1, 9), low = power > 0 ? pick([-1, -2]) : pick([0, 1]);
  const near = shuffle([power - 1, power + 1, power === 1 || power === -1 ? -power : power > 0 ? power - 2 : power + 2].filter((p) => p !== 0 && p >= -3 && p <= 3 && p !== power));
  return { factor: Math.random() < 0.5, digits, low, power, choices: [power, ...near.slice(0, 2)].sort((a, b) => a - b) };
}
