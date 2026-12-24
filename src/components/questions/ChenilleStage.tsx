import { useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import { pick, shuffle } from './anglesData';
import { fr } from './calculs6emeData';
import {
  Flaps, GameResult, GameStage, alpha, boom, clamp, confetti, drawParticles, ease, hash, reducedMotion, sprite, stepParticles, useScene, useStage,
  type Particle,
} from './MiniGameKit';

/**
 * « Méga chenille » (Nombres décimaux 6ᵉ, multiplier) : l'élève place les chiffres du résultat dans le tableau, et le
 * rayon donne exactement cette taille à la chenille. Bien placés, elle bouche le trou du pont ; sinon elle tombe à
 * l'eau ou écrase tout. Première manche : × 100 ou × 1 000 ; seconde : × 0,1, × 0,01 ou × 0,001.
 *
 * Repère du monde (en px du dessin) : le trou va de x = 0 à x = GAP, la route est à y = 0. La chenille dessinée à
 * l'échelle 1 bouche exactement le trou.
 */

const GAP = 300;
const FAT = 54;              // épaisseur de la chenille à l'échelle 1
const WATER = 92;
const WAIT = -260;           // le véhicule attend ici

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

// ── Les nombres du jeu ────────────────────────────────────────────────────────
// Trois chiffres, et le rang du premier (3 = milliers, 0 = unités, −3 = millièmes) : aucun calcul approché.

const TOP = 3, LOW = -3;
const RANKS: Record<number, string> = { 3: 'milliers', 2: 'centaines', 1: 'dizaines', 0: 'unités', [-1]: 'dixièmes', [-2]: 'centièmes', [-3]: 'millièmes' };
interface Mission { digits: string; from: number; power: number }

/** Trois chiffres différents ; le bon résultat fait quelques mètres (agrandir) ou quelques centimètres (rétrécir). */
function newMission(shrink: boolean): Mission {
  const power = shrink ? pick([-1, -2, -3]) : pick([2, 3]);
  const lead = pick([3, 4, 5, 6, 7, 8, 9]), [last, mid] = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d !== lead));
  return { digits: `${lead}${mid}${last}`, power, from: (shrink ? 0 : 2) - power };
}
const valueAt = (digits: string, first: number) => Number(digits) * 10 ** (first - 2);

type Phase = 'idle' | 'running' | 'lost' | 'won';
interface Sim {
  t: number; clock: number; parts: Particle[]; shake: number; cx: number; lift: number; fall: number; landed: number; wait: number;
  car: { x: number; y: number; vx: number; vy: number; r: number; w: number; sunk: number };
}
const freshSim = (cx = NaN): Sim => ({ t: 0, clock: 0, parts: [], shake: 0, cx, lift: 0, fall: 0, landed: 0, wait: 0, car: { x: WAIT, y: 0, vx: 0, vy: 0, r: 0, w: 0, sunk: 0 } });

/** Chenille de 300 px de long : dos à y = 0, de x = 0 à x = 300. */
function drawCaterpillar(ctx: CanvasRenderingContext2D, t: number, wave: number, mood: 'ok' | 'oh') {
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

export function ChenilleStage({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const [mission, setMission] = useState(() => newMission(false));
  const [first, setFirst] = useState(mission.from); // au départ : les chiffres n'ont pas bougé, l'erreur classique
  const [phase, setPhase] = useState<Phase>('idle');
  const stage = useStage();
  const { view } = stage;
  const sizeRef = useRef<HTMLElement>(null);
  const sim = useRef<Sim>(freshSim());

  const { digits, from, power } = mission;
  const shrink = power < 0, goal = from + power;
  const k = clamp(view.w / 1080, 0.6, 1.05), small = view.w < 720;
  const still = reducedMotion();
  const live = useRef({ phase, digits, from, first, goal, shrink });
  live.current = { phase, digits, from, first, goal, shrink };

  useScene(stage, (ctx, dpr, col) => {
    const truck = sprite(TRUCK, CAR_BOX), ant = sprite(ANT, CAR_BOX), drone = sprite(DRONE, DRONE_BOX);
    const lane = view.top + view.field * (small ? 0.76 : 0.66);
    let v = 1, z = 1;         // taille de la chenille et zoom de la caméra
    let grown = 0;            // avancement du rayon, de 0 à 1

    const blast = (x: number, y: number, n: number, speed: number, colors: string[], smoke = false) => {
      const s = sim.current, old = s.parts.length;
      boom(s.parts, x, y, n, speed / z, colors, smoke);
      for (const p of s.parts.slice(old)) p.size /= z;
    };
    const splash = (x: number, n: number) => blast(x, WATER, n, 420, [C.sky, C.blue, '#F0EDE8']);

    const step = (dt: number) => {
      const s = sim.current, { phase: ph, from: a, first: b, goal: g, digits: d } = live.current;
      const over = ph === 'lost' || ph === 'won', diff = b - g, car = s.car;
      s.t += dt;
      if (ph !== 'idle') s.clock += dt;
      if (still && over) { s.clock = 9; s.lift = diff < 0 ? -999 : 0; s.landed = 1; car.x = diff === 0 ? GAP + 90 : WAIT; }
      s.shake = Math.max(0, s.shake - dt * 18);
      s.parts = stepParticles(s.parts, dt);

      grown = ph === 'idle' ? 0 : ease((s.clock - 0.7) / 1.6);
      const now = a + (b - a) * grown;
      v = clamp(10 ** (now - g), 0.07, 14);
      z = 1 / (1 + (clamp(v, 1, 9) - 1) * 0.5);
      if (sizeRef.current) sizeRef.current.textContent = `${fr(grown === 1 ? valueAt(d, b) : Number(valueAt(d, now).toPrecision(3)))} cm`;

      const cx = view.w * (small ? 0.5 : ph === 'idle' ? 0.33 : 0.64);
      s.cx = Number.isNaN(s.cx) || still ? cx : s.cx + (cx - s.cx) * Math.min(1, dt * 4);

      if (ph === 'running' && s.clock < 2.6) s.lift = 78 * ease(s.clock / 0.8);
      else if (ph === 'running' && !s.landed) {
        s.fall += 1500 * dt; s.lift -= s.fall * dt;
        if (diff < 0 ? s.lift <= -WATER : s.lift <= 0) {
          s.landed = dt; s.lift = diff < 0 ? -999 : 0;
          if (diff < 0) splash(GAP / 2, 40);
          else if (diff === 0) { s.shake = 6; blast(0, 6, 8, 130, ['#7A7F94'], true); blast(GAP, 6, 8, 130, ['#7A7F94'], true); }
          else {
            s.shake = 26;
            blast(GAP / 2, 0, 130, 640, [C.orange, '#7A7F94', '#F0EDE8', C.pink]); blast(GAP / 2, 20, 30, 260, ['#7A7F94'], true);
            Object.assign(car, { vx: -300 / z, vy: -620 / z, w: -9 });
          }
        }
      } else if (s.landed && !still) s.landed += dt;

      if (s.landed > 0.45 && !still) {
        const end = Math.min(GAP + 250, GAP / 2 + (view.w - s.cx) / k - 100);
        if (diff > 0) {
          car.vy += (1100 / z) * dt; car.x += car.vx * dt; car.y += car.vy * dt; car.r += car.w * dt;
          if (s.landed > 1.7 && ph === 'running') setPhase('lost');
        } else if (diff === 0 || car.x < 14) {
          car.vx = diff === 0 && end - car.x < 160 ? Math.max(30, (end - car.x) * 2.6) : Math.min(380, car.vx + 420 * dt);
          car.x = diff === 0 ? Math.min(end, car.x + car.vx * dt) : car.x + car.vx * dt;
          car.y = car.x > -30 && car.x < GAP + 30 ? -Math.abs(Math.sin(car.x / 11)) * 3 : 0;
          if (car.x > end - 6 && ph === 'running') setPhase('won');
        } else if (!car.sunk) {
          // plus de pont : le véhicule bascule dans le vide
          car.vy += 1300 * dt; car.x += car.vx * 0.55 * dt; car.y += car.vy * dt; car.r += 1.7 * dt;
          if (car.y > WATER + 40) { car.sunk = dt; s.shake = 10; splash(car.x, 90); }
        } else {
          car.sunk += dt;
          if (car.sunk > 1 && ph === 'running') setPhase('lost');
        }
      }
      if (ph === 'won' && !still) s.wait = confetti(s.parts, s.wait - dt, GAP / 2 + (Math.random() - 0.5) * 700, -90 - Math.random() * 130);
    };

    // paysage : montagnes au loin, ou jardin vu à hauteur de fourmi
    const backdrop = (mini: boolean) => {
      const s = sim.current, far = k * z ** 0.4;
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(mini ? C.green : C.sky, col.night ? 0.1 : 0.26); ctx.fillRect(0, 0, view.w, view.h);
      ctx.save();
      ctx.translate(s.cx, lane + 40 * far); ctx.scale(far, far);
      const half = Math.max(s.cx, view.w - s.cx) / far + 60;
      if (!mini) {
        ctx.fillStyle = alpha(col.night ? '#F0EDE8' : C.orange, 0.85); ctx.beginPath(); ctx.arc(250, -230, 34, 0, 7); ctx.fill();
        for (const [layer, h, tint] of [[0, 170, 0.22], [1, 105, 0.36]] as const) {
          ctx.fillStyle = alpha(layer ? C.blue : C.violet, tint);
          ctx.beginPath(); ctx.moveTo(-half, 400);
          for (let i = Math.floor(-half / 130); i <= half / 130 + 1; i++) { ctx.lineTo(i * 130, -h * 0.3); ctx.lineTo(i * 130 + 65, -h * (0.6 + hash(i + layer * 40) * 0.6)); }
          ctx.lineTo(half, 400); ctx.fill();
        }
      } else {
        for (let i = Math.floor(-half / 46); i <= half / 46; i++) {
          const x = i * 46 + hash(i) * 24, h = 130 + hash(i + 9) * 210, bend = (hash(i + 3) - 0.5) * 90 + Math.sin(s.t * 0.9 + i) * 5;
          ctx.fillStyle = alpha(i % 3 ? C.green : C.mint, col.night ? 0.16 + hash(i + 5) * 0.14 : 0.3 + hash(i + 5) * 0.25);
          ctx.beginPath(); ctx.moveTo(x - 13, 400); ctx.quadraticCurveTo(x - 9, -h * 0.4, x + bend, -h); ctx.quadraticCurveTo(x + 12, -h * 0.4, x + 13, 400); ctx.fill();
          if (hash(i + 21) < 0.13) {
            ctx.fillStyle = alpha([C.pink, C.orange, C.violet][Math.abs(i) % 3]!, col.night ? 0.55 : 0.8);
            for (let p = 0; p < 6; p++) { const d = (p * Math.PI) / 3; ctx.beginPath(); ctx.arc(x + bend + Math.cos(d) * 21, -h + Math.sin(d) * 21, 14, 0, 7); ctx.fill(); }
            ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.arc(x + bend, -h, 12, 0, 7); ctx.fill();
          }
        }
      }
      ctx.restore();
    };

    const draw = () => {
      const s = sim.current, { phase: ph, first: b, goal: g, shrink: mini, digits: d, from: a } = live.current;
      const idle = ph === 'idle', smashed = b > g && s.landed > 0, scale = k * z;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      backdrop(mini);
      const jitter = () => (s.shake ? (Math.random() - 0.5) * s.shake : 0);
      ctx.translate(s.cx + jitter(), lane + jitter()); ctx.scale(scale, scale); ctx.translate(-GAP / 2, 0);
      const x0 = GAP / 2 - s.cx / scale - 40, x1 = GAP / 2 + (view.w - s.cx) / scale + 40, bottom = (view.h - lane) / scale + 40;

      const waves = (y: number, color: string, speed: number) => {
        ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x0, bottom);
        for (let x = x0; x <= x1 + 20 / z; x += 20 / z) ctx.lineTo(x, y + Math.sin((x * z) / 34 + s.t * speed) * 5);
        ctx.lineTo(x1, bottom); ctx.fill();
      };
      const caterpillar = () => {
        const start = mini ? 0 : -(GAP / 2 + 40) * (1 - ease(s.clock / 0.9));
        const right = GAP / 2 + Math.min(v * 150, 1500), top = v > 1 ? FAT * (1 - v) : 0;
        if (s.lift < -900) return;
        ctx.save();
        ctx.translate(right - v * GAP + start, top - s.lift / z); ctx.scale(v, v);
        drawCaterpillar(ctx, still ? 0 : s.t, s.landed ? 0 : 3, ph === 'won' || (idle && !s.landed) || b === g ? 'ok' : 'oh');
        ctx.restore();
      };

      waves(WATER - 6, alpha(C.sky, col.night ? 0.25 : 0.4), 1.4);
      const behind = mini && (idle || s.clock < 0.3);
      if (behind) caterpillar();

      // piles et tablier : béton pour le camion, allumettes et bâtonnets de glace pour les fourmis
      const from0 = smashed ? 330 : 0;
      for (const side of [-1, 1]) {
        const edge = side < 0 ? -from0 : GAP + from0, far = side < 0 ? x0 : x1;
        for (let x = side < 0 ? -56 : GAP + 56; side < 0 ? x > x0 - 40 : x < x1 + 40; x += side * 250) {
          ctx.fillStyle = mini ? '#F0EDE8' : '#7A7F94'; ctx.fillRect(x - 13, 14, 26, bottom);
          ctx.fillStyle = alpha('#1A1D27', 0.22); ctx.fillRect(x + (mini ? 3 : 2), 14, mini ? 10 : 11, bottom);
          if (mini) { ctx.fillStyle = C.rose; ctx.beginPath(); ctx.ellipse(x, 32, 19, 24, 0, 0, 7); ctx.fill(); }
        }
        ctx.fillStyle = mini ? C.orange : '#7A7F94'; ctx.fillRect(Math.min(edge, far), 0, Math.abs(far - edge), 25);
        ctx.fillStyle = mini ? alpha('#F0EDE8', 0.55) : alpha('#1A1D27', 0.25); ctx.fillRect(Math.min(edge, far), mini ? 0 : 15, Math.abs(far - edge), mini ? 25 : 10);
        ctx.fillStyle = '#F0EDE8'; ctx.fillRect(Math.min(edge, far), 0, Math.abs(far - edge), 5);
        // bord cassé
        ctx.fillStyle = mini ? '#F0EDE8' : '#7A7F94';
        if (!smashed) { ctx.beginPath(); ctx.moveTo(edge + side, 5); ctx.lineTo(edge - side * 9, 11); ctx.lineTo(edge + side, 15); ctx.lineTo(edge - side * 6, 21); ctx.lineTo(edge + side, 25); ctx.fill(); }
        else { ctx.save(); ctx.translate(edge, 14); ctx.rotate(side * -0.5); ctx.fillRect(side < 0 ? 0 : -210, -12, 210, 24); ctx.restore(); }
        // garde-corps
        if (!mini) {
          ctx.strokeStyle = alpha(col.night ? '#F0EDE8' : '#7A7F94', col.night ? 0.3 : 0.7); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(edge + side * 10, -24); ctx.lineTo(far, -24);
          for (let x = edge + side * 10; side < 0 ? x > x0 : x < x1; x += side * 38) { ctx.moveTo(x, 0); ctx.lineTo(x, -24); }
          ctx.stroke();
        }
      }

      // véhicule
      const car = s.car, img = mini ? ant : truck;
      if (!car.sunk && img.complete && img.naturalWidth) {
        ctx.save(); ctx.translate(car.x, car.y - 40); ctx.rotate(car.r); ctx.translate(0, 40);
        ctx.drawImage(img, ...CAR_BOX); ctx.restore();
      }
      if (!behind && !(idle && !mini)) caterpillar();
      waves(WATER, alpha(C.blue, col.night ? 0.62 : 0.75), -1.9);

      const text = (str: string, x: number, y: number, color: string, size = 17) => {
        ctx.font = `500 ${size / scale}px 'DM Mono', monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 6 / scale; ctx.lineJoin = 'round'; ctx.strokeStyle = col.bg; ctx.strokeText(str, x, y); ctx.fillStyle = color; ctx.fillText(str, x, y);
      };
      if (idle) {
        // le trou à boucher, et la chenille avant le rayon
        ctx.strokeStyle = C.orange; ctx.lineWidth = 2.5 / scale; ctx.beginPath(); const y = -13 / z, h = 6 / scale;
        ctx.moveTo(4, y); ctx.lineTo(GAP - 4, y);
        for (const [x, w] of [[4, h], [GAP - 4, -h]] as const) { ctx.moveTo(x + w, y - h); ctx.lineTo(x, y); ctx.lineTo(x + w, y + h); }
        ctx.stroke();
        text('?', GAP / 2, y - 15 / scale, col.night ? C.orange : col.text, 21);
        const size = `${fr(valueAt(d, a))} cm`;
        if (mini) text(size, GAP / 2 - 100 / scale, -(FAT * v * 0.5), col.text, 19);
        else {
          ctx.save();
          if (small) ctx.translate(14, 40);
          else { ctx.strokeStyle = alpha(C.violet, 0.6); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-143, -86); ctx.lineTo(-40, -3); ctx.lineTo(-42, -94); ctx.stroke(); }
          ctx.strokeStyle = C.violet; ctx.lineWidth = 13; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-132, -152); ctx.lineTo(-168, -186); ctx.stroke(); ctx.lineCap = 'butt';
          ctx.fillStyle = col.surface; ctx.beginPath(); ctx.arc(-92, -112, 56, 0, 7); ctx.fill(); ctx.lineWidth = 7; ctx.stroke();
          ctx.save(); ctx.translate(-134, -120); ctx.scale(0.28, 0.28); drawCaterpillar(ctx, still ? 0 : s.t, 3, 'ok'); ctx.restore();
          ctx.fillStyle = col.text; ctx.font = "500 17px 'DM Mono', monospace"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(size, -92, -82);
          ctx.restore();
          ctx.fillStyle = C.green; ctx.fillRect(-45, -4, 10, 4);
        }
      }
      drawParticles(ctx, s.parts);

      // drone à rayon, à taille constante
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const up = view.top + 30, beam = ph === 'running' ? ease(s.clock / 0.3) * (1 - ease((s.clock - 2.4) / 0.25)) : 0;
      if (beam > 0) {
        const half = Math.min(view.w, Math.max(30, v * 150 * scale + 16)), y = lane - (s.lift / z - (v > 1 ? FAT * (1 - v) : 0)) * scale;
        const gr = ctx.createLinearGradient(0, up, 0, y + 40);
        gr.addColorStop(0, alpha(C.magenta, 0.75 * beam)); gr.addColorStop(1, alpha(C.magenta, (0.16 + Math.random() * 0.08) * beam));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(s.cx - 20 * k, up + 22); ctx.lineTo(s.cx + 20 * k, up + 22); ctx.lineTo(s.cx + half, y + 40); ctx.lineTo(s.cx - half, y + 40); ctx.fill();
      }
      if (drone.complete && drone.naturalWidth) {
        ctx.translate(s.cx, up + (still ? 0 : Math.sin(s.t * 2) * 4)); ctx.scale(k, k); ctx.drawImage(drone, ...DRONE_BOX);
      }
    };
    return { step, draw, images: [truck, ant, drone] };
  }, [phase, mission, first]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const idle = phase === 'idle', over = phase === 'lost' || phase === 'won';
  const move = (n: number) => setFirst(clamp(n, LOW + 2, TOP));
  const launch = () => {
    sim.current = freshSim(sim.current.cx);
    setPhase(still ? (first === goal ? 'won' : 'lost') : 'running');
    if (small) stage.fieldRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); // le bouton est sous la scène
  };
  const again = (next?: Mission) => {
    sim.current = freshSim();
    if (next) { setMission(next); setFirst(next.from); }
    setPhase('idle');
  };
  const drag = useRef({ x: 0, n: 0 });

  // ── Tableau ────────────────────────────────────────────────────────────────
  const at = (rank: number) => ({ '--col': TOP - rank + 1 } as React.CSSProperties);
  const row = (n: number, tint: string) => {
    const zeros = [3, 2, 1, 0, -1, -2, -3].filter((r) => (r >= 0 && r < n - 2) || (r <= 0 && r > n));
    return (
      <>
        {zeros.map((r) => <span key={r} className="vs-digit vs-zero" style={at(r)}>0</span>)}
        {n - 2 < 0 && <span className="vs-comma" style={{ ...at(0), '--pc': tint } as React.CSSProperties}>,</span>}
      </>
    );
  };
  const start = fr(valueAt(digits, from)), factor = fr(10 ** power), placed = fr(valueAt(digits, first)), lead = digits[0]!;
  const shift = first - from;
  const rankOf = (r: number) => (r === 0 ? 'aux unités' : `aux ${RANKS[r]}`);

  return (
    <GameStage
      stage={stage} name="vs-stage cg-stage" label="Le pont à réparer" words={['MÉGA', 'CHENILLE']} onBack={onBack}
      pitch={shrink
        ? <>Le petit pont des fourmis est cassé ! La chenille géante mesure <strong>{start} cm</strong> : pour boucher le trou, multiplie sa longueur par <strong>{factor}</strong>. Place les chiffres du résultat, puis lance le rayon.</>
        : <>Le pont est cassé ! La chenille mesure <strong>{start} cm</strong> : pour boucher le trou, multiplie sa longueur par <strong>{factor}</strong>. Place les chiffres du résultat, puis lance le rayon.</>}
      desk={
        <>
          <div className="px-dial" style={{ '--pc': C.sky } as React.CSSProperties}>
            <span className="px-dial-label">Longueur à obtenir</span>
            <Flaps text={`${start}×${factor}`.replace(/\s/g, '')} />
          </div>
          <div className="px-dial px-dial-wide" style={{ '--pc': C.pink } as React.CSSProperties}>
            <span className="px-dial-label">Déplacer les chiffres du résultat</span>
            <span className="px-tuner">
              <button type="button" className="px-step" disabled={!idle || first === TOP} onClick={() => move(first + 1)} aria-label="Un rang vers la gauche">←</button>
              <input
                type="range" min={-TOP} max={-(LOW + 2)} value={-first} disabled={!idle} aria-label="Position des chiffres"
                aria-valuetext={`Le ${lead} est ${rankOf(first)} : ${placed}`} onChange={(e) => move(-Number(e.target.value))}
              />
              <button type="button" className="px-step" disabled={!idle || first === LOW + 2} onClick={() => move(first - 1)} aria-label="Un rang vers la droite">→</button>
            </span>
          </div>
          <button type="button" className="px-launch" disabled={!idle} onClick={launch}>{phase === 'running' ? 'Rayon en marche…' : 'Lancer le rayon'}</button>
        </>
      }
    >
      <div className="px-hud" data-on={!idle}><span>Chenille <b ref={sizeRef} /></span></div>
      {idle && (
        <div className="vs-calc" data-state="idle" role="group" aria-label={`Tableau de numération : ${start} au-dessus, ${placed} en dessous`}>
          <span className="vs-laser" style={{ ...at(0), '--pc': C.sky } as React.CSSProperties} />
          <span className="vs-row cg-heads" aria-hidden="true">
            {[3, 2, 1, 0, -1, -2, -3].map((r) => <span key={r} style={at(r)}>{RANKS[r]}</span>)}
          </span>
          <span className="vs-row" aria-hidden="true">
            {[...digits].map((c, i) => <span key={i} className="vs-digit" style={at(from - i)}>{c}</span>)}
            {row(from, C.sky)}
          </span>
          <span className="vs-row vs-low cg-low" aria-hidden="true">
            <span className="vs-op cg-factor">×{factor}</span>
            {row(first, C.pink)}
            <span
              className="vs-slide" style={{ '--shift': shift } as React.CSSProperties} data-on="true"
              onPointerDown={(e) => { drag.current = { x: e.clientX, n: first }; e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerMove={(e) => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                move(Math.round(drag.current.n - (e.clientX - drag.current.x) / (e.currentTarget.parentElement!.offsetWidth / 8)));
              }}
            >
              {[...digits].map((c, i) => <span key={i} className="vs-digit" style={at(from - i)}>{c}</span>)}
            </span>
          </span>
          <span className="vs-hint">Glisse les chiffres du bas ↔</span>
        </div>
      )}
      <div aria-live="polite">
        {over && (
          <GameResult
            ok={phase === 'won'} title={phase === 'won' ? 'PILE POIL' : first < goal ? 'TROP COURTE' : 'TROP LONGUE'}
            text={phase === 'won'
              ? <><strong>{start} × {factor} = {placed}.</strong> Chaque chiffre a pris une place {fr(10 ** Math.abs(power))} fois plus {shrink ? 'petite' : 'grande'} : le {lead} est passé des {RANKS[from]} {rankOf(first)}.{shrink && <> Multiplier par {factor}, c'est diviser par {fr(10 ** -power)}.</>}</>
              : shift === 0
                ? <>Les chiffres n'ont pas bougé : la chenille mesure toujours <strong>{start} cm</strong>. Multiplier par {factor} change la place de chaque chiffre.</>
                : <>Le {lead} est arrivé {rankOf(first)}, donc la chenille mesure <strong>{placed} cm</strong> : tu as multiplié par {fr(10 ** shift)}, pas par {factor}.</>}
          >
            {phase === 'won'
              ? <><button type="button" className="px-go" onClick={onStart}>Passer aux exercices ↓</button><button type="button" className="btn-secondary" onClick={() => again(newMission(!shrink))}>{shrink ? 'Agrandir une chenille' : 'Rétrécir une chenille'}</button></>
              : <button type="button" className="px-go" onClick={() => again()}>Replacer les chiffres</button>}
          </GameResult>
        )}
      </div>
    </GameStage>
  );
}
