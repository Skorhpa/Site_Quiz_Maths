import { useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import { pick, randInt } from './anglesData';
import {
  Flaps, GameResult, GameStage, alpha, boom, clamp, confetti, drawParticles, ease, hash, reducedMotion, sprite, stepParticles, useScene, useStage,
  type Particle,
} from './MiniGameKit';

/**
 * « Lama turbo » (Calcul littéral 5ᵉ, évaluer une expression) : la hauteur de la falaise est donnée par une formule, où x
 * est le nombre de ressorts du trampoline. L'élève calcule et règle la hauteur ; le lama saute exactement à cette
 * hauteur. Trop bas, il retombe ; trop haut, une soucoupe volante l'emporte. Trois sauts : ax + b, x² ± b, a(x + b).
 *
 * Repère du monde : 1 m = M px vers le haut, le trampoline est à x = 0 et à l'altitude 0.
 */

const M = 26;
const MAX = 99;
const EDGE = 118;            // bord de la falaise
const LAND = 214;            // le lama atterrit ici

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

// ── Les formules ──────────────────────────────────────────────────────────────

/** `traps` : hauteurs trouvées avec une erreur classique, et ce qu'il faut en dire. */
interface Jump { formula: string; x: number; goal: number; swap: string; work: string; traps: [number, string][]; tip: string }

const JUMPS: (() => Jump)[] = [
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
const START = 10;
const newJumps = () => JUMPS.map((make) => {
  for (;;) { const j = make(); if (j.goal >= 13 && j.goal <= 62 && j.traps.every(([v]) => v !== j.goal)) return j; }
});

type Phase = 'idle' | 'running' | 'lost' | 'won';
interface Sim { t: number; clock: number; x: number; y: number; end: number; fell: boolean; parts: Particle[]; shake: number; cx: number; lane: number; wait: number }
const freshSim = (): Sim => ({ t: 0, clock: 0, x: 0, y: 0, end: 0, fell: false, parts: [], shake: 0, cx: NaN, lane: NaN, wait: 0 });

export function LamaStage({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const [jumps, setJumps] = useState(newJumps);
  const [turn, setTurn] = useState(0);
  const [height, setHeight] = useState(START);
  const [phase, setPhase] = useState<Phase>('idle');
  const stage = useStage();
  const { view } = stage;
  const altRef = useRef<HTMLElement>(null);
  const sim = useRef<Sim>(freshSim());

  const jump = jumps[turn]!, { goal, x } = jump;
  const k = clamp(view.w / 1080, 0.6, 1.05), small = view.w < 720;
  const still = reducedMotion();
  const live = useRef({ phase, turn, height, goal, springs: x });
  live.current = { phase, turn, height, goal, springs: x };

  useScene(stage, (ctx, dpr, col) => {
    const lama = sprite(LAMA, LAMA_BOX), ufo = sprite(UFO, UFO_BOX);
    const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

    const step = (dt: number) => {
      const s = sim.current, { phase: ph, height: h, goal: g } = live.current, top = h * M;
      s.t += dt;
      s.shake = Math.max(0, s.shake - dt * 20);
      s.parts = stepParticles(s.parts, dt);
      if (still && ph !== 'idle') { s.end = 9; s.x = h === g ? LAND : 0; s.y = h < g ? 0 : top; s.fell = h < g; }
      else if (ph !== 'idle') {
        const time = 0.8 + h / 48, u = clamp(s.clock / time);
        if (s.clock === 0) { s.shake = 8; boom(s.parts, 0, -30, 26, 240, ['#7A7F94'], true); boom(s.parts, 0, -30, 36, 420, [C.orange, C.pink, '#F0EDE8'], false); }
        s.clock += dt;
        if (u < 1) {
          s.y = top * (1 - (1 - u) * (1 - u));
          if (Math.random() < 0.5 && u < 0.8) { boom(s.parts, 0, -s.y + 6, 1, 40, [C.sky, '#7A7F94'], true); s.parts.at(-1)!.size *= 0.5; }
        } else {
          s.end += dt;
          if (h === g) {
            const v = clamp(s.end / 0.55);
            if (v === 1 && s.end - dt < 0.55) boom(s.parts, LAND, -top, 14, 150, ['#7A7F94'], true);
            s.x = LAND * v; s.y = top + 4 * v * (1 - v) * 58 + (v === 1 ? Math.abs(Math.sin(s.end * 6)) * 16 : 0);
            if (s.end > 0.9 && ph === 'running') setPhase('won');
          } else if (h < g) {
            const v = s.end * 1700;
            if (!s.fell) {
              s.y = Math.max(0, top - (v * s.end) / 2);
              if (s.y === 0) { s.fell = true; s.end = 0; s.shake = 16; boom(s.parts, 0, -20, 34, 280, ['#7A7F94'], true); boom(s.parts, 0, -30, 40, 380, [C.orange, '#F0EDE8'], false); }
            } else if (s.end > 0.8 && ph === 'running') setPhase('lost');
          } else {
            s.y = top + Math.sin(s.end * 5) * 5;
            if (s.end > 1.7 && ph === 'running') setPhase('lost');
          }
        }
      }
      if (ph === 'won' && !still) s.wait = confetti(s.parts, s.wait - dt, 60 + Math.random() * 330, -s.y - 60 - Math.random() * 120);

      const cx = view.w * (small ? 0.36 : ph === 'idle' ? 0.27 : 0.6), near = ph === 'idle' || (h < g && s.fell);
      const lane = view.top + view.field * (near ? 0.86 : small ? 0.68 : 0.72);
      const glide = (from: number, aim: number) => (Number.isNaN(from) || still ? aim : from + (aim - from) * Math.min(1, dt * 4));
      s.cx = glide(s.cx, cx); s.lane = glide(s.lane, lane);
      if (altRef.current) altRef.current.textContent = `${Math.round(clamp(s.clock ? (h < g && s.end ? h : s.y / M) : still && ph !== 'idle' ? h : 0, 0, h))} m`;
    };

    const draw = () => {
      const s = sim.current, { phase: ph, turn: n, height: h, goal: g, springs } = live.current;
      const camY = ph !== 'idle' && h > g && s.end > 0 ? h * M : s.y;
      const up = camY + s.lane / k, down = camY - (view.h - s.lane) / k, x0 = -s.cx / k - 30, x1 = (view.w - s.cx) / k + 30;
      const high = n * 22 + camY / M, taken = ph !== 'idle' && h > g && s.end > 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(C.sky, (col.night ? 0.17 : 0.42) * (1 - clamp(high / 110) * 0.7)); ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(C.violet, clamp(high / 90) * 0.22); ctx.fillRect(0, 0, view.w, view.h);

      // étoiles ou soleil, puis montagnes qui descendent quand on monte
      const far = s.lane + camY * k * 0.12 + n * 30;
      if (col.night) for (let i = 0; i < 80; i++) { ctx.fillStyle = alpha('#F0EDE8', (0.15 + hash(i) * 0.5) * clamp(0.5 + high / 60)); ctx.fillRect(hash(i + 1) * view.w, (hash(i + 2) * view.h + camY * 0.05) % view.h, 2, 2); }
      ctx.fillStyle = alpha(col.night ? '#F0EDE8' : C.orange, 0.85); ctx.beginPath(); ctx.arc(view.w * (small ? 0.84 : 0.5), far - 250 * k, 30 * k, 0, 7); ctx.fill();
      for (const [layer, tall, tint] of [[0, 190, 0.26], [1, 110, 0.4]] as const) {
        ctx.fillStyle = alpha(layer ? C.blue : C.violet, tint); ctx.beginPath(); ctx.moveTo(-20, view.h);
        const w = 150 * k, y = far + layer * 14;
        for (let i = 0; i * w < view.w + w; i++) { ctx.lineTo(i * w, y - tall * k * 0.3); ctx.lineTo((i + 0.5) * w, y - tall * k * (0.65 + hash(i + layer * 30 + n * 7) * 0.5)); }
        ctx.lineTo(view.w + 20, view.h); ctx.fill();
      }

      ctx.translate(s.cx + (Math.random() - 0.5) * s.shake, s.lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k); ctx.translate(0, camY);
      // nuages
      for (let i = Math.max(1, Math.floor(down / 210)); i * 210 < up + 60; i++) {
        const wide = x1 - x0 + 240, x = x0 - 120 + ((hash(i + n * 9) * wide + s.t * (8 + hash(i + 2) * 14)) % wide), y = -i * 210 - hash(i + 5) * 90, z = 0.8 + hash(i + 6) * 0.6;
        ctx.fillStyle = alpha('#F0EDE8', col.night ? 0.2 : 0.85); ctx.beginPath(); ctx.arc(x, y, 20 * z, 0, 7); ctx.arc(x + 27 * z, y - 11 * z, 27 * z, 0, 7); ctx.arc(x + 58 * z, y, 19 * z, 0, 7); ctx.rect(x, y, 58 * z, 19 * z); ctx.fill();
      }

      // falaise, exactement à la hauteur donnée par la formule
      const cliff = g * M, rock = [C.orange, C.rose, C.violet][n]!, grass = [C.green, C.mint, '#F0EDE8'][n]!;
      const wall = (i: number) => EDGE + 8 + hash(i + n * 11) * 22, from = Math.max(0, Math.floor(down / 64) - 1), to = Math.floor(cliff / 64);
      ctx.fillStyle = col.night ? '#1F2330' : '#7A7F94'; ctx.beginPath(); ctx.moveTo(x1 + 400, -from * 64 + 60); ctx.lineTo(wall(from), -from * 64 + 60);
      for (let i = from; i <= to; i++) ctx.lineTo(wall(i), -i * 64);
      ctx.lineTo(EDGE, -cliff); ctx.lineTo(x1 + 400, -cliff); ctx.fill();
      ctx.fillStyle = alpha(rock, col.night ? 0.3 : 0.45); ctx.fill();
      ctx.fillStyle = alpha('#1A1D27', 0.16);
      for (let i = from; i <= to; i++) { const w = 60 + hash(i + 3) * 120; if (i * 64 + 40 < cliff) { ctx.beginPath(); ctx.roundRect(wall(i) + 30 + hash(i) * 120, -i * 64 - 34, w, 13, 6); ctx.fill(); } }
      ctx.fillStyle = grass; ctx.fillRect(EDGE - 5, -cliff - 2, x1 + 400, 13);
      ctx.strokeStyle = col.night ? '#F0EDE8' : '#7A7F94'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(LAND + 84, -cliff); ctx.lineTo(LAND + 84, -cliff - 86); ctx.stroke();
      ctx.fillStyle = C.pink; ctx.beginPath(); ctx.moveTo(LAND + 86, -cliff - 86); ctx.quadraticCurveTo(LAND + 112, -cliff - 92 + Math.sin(s.t * 4) * 4, LAND + 140, -cliff - 80); ctx.lineTo(LAND + 140, -cliff - 50); ctx.quadraticCurveTo(LAND + 112, -cliff - 58 + Math.sin(s.t * 4) * 4, LAND + 86, -cliff - 52); ctx.fill();

      // sol et trampoline, avec autant de ressorts que la valeur de x
      ctx.fillStyle = col.night ? '#1F2330' : '#7A7F94'; ctx.fillRect(x0, 26, x1 - x0, 900); ctx.fillStyle = grass; ctx.fillRect(x0, 26, x1 - x0, 10);
      const load = ph === 'idle' ? (still ? 0 : Math.sin(s.t * 4) * 2) : s.clock < 0.25 ? Math.sin(s.clock * 40) * 7 : 0;
      ctx.strokeStyle = C.sky; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.beginPath();
      for (let i = 0; i < springs; i++) { const cx = (i - (springs - 1) / 2) * 17; ctx.moveTo(cx, 26); for (let z = 1; z <= 6; z++) ctx.lineTo(cx + (z % 2 ? 5 : -5), 26 - z * (22 - load) / 6); }
      ctx.stroke();
      ctx.fillStyle = C.pink; ctx.beginPath(); ctx.roundRect(-78, load - 4, 156, 11, 5); ctx.fill();

      // règle graduée
      if (ph !== 'idle') {
        const x = x0 + 32; ctx.strokeStyle = ctx.fillStyle = col.text; ctx.lineWidth = 2; ctx.font = "500 16px 'DM Mono', monospace"; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.beginPath();
        for (let m = Math.max(0, Math.floor(down / M)); m * M < up; m++) { ctx.moveTo(x, -m * M); ctx.lineTo(x + (m % 5 ? 8 : 18), -m * M); if (m % 10 === 0) ctx.fillText(`${m} m`, x + 25, -m * M); }
        ctx.stroke();
      }

      // soucoupe volante
      const lift = taken ? (still ? 0.45 : ease((s.end - 0.5) / 0.9)) : 0;
      if (taken) {
        const come = still ? 1 : ease(s.end / 0.45), y = -h * M - 172 + (still ? 0 : Math.sin(s.t * 4) * 5), ux = (1 - come) * 700;
        if (come === 1 && lift < 1) { const beam = ctx.createLinearGradient(0, y, 0, -h * M + 20); beam.addColorStop(0, alpha(C.magenta, 0.75)); beam.addColorStop(1, alpha(C.magenta, 0.12)); ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(-20, y + 28); ctx.lineTo(20, y + 28); ctx.lineTo(76, -h * M + 14); ctx.lineTo(-76, -h * M + 14); ctx.fill(); }
        if (ready(ufo)) ctx.drawImage(ufo, ux + UFO_BOX[0], y + UFO_BOX[1], UFO_BOX[2], UFO_BOX[3]);
      }
      if (ready(lama) && lift < 1) {
        const flat = s.fell ? 1 : 0, sit = ph === 'idle' ? load : 0;
        ctx.save(); ctx.translate(s.x, -(taken ? h * M : s.y) + sit - lift * 130 - (ph === 'idle' || flat ? 3 : 0));
        ctx.scale((1 + flat * 0.28) * (1 - lift * 0.75), (1 - flat * 0.5) * (1 - lift * 0.75));
        if (taken || (ph === 'running' && !s.end)) { ctx.translate(0, -55); ctx.rotate(taken ? lift * 5 : Math.sin(s.clock * 5) * 0.1); ctx.translate(0, 55); }
        ctx.drawImage(lama, ...LAMA_BOX); ctx.restore();
      }
      if (s.fell && ph !== 'idle') { ctx.fillStyle = C.orange; ctx.font = "500 24px 'DM Mono', monospace"; ctx.textAlign = 'center'; for (let i = 0; i < 3; i++) { const a = s.t * 4 + i * 2.1; ctx.fillText('★', 34 + Math.cos(a) * 34, -78 + Math.sin(a) * 10); } }
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [lama, ufo] };
  }, [phase, turn, jumps, height]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const idle = phase === 'idle', over = phase === 'lost' || phase === 'won', last = turn === jumps.length - 1;
  const set = (n: number) => setHeight(clamp(n, 1, MAX));
  const go = () => {
    sim.current = { ...freshSim(), cx: sim.current.cx, lane: sim.current.lane };
    setPhase(still ? (height === goal ? 'won' : 'lost') : 'running');
    if (small) stage.fieldRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); // le bouton est sous la scène
  };
  const load = (n: number, fresh = false) => {
    sim.current = freshSim();
    if (fresh) setJumps(newJumps());
    setTurn(n); setHeight(START); setPhase('idle');
  };

  const trap = jump.traps.find(([v]) => v === height)?.[1];
  return (
    <GameStage
      stage={stage} name="mn-stage lm-stage" label="Le lama au trampoline" words={['LAMA', 'TURBO']} onBack={onBack}
      pitch={<>Ce lama rêve de sommets ! <strong>Calcule la hauteur</strong> de la falaise avec la formule, règle le trampoline et saute. Trop court, il retombe. Trop haut… il n'est pas seul dans le ciel.</>}
      desk={
        <>
          <div className="px-dial" style={{ '--pc': C.sky } as React.CSSProperties}>
            <span className="px-dial-label">Hauteur du saut</span>
            <Flaps text={`${String(height).padStart(2, '0')} m`} />
          </div>
          <div className="px-dial px-dial-wide" style={{ '--pc': C.pink } as React.CSSProperties}>
            <span className="px-dial-label">Régler le trampoline, en mètres</span>
            <span className="px-tuner">
              <button type="button" className="px-step" disabled={!idle || height === 1} onClick={() => set(height - 1)} aria-label="Un mètre de moins">−</button>
              <input type="range" min={1} max={MAX} value={height} disabled={!idle} aria-label="Hauteur du saut" aria-valuetext={`${height} mètres`} onChange={(e) => set(Number(e.target.value))} />
              <button type="button" className="px-step" disabled={!idle || height === MAX} onClick={() => set(height + 1)} aria-label="Un mètre de plus">+</button>
            </span>
          </div>
          <button type="button" className="px-launch" disabled={!idle} onClick={go}>{phase === 'running' ? 'Boing !' : 'Sauter'}</button>
        </>
      }
    >
      <div className="px-hud" data-on={!idle}><span>Hauteur <b ref={altRef}>0 m</b></span></div>
      {idle && (
        <div className="mn-order">
          <span className="mn-count">Falaise {turn + 1} sur {jumps.length}<span aria-hidden="true">{jumps.map((_, i) => <i key={i} data-on={i < turn} />)}</span></span>
          <p className="lm-formula">h = {jump.formula}</p>
          <p>h est la hauteur en mètres. Le trampoline a <strong>x = {x}</strong> ressorts.</p>
        </div>
      )}
      <div aria-live="polite">
        {over && (
          <GameResult
            ok={phase === 'won'} title={phase === 'won' ? (last ? 'AU SOMMET' : 'BIEN SAUTÉ') : height < goal ? 'TROP COURT' : 'ENLEVÉ'}
            text={phase === 'won'
              ? <><strong>h = {jump.work}.</strong> {jump.tip}</>
              : <>À {height} m, c'est {height < goal ? 'trop bas' : 'trop haut'}. {trap ?? <>{jump.tip} Remplace x par {x} : <strong>h = {jump.swap}</strong>.</>}</>}
          >
            {phase === 'lost' ? <button type="button" className="px-go" onClick={() => load(turn)}>Refaire le calcul</button>
              : !last ? <button type="button" className="px-go" onClick={() => load(turn + 1)}>Falaise suivante →</button>
                : <><button type="button" className="px-go" onClick={onStart}>Passer aux exercices ↓</button><button type="button" className="btn-secondary" onClick={() => load(0, true)}>Rejouer</button></>}
          </GameResult>
        )}
      </div>
    </GameStage>
  );
}
