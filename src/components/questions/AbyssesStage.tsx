import { useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import { pick, randInt } from './anglesData';
import {
  Flaps, GameResult, GameStage, alpha, boom, clamp, confetti, drawParticles, ease, hash, reducedMotion, sprite, stepParticles, useScene, useStage,
  type Particle,
} from './MiniGameKit';

/**
 * « Opération abysses » (Vocabulaire et règles 6ᵉ, règles de calcul) : un trésor est caché à la profondeur donnée par un
 * calcul. L'élève clique les signes dans l'ordre où il calcule, la machine suit cet ordre, et le sous-marin plonge au
 * résultat : au trésor si les priorités sont respectées, trop haut ou chez le kraken sinon. Trois plongées, une par règle.
 *
 * Repère du monde : 1 m = M px vers le bas, la surface est à y = 0 et le sous-marin à x = 0.
 */

const M = 30;
const FLOOR = 100;           // profondeur du fond, en mètres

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

// ── Les calculs ───────────────────────────────────────────────────────────────

type Op = '+' | '−' | '×';
/** Une ligne de calcul ; `par` = premier et dernier nombre entre parenthèses. */
interface Line { nums: number[]; ops: Op[]; par: [number, number] | null }

/** Effectue l'opération n° j, même si ce n'est pas son tour. */
function apply({ nums, ops, par }: Line, j: number): Line {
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
function rightOp({ ops, par }: Line): { j: number; rule: 'par' | 'mul' | 'left' } {
  const scope = ops.map((_, i) => i).filter((i) => !par || (i >= par[0] && i < par[1]));
  const mul = scope.find((i) => ops[i] === '×');
  return { j: mul ?? scope[0]!, rule: par ? 'par' : mul !== undefined ? 'mul' : 'left' };
}
const RULE = {
  par: 'On commence par les calculs entre parenthèses.',
  mul: "La multiplication est effectuée avant l'addition et la soustraction.",
  left: "Quand il n'y a que des additions et des soustractions, on calcule de la gauche vers la droite.",
};
const solve = (l: Line): number => (l.ops.length ? solve(apply(l, rightOp(l).j)) : l.nums[0]!);
/** Les résultats de tous les ordres possibles (−1 si l'un d'eux passe par un nombre négatif). */
const outcomes = (l: Line): number[] => (l.nums.some((n) => n < 0) ? [-1] : l.ops.length ? l.ops.flatMap((_, j) => outcomes(apply(l, j))) : [l.nums[0]!]);

const line = (nums: number[], ops: Op[], par: Line['par'] = null): Line => ({ nums, ops, par });
const DIVES: (() => Line)[] = [
  () => line([randInt(38, 75), randInt(12, 20), randInt(4, 11)], ['−', pick(['+', '−'] as const)]),
  () => (pick([true, false]) ? line([randInt(4, 15), randInt(3, 8), randInt(3, 8)], ['+', '×']) : line([randInt(40, 70), randInt(2, 6), randInt(3, 8)], ['−', '×'])),
  () => pick([
    line([randInt(50, 80), randInt(2, 5), randInt(2, 6), randInt(2, 6)], ['−', '×', '+'], [2, 3]),
    line([randInt(6, 20), randInt(3, 6), randInt(8, 14), randInt(2, 6)], ['+', '×', '−'], [2, 3]),
  ]),
];
/** Trois calculs où se tromper d'ordre change vraiment la profondeur. */
const newDives = (): Line[] => DIVES.map((make) => {
  for (;;) {
    const l = make(), goal = solve(l), all = outcomes(l);
    if (goal >= 18 && goal <= 70 && all.every((v) => v === goal || (v >= 5 && Math.abs(v - goal) >= 6)) && all.some((v) => v !== goal)) return l;
  }
});

type Phase = 'idle' | 'running' | 'lost' | 'won';
interface Sim { t: number; y: number; v: number; parts: Particle[]; shake: number; end: number; cx: number; lane: number; wait: number }
const freshSim = (): Sim => ({ t: 0, y: 0, v: 0, parts: [], shake: 0, end: 0, cx: NaN, lane: NaN, wait: 0 });

export function AbyssesStage({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const [dives, setDives] = useState(newDives);
  const [turn, setTurn] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const stage = useStage();
  const { view } = stage;
  const depthRef = useRef<HTMLElement>(null);
  const sim = useRef<Sim>(freshSim());

  const name = 'ABC'[turn]!;
  const lines = picks.reduce((ls, j) => [...ls, apply(ls.at(-1)!, j)], [dives[turn]!]);
  const now = lines.at(-1)!, done = now.ops.length === 0, value = now.nums[0]!, goal = solve(dives[turn]!);
  const k = clamp(view.w / 1080, 0.6, 1.05), small = view.w < 720;
  const still = reducedMotion();
  const live = useRef({ phase, value, goal });
  live.current = { phase, value, goal };

  useScene(stage, (ctx, dpr, col) => {
    const sub = sprite(SUB, SUB_BOX), shut = sprite(chest(false), CHEST_BOX), open = sprite(chest(true), CHEST_BOX);
    const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

    const step = (dt: number) => {
      const s = sim.current, { phase: ph, value: to, goal: g } = live.current;
      const stop = Math.min(to, FLOOR) * M;
      s.t += dt;
      s.shake = Math.max(0, s.shake - dt * 14);
      s.parts = stepParticles(s.parts, dt);
      for (const p of s.parts) if (p.smoke) p.vy -= 260 * dt; // les bulles remontent
      if (still && ph !== 'idle') s.y = stop;
      if (ph === 'running' && s.y < stop) {
        const left = stop - s.y;
        s.v = left < 420 ? Math.max(50, Math.min(s.v, 50 + left * 1.9)) : Math.min(850, s.v + 480 * dt);
        s.y = Math.min(stop, s.y + s.v * dt);
        if (Math.random() < 0.7) boom(s.parts, -70 + Math.random() * 130, s.y - 30, 1, 60, [C.sky], true);
      } else if (ph === 'running') {
        if (!s.end) {
          s.v = 0;
          if (to === g) boom(s.parts, 158, g * M + 18, 90, 360, [C.orange, C.orange, '#F0EDE8', C.pink], false);
          else if (to > g) { s.shake = 20; boom(s.parts, 0, s.y, 30, 260, [C.sky], true); }
        }
        s.end += dt;
        if (to > g && s.end < 1.2) s.shake = Math.max(s.shake, 7);
        if (s.end > (to === g ? 0.9 : 1.6)) setPhase(to === g ? 'won' : 'lost');
      } else if (ph !== 'idle') s.end += dt;
      if (ph === 'won' && !still) s.wait = confetti(s.parts, s.wait - dt, (Math.random() - 0.4) * 460, s.y - 40 - Math.random() * 130);

      const cx = view.w * (small ? 0.36 : ph === 'idle' ? 0.27 : 0.6), lane = view.top + view.field * (small ? (ph === 'idle' ? 0.82 : 0.5) : ph === 'idle' ? 0.56 : 0.5);
      const glide = (from: number, aim: number) => (Number.isNaN(from) || still ? aim : from + (aim - from) * Math.min(1, dt * 3));
      s.cx = glide(s.cx, cx); s.lane = glide(s.lane, lane);
      if (depthRef.current) depthRef.current.textContent = `${Math.round(s.y / M)} m`;
    };

    const fish = (x: number, y: number, way: number, size: number, color: string, deep: boolean) => {
      ctx.save(); ctx.translate(x, y); ctx.scale(way * size, size);
      ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0, 24, 14, 0, 0, 7); ctx.moveTo(-19, 0); ctx.lineTo(-39, -13); ctx.lineTo(-33, 0); ctx.lineTo(-39, 13); ctx.fill();
      ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.arc(11, -4, 5.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#1A1D27'; ctx.beginPath(); ctx.arc(12.5, -4, 2.6, 0, 7); ctx.fill();
      if (deep) { // poisson-lanterne
        ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(6, -13); ctx.quadraticCurveTo(18, -34, 34, -20); ctx.stroke();
        const g = ctx.createRadialGradient(35, -17, 1, 35, -17, 30); g.addColorStop(0, '#F0EDE8'); g.addColorStop(0.25, alpha(C.orange, 0.7)); g.addColorStop(1, alpha(C.orange, 0));
        ctx.fillStyle = g; ctx.fillRect(2, -50, 66, 66);
        ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); for (let i = 0; i < 4; i++) { ctx.moveTo(10 + i * 4, 4); ctx.lineTo(12 + i * 4, 9); ctx.lineTo(14 + i * 4, 4); } ctx.fill();
      }
      ctx.restore();
    };
    const jelly = (x: number, y: number, t: number, color: string) => {
      const b = 1 + Math.sin(t * 2.4) * 0.12;
      ctx.strokeStyle = alpha(color, 0.6); ctx.lineWidth = 3; ctx.beginPath();
      for (let i = -2; i <= 2; i++) { ctx.moveTo(x + i * 8, y); ctx.quadraticCurveTo(x + i * 8 + Math.sin(t * 2 + i) * 9, y + 22, x + i * 7, y + 44); }
      ctx.stroke();
      ctx.fillStyle = alpha(color, 0.85); ctx.beginPath(); ctx.ellipse(x, y, 24 * b, 24 / b, 0, Math.PI, 0); ctx.quadraticCurveTo(x, y + 9, x - 24 * b, y); ctx.fill();
    };

    const kraken = (y: number, up: number) => {
      const t = sim.current.t, rise = (1 - up) * 330;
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
    };

    const draw = () => {
      const s = sim.current, { phase: ph, value: to, goal: g } = live.current;
      const top = s.y - s.lane / k, bottom = s.y + (view.h - s.lane) / k, x0 = -s.cx / k - 30, x1 = (view.w - s.cx) / k + 30;
      const deep = clamp(s.y / M / 62), found = ph !== 'idle' && to === g && s.end > 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.translate(s.cx + (Math.random() - 0.5) * s.shake, s.lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k); ctx.translate(0, -s.y);

      // ciel, puis eau de plus en plus sombre
      if (top < 20) {
        ctx.fillStyle = alpha(C.violet, col.night ? 0.12 : 0.1); ctx.fillRect(x0, top - 20, x1 - x0, 40 - top);
        if (col.night) for (let i = 0; i < 60; i++) { ctx.fillStyle = alpha('#F0EDE8', 0.3 + hash(i) * 0.5); ctx.fillRect(x0 + hash(i + 1) * (x1 - x0), -60 - hash(i + 2) * 330, 2, 2); }
        ctx.fillStyle = alpha(col.night ? '#F0EDE8' : C.orange, 0.85); ctx.beginPath(); ctx.arc(-150, -150, 28, 0, 7); ctx.fill();
      }
      const surface = Math.max(top - 20, 0);
      const wave = (y: number, amp: number) => { ctx.beginPath(); ctx.moveTo(x0, bottom + 20); for (let x = x0; x <= x1 + 16; x += 16) ctx.lineTo(x, y + (y < 1 ? Math.sin(x / 36 + s.t * 1.6) * amp : 0)); ctx.lineTo(x1 + 16, bottom + 20); };
      const sea = ctx.createLinearGradient(0, top, 0, bottom);
      const shade = (y: number) => clamp(y / M / 62);
      ctx.fillStyle = C.blue; ctx.globalAlpha = col.night ? 0.55 : 0.85; wave(surface, 5); ctx.fill(); ctx.globalAlpha = 1;
      sea.addColorStop(0, alpha('#0F1117', shade(top) * 0.86)); sea.addColorStop(1, alpha('#0F1117', shade(bottom) * 0.86));
      ctx.fillStyle = sea; wave(surface, 5); ctx.fill();
      // rayons de lumière près de la surface
      if (top < 700) for (let i = 0; i < 5; i++) {
        const x = x0 + ((i + 0.3) / 5) * (x1 - x0), w = 26 + hash(i) * 34, gr = ctx.createLinearGradient(0, 0, 0, 620);
        gr.addColorStop(0, alpha('#F0EDE8', 0.13 + Math.sin(s.t + i) * 0.03)); gr.addColorStop(1, alpha('#F0EDE8', 0));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x, 6); ctx.lineTo(x + w, 6); ctx.lineTo(x + w * 2.3 - 120, 620); ctx.lineTo(x - 120 - w, 620); ctx.fill();
      }

      // habitants : poissons, puis méduses, puis poissons-lanternes
      for (let i = Math.max(1, Math.floor(top / 105) - 1); i <= Math.min((FLOOR * M) / 105, bottom / 105 + 1); i++) {
        const y = i * 105 + hash(i) * 50, m = y / M, way = hash(i + 1) < 0.5 ? 1 : -1, wide = x1 - x0 + 120;
        const x = x0 - 60 + ((((hash(i + 2) * wide + way * s.t * (18 + hash(i + 3) * 34)) % wide) + wide) % wide);
        const tint = [C.pink, C.mint, C.orange, C.sky, C.rose][Math.floor(hash(i + 4) * 5)]!;
        if (m > 30 && hash(i + 5) < 0.42) jelly(x, y + Math.sin(s.t + i) * 10, s.t + i, m > 55 ? C.magenta : C.pink);
        else fish(x, y + Math.sin(s.t * 1.4 + i) * 5, way, 0.7 + hash(i + 6) * 0.5, alpha(tint, 0.92), m > 52);
      }

      // paroi rocheuse à droite, avec le rebord du trésor
      const wall = (y: number) => 330 + Math.sin(y / 90) * 26 + hash(Math.round(y / 60)) * 34;
      const from = Math.max(60, Math.floor(top / 60) * 60 - 60), shelf = g * M + 46;
      if (bottom > from) {
        for (const tint of col.night ? ['#1F2330', alpha(C.violet, 0.26)] : ['#7A7F94']) {
          ctx.fillStyle = tint; ctx.beginPath();
          ctx.moveTo(Math.max(x1, 420), from); for (let y = from; y <= bottom + 60; y += 60) ctx.lineTo(wall(y), y); ctx.lineTo(Math.max(x1, 420), bottom + 60);
          ctx.moveTo(108, shelf); ctx.lineTo(Math.max(x1, 420), shelf - 6); ctx.lineTo(Math.max(x1, 420), shelf + 130); ctx.lineTo(300, shelf + 74); ctx.lineTo(180, shelf + 34); ctx.fill();
        }
        ctx.fillStyle = alpha(C.mint, 0.55); ctx.fillRect(108, shelf - 3, wall(shelf) - 108, 6);
      }
      const box = found ? open : shut;
      if (found) { const gl = ctx.createRadialGradient(158, shelf - 30, 6, 158, shelf - 30, 150); gl.addColorStop(0, alpha(C.orange, 0.6)); gl.addColorStop(1, alpha(C.orange, 0)); ctx.fillStyle = gl; ctx.fillRect(0, shelf - 180, 320, 300); }
      if (ready(box) && shelf < bottom + 80) ctx.drawImage(box, 158 + CHEST_BOX[0], shelf + CHEST_BOX[1], CHEST_BOX[2], CHEST_BOX[3]);
      if (bottom > FLOOR * M) { ctx.fillStyle = C.orange; ctx.globalAlpha = 0.5; ctx.fillRect(x0, FLOOR * M + 62, x1 - x0, bottom); ctx.globalAlpha = 1; }

      // trop profond : le kraken se réveille
      if (ph !== 'idle' && to > g && (s.end > 0 || still)) kraken(s.y, still ? 1 : ease(s.end / 0.8));

      // phare et sous-marin
      if (s.y > 90) {
        const swing = ph !== 'idle' && to < g && s.end ? Math.sin(s.end * 2.6) * 0.5 : 0;
        ctx.save(); ctx.translate(82, s.y); ctx.rotate(swing);
        const beam = ctx.createLinearGradient(0, 0, 330, 0); beam.addColorStop(0, alpha('#F0EDE8', 0.2 + deep * 0.3)); beam.addColorStop(1, alpha('#F0EDE8', 0));
        ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(330, -96); ctx.lineTo(330, 110); ctx.lineTo(0, 12); ctx.fill(); ctx.restore();
      }
      ctx.save();
      ctx.translate(0, s.y + (still ? 0 : Math.sin(s.t * 2) * 4) + (ph === 'idle' ? 8 : 0)); ctx.rotate(ph === 'running' && s.v > 0 ? 0.08 * Math.min(1, s.v / 300) : 0);
      if (ready(sub)) ctx.drawImage(sub, ...SUB_BOX);
      const spin = still ? 1 : Math.abs(Math.sin(s.t * (s.v > 0 ? 24 : 5)));
      ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.ellipse(-93, 0, 5, 4 + 24 * spin, 0, 0, 7); ctx.fill();
      ctx.restore();
      if (ph !== 'idle' && to < g && s.end > 0.3) { ctx.fillStyle = '#F0EDE8'; ctx.font = "500 46px 'DM Mono', monospace"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 158, s.y + 6); }
      if (top < 30) { const g = ctx.createLinearGradient(0, 12, 0, 110); g.addColorStop(0, alpha(C.blue, 0.55)); g.addColorStop(1, alpha(C.blue, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, 110); for (let x = x0; x <= x1 + 16; x += 16) ctx.lineTo(x, 16 + Math.sin(x / 28 - s.t * 2) * 4); ctx.lineTo(x1, 110); ctx.fill(); }

      // profondeur, graduée le long du bord gauche
      if (ph !== 'idle') {
        const x = x0 + 32; ctx.strokeStyle = '#F0EDE8'; ctx.fillStyle = '#F0EDE8'; ctx.lineWidth = 2; ctx.font = "500 16px 'DM Mono', monospace"; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.beginPath();
        for (let m = Math.max(0, Math.floor(top / M)); m <= FLOOR && m * M < bottom; m++) { ctx.moveTo(x, m * M); ctx.lineTo(x + (m % 5 ? 8 : 18), m * M); if (m % 10 === 0) ctx.fillText(`${m} m`, x + 25, m * M); }
        ctx.stroke();
      }
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [sub, shut, open] };
  }, [phase, turn, dives, picks]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const idle = phase === 'idle', over = phase === 'lost' || phase === 'won', last = turn === dives.length - 1;
  const dive = () => {
    sim.current = { ...freshSim(), cx: sim.current.cx, lane: sim.current.lane };
    setPhase(still ? (value === goal ? 'won' : 'lost') : 'running');
    if (small) stage.fieldRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); // le bouton est sous la scène
  };
  const load = (n: number, fresh = false) => {
    sim.current = freshSim();
    if (fresh) setDives(newDives());
    setTurn(n); setPicks([]); setPhase('idle');
  };

  // ── Lignes de calcul ───────────────────────────────────────────────────────
  const row = (l: Line, i: number) => {
    const active = idle && i === picks.length;
    return (
      <div key={i} className="ab-line" data-on={active}>
        <span className="ab-name">{name} =</span>
        {l.nums.map((n, j) => (
          <span key={j} className="ab-part">
            {l.par?.[0] === j && <span>(</span>}
            <span>{n}</span>
            {l.par?.[1] === j && <span>)</span>}
            {j < l.ops.length && (active
              ? <button type="button" className="ab-op" onClick={() => setPicks([...picks, j])} aria-label={`Calculer ${n} ${l.ops[j]} ${l.nums[j + 1]}`}>{l.ops[j]}</button>
              : <span className="ab-op" data-used={picks[i] === j}>{l.ops[j]}</span>)}
          </span>
        ))}
      </div>
    );
  };
  /** Première opération faite trop tôt, avec la règle oubliée. */
  const slip = picks.map((j, i) => ({ l: lines[i]!, j, right: rightOp(lines[i]!) })).find((p) => p.j !== p.right.j);
  const rule = rightOp(dives[turn]!).rule;

  return (
    <GameStage
      stage={stage} name="ab-stage" label="La chasse au trésor sous-marine" words={['OPÉRATION', 'ABYSSES']} onBack={onBack}
      pitch={<>Trois trésors dorment au fond de l'océan. Leur profondeur est cachée dans un calcul : clique les signes <strong>dans le bon ordre</strong>, puis plonge. Une erreur, et gare au kraken !</>}
      desk={
        <>
          <div className="px-dial" style={{ '--pc': C.sky } as React.CSSProperties}>
            <span className="px-dial-label">Profondeur {name}</span>
            <Flaps text={done ? `${value} m` : '?? m'} />
          </div>
          <div className="px-dial px-dial-wide" style={{ '--pc': C.pink } as React.CSSProperties}>
            <span className="px-dial-label">Ordre des calculs</span>
            <span className="ab-guide">
              <span>{done ? 'Calcul terminé : le sous-marin est prêt.' : picks.length ? 'Clique le signe suivant.' : 'Clique le signe à calculer en premier.'}</span>
              <button type="button" className="btn-secondary" disabled={!idle || !picks.length} onClick={() => setPicks([])}>Effacer</button>
            </span>
          </div>
          <button type="button" className="px-launch" disabled={!idle || !done} onClick={dive}>{phase === 'running' ? 'En plongée…' : 'Plonger'}</button>
        </>
      }
    >
      <div className="px-hud" data-on={!idle}><span>Profondeur <b ref={depthRef}>0 m</b></span></div>
      {idle && (
        <div className="mn-order ab-calc">
          <span className="mn-count">Trésor {turn + 1} sur {dives.length}<span aria-hidden="true">{dives.map((_, i) => <i key={i} data-on={i < turn} />)}</span></span>
          {lines.map(row)}
        </div>
      )}
      <div aria-live="polite">
        {over && (
          <GameResult
            ok={phase === 'won'} title={phase === 'won' ? (last ? 'RICHISSIME' : 'TRÉSOR') : value < goal ? 'TROP HAUT' : 'KRAKEN'}
            text={phase === 'won'
              ? <><strong>{name} = {goal}.</strong> {RULE[rule]}{rule === 'par' && ' Puis la multiplication, avant le reste.'}</>
              : slip && <>Tu as trouvé {value} m{value > FLOOR ? <>, mais le fond est à {FLOOR} m !</> : <>, et le trésor est {value < goal ? 'plus bas' : 'plus haut'}.</>} Tu as calculé <strong>{slip.l.nums[slip.j]} {slip.l.ops[slip.j]} {slip.l.nums[slip.j + 1]}</strong> trop tôt. {RULE[slip.right.rule]}</>}
          >
            {phase === 'lost' ? <button type="button" className="px-go" onClick={() => load(turn)}>Refaire le calcul</button>
              : !last ? <button type="button" className="px-go" onClick={() => load(turn + 1)}>Trésor suivant →</button>
                : <><button type="button" className="px-go" onClick={onStart}>Passer aux exercices ↓</button><button type="button" className="btn-secondary" onClick={() => load(0, true)}>Rejouer</button></>}
          </GameResult>
        )}
      </div>
    </GameStage>
  );
}
