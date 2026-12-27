import { pick, randInt } from './anglesData';
import { C } from './ProportionnaliteVividKit';
import { alpha, baked, clamp } from './MiniGameKit';

/** Dessins et règles de calcul d'« Opération abysses », communs aux plongées (AbyssesStage) et au final (AbyssesFinale). */

const SUB_BOX = [-100, -78, 200, 132] as const;
const SUB = `
<path d="M-8 -40V-68H14" stroke="#7A7F94" stroke-width="7" fill="none" stroke-linejoin="round"/><rect x="10" y="-75" width="13" height="14" rx="4" fill="#38BDF8"/>
<path d="M-32 -34L-24 -56H22L30 -34Z" fill="#F0EDE8"/>
<path d="M-62 -14L-88 -34V34L-62 14Z" fill="#F472B6"/>
<rect x="-70" y="-38" width="156" height="76" rx="38" fill="#FB923C"/>
<path d="M-68 10C-62 28 -48 38 -32 38H48C66 38 80 26 85 10Z" fill="#1A1D27" opacity=".18"/>
<path d="M-40 -31H44" stroke="#F0EDE8" stroke-width="5" stroke-linecap="round" opacity=".7"/>
<circle cx="-26" cy="-2" r="14" fill="#F0EDE8"/><circle cx="-26" cy="-2" r="9.500" fill="#38BDF8"/>
<circle cx="10" cy="-2" r="14" fill="#F0EDE8"/><circle cx="10" cy="-2" r="9.500" fill="#38BDF8"/>
<path d="M52 -28C76 -26 85 -12 85 0C85 12 76 24 52 26C60 10 60 -12 52 -28Z" fill="#38BDF8"/><path d="M62 -20C74 -16 79 -8 80 -2" stroke="#F0EDE8" stroke-width="4" fill="none" stroke-linecap="round"/>
<rect x="-34" y="36" width="72" height="9" rx="4" fill="#7A7F94"/>`;

const CHEST_BOX = [-44, -66, 88, 68] as const;
const chest = (open: boolean) => `
${open ? '<path d="M-36 -36C-40 -62 40 -62 36 -36L30 -32H-30Z" fill="#A78BFA"/><path d="M-32 -30C-28 -48 -16 -40 -10 -46C-2 -54 8 -42 14 -46C24 -50 30 -40 32 -30Z" fill="#FB923C"/><path d="M-20 -36H-14M-2 -42H4M14 -37H20" stroke="#F0EDE8" stroke-width="4" stroke-linecap="round"/>'
    : '<path d="M-38 -32C-38 -54 38 -54 38 -32Z" fill="#A78BFA"/><path d="M-24 -47V-32M24 -47V-32" stroke="#FB923C" stroke-width="7"/>'}
<rect x="-38" y="-32" width="76" height="32" rx="4" fill="#A78BFA"/><path d="M-38 -14H38V-4A4 4 0 0 1 34 0H-34A4 4 0 0 1 -38 -4Z" fill="#1A1D27" opacity=".2"/>
<path d="M-24 -32V0M24 -32V0M-38 -30H38" stroke="#FB923C" stroke-width="7"/><rect x="-8" y="-34" width="16" height="17" rx="3" fill="#F0EDE8"/><circle cx="0" cy="-26" r="3" fill="#1A1D27"/>`;
export const subSprite = () => baked(SUB, SUB_BOX);
export const chestSprites = () => ({ shut: baked(chest(false), CHEST_BOX), open: baked(chest(true), CHEST_BOX) });

/** Le kraken surgit sous un sous-marin placé en (0, y) ; `up` : de 0 (caché) à 1. */
export function drawKraken(ctx: CanvasRenderingContext2D, t: number, y: number, up: number) {
  const rise = (1 - up) * 330;
  for (const [i, bx] of [-290, -190, 200, 300].entries()) {
    const side = bx < 0 ? 1 : -1, tip = { x: bx + side * (90 + Math.sin(t * 2 + i) * 22), y: y - 105 - (i % 3) * 32 + rise };
    const mid = { x: bx - side * 60, y: y + 40 + rise };
    ctx.lineCap = 'round';
    for (const [w, c] of [[40, C.violet], [15, C.pink]] as const) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.setLineDash(w === 15 ? [1, 23] : []); ctx.beginPath(); ctx.moveTo(bx, y + 420 + rise); ctx.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y); ctx.stroke(); }
    ctx.setLineDash([]);
  }
  ctx.lineCap = 'butt';
  ctx.fillStyle = C.violet; ctx.beginPath(); ctx.ellipse(0, y + 215 + rise, 175, 150, 0, 0, 7); ctx.fill();
  ctx.fillStyle = alpha('#1A1D27', 0.2); ctx.beginPath(); ctx.ellipse(0, y + 215 + rise, 175, 150, 0, 0.3, Math.PI - 0.3); ctx.fill();
  for (const x of [-58, 58]) {
    ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.ellipse(x, y + 128 + rise, 36, 36 * clamp(up * 1.2, 0.08), 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#1A1D27'; ctx.beginPath(); ctx.ellipse(x * 0.86, y + 120 + rise, 13, 20 * clamp(up * 1.2, 0.08), 0, 0, 7); ctx.fill();
  }
}

// ── Les calculs ───────────────────────────────────────────────────────────────

export type Op = '+' | '−' | '×';
/** Une ligne de calcul ; `par` = premier et dernier nombre entre parenthèses. */
export interface Line { nums: number[]; ops: Op[]; par: [number, number] | null }

/** Effectue l'opération n° j, même si ce n'est pas son tour. */
export function apply({ nums, ops, par }: Line, j: number): Line {
  const a = nums[j]!, b = nums[j + 1]!, r = ops[j] === '+' ? a + b : ops[j] === '−' ? a - b : a * b;
  let next = par;
  if (par) {
    const [p, q] = par;
    if (j >= p && j < q) next = q - p > 1 ? [p, q - 1] : null;
    else if (j + 1 < p) next = [p - 1, q - 1];
    else if (j < q) next = null; // l'opération coupe la parenthèse en deux
  }
  return { nums: [...nums.slice(0, j), r, ...nums.slice(j + 2)], ops: ops.filter((_, i) => i !== j), par: next };
}

/** L'opération à effectuer d'abord, et la règle qui le dit. */
export function rightOp({ ops, par }: Line): { j: number; rule: 'par' | 'mul' | 'left' } {
  const scope = ops.map((_, i) => i).filter((i) => !par || (i >= par[0] && i < par[1]));
  const mul = scope.find((i) => ops[i] === '×');
  return { j: mul ?? scope[0]!, rule: par ? 'par' : mul !== undefined ? 'mul' : 'left' };
}
export const RULE = {
  par: 'On commence par les calculs entre parenthèses.',
  mul: "La multiplication est effectuée avant l'addition et la soustraction.",
  left: "Quand il n'y a que des additions et des soustractions, on calcule de la gauche vers la droite.",
};
export const solve = (l: Line): number => (l.ops.length ? solve(apply(l, rightOp(l).j)) : l.nums[0]!);

export const line = (nums: number[], ops: Op[], par: Line['par'] = null): Line => ({ nums, ops, par });

const steps = (l: Line): Line[] => (l.ops.length ? [l, ...steps(apply(l, rightOp(l).j))] : [l]);
/** Une seule bonne réponse : commencer ailleurs change le résultat, et aucune étape ne donne un nombre négatif. */
const clear = (l: Line) => {
  const { j } = rightOp(l), all = l.ops.map((_, i) => i);
  return steps(l).every((s) => s.nums.every((v) => v >= 0)) && all.every((i) => i === j || solve(apply(l, i)) !== solve(l)) && new Set(all.map((i) => opText(l, i))).size === all.length;
};
/** Un calcul du final : on demande seulement quelle opération effectuer en premier. */
export function newNet(level: number): Line {
  const n = (a = 2, b = 9) => randInt(a, b), sign = (): Op => pick(['+', '−'] as const);
  const models = [
    [() => line([n(12, 30), n(), n()], ['+', '×']), () => line([n(50, 90), n(), n(2, 5)], ['−', '×']), () => line([n(), n(), n()], ['×', sign()]), () => line([n(20, 40), n(), n()], ['−', sign()])],
    [() => line([n(20, 40), n(), n()], ['−', sign()], [1, 2]), () => line([n(), n(5, 9), n(2, 4)], ['×', sign()], [1, 2]), () => line([n(5, 9), n(2, 4), n()], [sign(), '×'], [0, 1]), () => line([n(20, 40), n(), n()], ['−', '+']), () => line([n(12, 30), n(), n()], ['+', '×'])],
    [() => line([n(40, 60), n(2, 5), n(5, 9), n(2, 4)], [sign(), '×', sign()], [2, 3]), () => line([n(40, 60), n(2, 5), n(2, 5), n()], [sign(), '×', sign()]), () => line([n(40, 60), n(), n(), n()], ['−', sign(), '−']), () => line([n(), n(5, 9), n(2, 4), n()], ['×', sign(), sign()], [1, 2])],
  ][level]!;
  let l: Line;
  do l = pick(models)(); while (!clear(l));
  return l;
}
export const lineText = ({ nums, ops, par }: Line) => nums.map((v, i) => `${par?.[0] === i ? '(' : ''}${v}${par?.[1] === i ? ')' : ''}${i < ops.length ? ` ${ops[i]} ` : ''}`).join('');
export const opText = ({ nums, ops }: Line, j: number) => `${nums[j]} ${ops[j]} ${nums[j + 1]}`;
