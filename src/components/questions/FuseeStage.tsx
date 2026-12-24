import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import { pick, randInt } from './anglesData';
import { Flaps, alpha, boom, drawParticles, hash, reducedMotion, reveal, sprite, stepParticles, themeColors, type Particle } from './MiniGameKit';

/**
 * « Virgule spatiale » (Nombres décimaux 6ᵉ, additionner et soustraire) : l'élève place le second nombre sous le
 * premier, la machine calcule colonne par colonne avec ce placement, et la fusée emporte exactement ce carburant.
 * Virgule sous virgule, elle rejoint la station ; sinon elle tombe en panne, la dépasse ou ne décolle pas.
 *
 * Repère du monde (en px du dessin) : le nez de la fusée est à x = 0 sur Terre, la station à x = STATION, et les
 * distances sont proportionnelles au carburant.
 */

const STATION = 5600;
const OVERSHOOT = 2600;      // on ne suit pas la fusée plus loin que cela après la station
const LIMB = -172;           // bord de la Terre, sous les tuyères
const EARTH_R = 300;
const MOON = { y: -46, r: 92 };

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

// ── Les nombres du jeu ────────────────────────────────────────────────────────
// Tout est calculé en dix-millièmes, donc avec des entiers : aucun arrondi.

const ONE = 10_000;
const TOP = 2, LOW = -4;     // colonnes de la grille : des centaines aux dix-millièmes
const REACH = 2;             // on peut décaler de 2 colonnes de chaque côté
const fmt = (n: number) => String(n / ONE).replace('.', ',');

type Op = '+' | '−';
interface Trip { op: Op; a: number; b: number; da: number; db: number }

/** Les deux nombres n'ont jamais autant de décimales : les caler à droite est toujours une erreur. */
function newTrip(op: Op): Trip {
  const [da, db] = pick([[1, 2], [2, 1]] as const);
  const digits = (d: number) => (d === 1 ? randInt(1, 9) * 1000 : (randInt(1, 9) * 10 + randInt(1, 9)) * 100);
  return { op, a: (op === '+' ? randInt(10, 15) : randInt(12, 19)) * ONE + digits(da), b: randInt(4, 7) * ONE + digits(db), da, db };
}

/** Ce que calcule la machine quand le second nombre est décalé de `s` colonnes vers la gauche. */
const compute = ({ op, a, b }: Trip, s: number) => {
  const read = Math.round(b * 10 ** s);
  return { read, result: op === '+' ? a + read : a - read };
};

/** Chiffres d'un nombre avec leur colonne (0 = unités, −1 = dixièmes…), jusqu'à `dec` décimales. */
const digitsOf = (n: number, dec: number) => {
  const int = String(Math.floor(n / ONE)), rest = String(n % ONE).padStart(4, '0').slice(0, dec);
  return [...int + rest].map((c, i) => ({ c, col: int.length - 1 - i }));
};
const COLUMN: Record<number, string> = { 2: 'centaines', 1: 'dizaines', [-1]: 'dixièmes', [-2]: 'centièmes' };

type Phase = 'idle' | 'filling' | 'running' | 'lost' | 'won';
interface Sim {
  x: number; v: number; cam: number; shake: number; parts: Particle[]; t: number; out: number; tilt: number; drift: number;
  lane: number; hit: boolean; spin: number; push: number; burst: number; flame: number;
}
const freshSim = (): Sim => ({ x: 0, v: 0, cam: NaN, shake: 0, parts: [], t: 0, out: 0, tilt: 0, drift: 0, lane: NaN, hit: false, spin: 0, push: 0, burst: 0, flame: 0 });

export function FuseeStage({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const [trip, setTrip] = useState(() => newTrip('+'));
  const [shift, setShift] = useState(trip.db - trip.da); // au départ : les nombres calés à droite, l'erreur classique
  const [phase, setPhase] = useState<Phase>('idle');
  const [view, setView] = useState({ w: 0, h: 0, top: 0, field: 0 });

  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const fuelRef = useRef<HTMLElement>(null);
  const markRef = useRef<HTMLSpanElement>(null);
  const sim = useRef<Sim>(freshSim());

  const { op, a, b, da, db } = trip;
  const target = compute(trip, 0).result;
  const { read, result } = compute(trip, shift);
  const span = Math.max(a, target);                       // longueur du trajet affiché sur la carte
  const live = useRef({ phase, result, target, a, span });
  live.current = { phase, result, target, a, span };

  const small = view.w < 720;
  const k = Math.max(0.6, Math.min(1.05, view.w / 1080));

  // ── Taille du canvas ───────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const measure = () => {
      const s = stageRef.current, f = fieldRef.current;
      if (s && f) setView({ w: s.clientWidth, h: s.clientHeight, top: f.offsetTop, field: f.offsetHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (stageRef.current) ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  // le temps de lire l'opération posée, puis décollage
  useEffect(() => {
    if (phase !== 'filling') return;
    const id = setTimeout(() => setPhase('running'), 1900);
    return () => clearTimeout(id);
  }, [phase]);

  // ── Boucle de dessin ───────────────────────────────────────────────────────
  const still = reducedMotion();
  useEffect(() => {
    if (!view.w) return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = view.w * dpr;
    canvas.height = view.h * dpr;
    const col = themeColors();
    const rocket = sprite(ROCKET, ROCKET_BOX), station = sprite(SPACE_STATION, SPACE_STATION_BOX);
    const vw = view.w / k;
    const homeCam = LIMB - (small ? 60 : 120);
    let raf = 0, last = 0, visible = true;

    const step = (dt: number) => {
      const s = sim.current;
      const { phase: ph, result: res, target: goal, span: all } = live.current;
      const end = (res / goal) * STATION, cap = STATION + OVERSHOOT, stop = Math.min(end, cap);
      const gone = end > cap; // beaucoup trop de carburant : elle sort de l'écran
      s.t += dt;
      s.shake = Math.max(0, s.shake - dt * 16);
      s.parts = stepParticles(s.parts, dt);
      s.flame = 0;

      if (ph === 'running' && res <= 0) {
        // réservoir vide : elle tousse et se couche
        s.out += dt;
        if (s.out < 1 && Math.random() < 0.5) boom(s.parts, LIMB, (Math.random() - 0.5) * 20, 2, 110, ['#7A7F94'], true);
        s.tilt = Math.min(1.25, Math.max(0, s.out - 0.5) ** 2 * 2.2);
        if (s.out > 1.9) setPhase('lost');
      } else if (ph === 'running' && s.x < stop) {
        const left = stop - s.x;
        const brakes = !gone && left < 1200;
        s.v = brakes ? Math.max(90, Math.min(s.v, 90 + left * 1.7)) : Math.min(2300, s.v + 950 * dt);
        s.flame = brakes ? 0.35 + (left / 1200) * 0.65 : 1;
        s.x = Math.min(stop, s.x + s.v * dt);
        if (s.x < 260) boom(s.parts, s.x - 175, (Math.random() - 0.5) * 30, 2, 150, ['#7A7F94'], true);
        if (res > goal && !s.hit && s.x >= STATION - 4) {
          s.hit = true; s.shake = 16;
          boom(s.parts, STATION + 20, 0, 120, 620, [C.orange, C.pink, C.sky, '#F0EDE8'], false);
        }
        if (s.x >= stop) {
          s.v = 0;
          if (res === goal) { setPhase('won'); s.burst = 0; }
          else if (!gone) boom(s.parts, s.x - 175, 0, 14, 120, ['#7A7F94'], true);
        }
      } else if (ph === 'running') {
        s.out += dt;
        if (s.out > 1.5) setPhase('lost');
      } else if (ph === 'won') {
        s.burst -= dt;
        if (s.burst <= 0 && s.parts.length < 500) {
          s.burst = 0.42;
          boom(s.parts, s.cam + vw * (0.15 + Math.random() * 0.7), (Math.random() < 0.5 ? -1 : 1) * (80 + Math.random() * 90), 46, 330, [pick([C.green, C.orange, C.pink, C.blue, C.violet])], false);
        }
      }
      // panne sèche en plein espace : elle dérive doucement
      if (res > 0 && s.x >= stop && res !== goal && !gone && (ph === 'running' || ph === 'lost')) {
        s.tilt += dt * 0.32; s.drift = Math.min(46, s.drift + dt * 14);
      }
      if (s.hit) { s.spin += dt * 3.1; s.push = Math.min(70, s.push + dt * 40); }

      const max = gone ? STATION - vw * 0.3 : Infinity;
      s.cam = ph === 'idle' || Number.isNaN(s.cam) ? homeCam : Math.min(max, Math.max(homeCam, s.cam, s.x - vw * 0.56));
      // sur téléphone, la fusée attend sous l'opération posée, puis remonte au milieu
      const lane = view.top + (small ? (ph === 'idle' || ph === 'filling' ? view.field - 62 : 138) : view.field * 0.58);
      s.lane = Number.isNaN(s.lane) || !dt ? lane : s.lane + (lane - s.lane) * Math.min(1, dt * 4);

      const burnt = res <= 0 ? 0 : Math.min(res, (s.x / STATION) * goal);
      if (fuelRef.current) fuelRef.current.textContent = `${((Math.max(0, res) - burnt) / ONE).toFixed(2).replace('.', ',')} t`;
      if (markRef.current) markRef.current.style.left = `${Math.min(100, (burnt / all) * 100)}%`;
    };

    const draw = () => {
      const s = sim.current;
      const { result: res, target: goal, a: first } = live.current;
      const top = -s.lane / k, bottom = (view.h - s.lane) / k;
      const x0 = s.cam - 40, x1 = s.cam + vw + 40;
      const fast = Math.min(1, s.v / 1700);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(C.violet, col.night ? 0.1 : 0.16); ctx.fillRect(0, 0, view.w, view.h);
      const jx = s.shake ? (Math.random() - 0.5) * s.shake : 0, jy = s.shake ? (Math.random() - 0.5) * s.shake : 0;
      ctx.translate(jx, s.lane + jy);
      ctx.scale(k, k);
      ctx.translate(-s.cam, 0);

      // étoiles sur deux plans, qui s'étirent avec la vitesse
      for (const [depth, cell, size] of [[0.72, 34, 1.5], [0.4, 52, 2.4]] as const) {
        const off = s.cam * depth;
        ctx.fillStyle = col.night ? alpha('#F0EDE8', 0.3 + (1 - depth) * 0.6) : alpha(C.violet, 0.4 + (1 - depth) * 0.5);
        for (let i = Math.floor((x0 - off) / cell) - 4; i <= (x1 - off) / cell + 1; i++) {
          const id = i * 3 + depth * 1000;
          const y = -420 + hash(id) * 840;
          if (y < top - 5 || y > bottom + 5) continue;
          const r = size * (0.6 + hash(id + 1) * 0.8);
          ctx.fillRect(i * cell + hash(id + 2) * cell + off, y, r + fast * 120 * (1 - depth), r);
        }
      }
      // planètes lointaines
      for (let i = Math.floor((x0 - s.cam * 0.6 - 200) / 900); i <= (x1 - s.cam * 0.6) / 900; i++) {
        const x = i * 900 + 520 + hash(i + 50) * 200 + s.cam * 0.6, up = hash(i + 51) < 0.5, y = (up ? -1 : 1) * (128 + hash(i + 52) * 40), r = 15 + hash(i + 53) * 19;
        const tint = [C.orange, C.pink, C.sky, C.green][Math.floor(hash(i + 54) * 4)]!;
        ctx.fillStyle = alpha(tint, col.night ? 0.55 : 0.75);
        ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        if (hash(i + 55) < 0.6) { ctx.strokeStyle = alpha(tint, 0.8); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r * 0.45, -0.35, 0, 7); ctx.stroke(); }
      }

      // Terre
      if (x0 < LIMB + 40) {
        const cx = LIMB - EARTH_R;
        ctx.fillStyle = alpha(C.sky, 0.16); ctx.beginPath(); ctx.arc(cx, 0, EARTH_R + 20, 0, 7); ctx.fill();
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, 0, EARTH_R, 0, 7); ctx.fillStyle = C.blue; ctx.fill(); ctx.clip();
        ctx.fillStyle = C.green;
        for (const [dx, dy, rx, ry, r] of [[228, -92, 78, 46, 0.7], [262, 66, 44, 74, 0.25], [170, 178, 60, 34, -0.5], [196, -6, 30, 22, 0]] as const) { ctx.beginPath(); ctx.ellipse(cx + dx, dy, rx, ry, r, 0, 7); ctx.fill(); }
        ctx.fillStyle = alpha('#1A1D27', 0.16); ctx.beginPath(); ctx.arc(cx - 34, 26, EARTH_R, 0, 7); ctx.rect(cx + 400, -400, -800, 800); ctx.fill('evenodd');
        ctx.restore();
        ctx.fillStyle = '#7A7F94'; ctx.fillRect(LIMB - 5, -46, 8, 92);
      }

      // Lune
      const moon = (first / goal) * STATION;
      if (moon > x0 - 120 && moon < x1 + 120) {
        ctx.fillStyle = col.night ? '#F0EDE8' : '#7A7F94'; ctx.globalAlpha = col.night ? 0.88 : 0.55;
        ctx.beginPath(); ctx.arc(moon, MOON.y, MOON.r, 0, 7); ctx.fill();
        ctx.globalAlpha = 1; ctx.fillStyle = alpha('#1A1D27', 0.16);
        for (const [dx, dy, r] of [[-38, -26, 19], [24, -44, 11], [36, 14, 23], [-14, 34, 13], [-54, 22, 8]] as const) { ctx.beginPath(); ctx.arc(moon + dx, MOON.y + dy, r, 0, 7); ctx.fill(); }
      }

      // station
      if (STATION < x1 + 60 && station.complete && station.naturalWidth) {
        ctx.save();
        ctx.translate(STATION + 100 + s.push, -s.push * 0.8); ctx.rotate(s.spin); ctx.translate(-100, 0);
        ctx.drawImage(station, ...SPACE_STATION_BOX);
        ctx.restore();
      }

      // fusée : elle pivote autour de son milieu dans l'espace, autour de ses ailerons au sol
      const pivot = res <= 0 ? -170 : -85;
      ctx.save();
      ctx.translate(s.x + pivot, s.drift + (s.x > 0 || still ? 0 : Math.sin(s.t * 2.2) * 1.6)); ctx.rotate(s.tilt); ctx.translate(-pivot, 0);
      if (s.flame > 0) {
        for (const [len, w, color] of [[150, 21, C.orange], [96, 14, '#F0EDE8'], [54, 8, C.sky]] as const) {
          const l = len * s.flame * (0.8 + Math.random() * 0.4);
          ctx.fillStyle = alpha(color, 0.85);
          ctx.beginPath(); ctx.moveTo(-164, -w); ctx.quadraticCurveTo(-164 - l * 0.6, -w * 0.9, -164 - l, 0); ctx.quadraticCurveTo(-164 - l * 0.6, w * 0.9, -164, w); ctx.fill();
        }
      }
      if (rocket.complete && rocket.naturalWidth) ctx.drawImage(rocket, ...ROCKET_BOX);
      ctx.restore();

      drawParticles(ctx, s.parts);
    };

    if (still) {
      // sans animation : une image fixe de la situation, redessinée à chaque changement
      const s = sim.current, over = result > target;
      if (phase === 'lost' || phase === 'won') {
        s.x = result <= 0 ? 0 : over ? STATION + 420 : (result / target) * STATION;
        s.tilt = result <= 0 ? 1.25 : phase === 'won' || over ? 0 : 0.5;
        s.cam = Math.max(homeCam, s.x - vw * 0.56);
      }
      const paint = () => { step(0); draw(); };
      paint();
      rocket.onload = paint; station.onload = paint;
      return;
    }
    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - (last || now)) / 1000);
      last = now;
      if (visible) { step(dt); draw(); }
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; last = 0; });
    io.observe(canvas);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [view, k, small, still, ...(still ? [phase, trip, shift] : [0, 0, 0])]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Commandes ──────────────────────────────────────────────────────────────
  const idle = phase === 'idle', over = phase === 'lost' || phase === 'won';
  const move = (s: number) => setShift(Math.max(-REACH, Math.min(REACH, s)));
  const launch = () => {
    sim.current = freshSim();
    setPhase(still ? (shift === 0 ? 'won' : 'lost') : 'filling');
    if (small) fieldRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); // le bouton est sous la scène
  };
  const again = (next?: Op) => {
    sim.current = freshSim();
    if (next) { const t = newTrip(next); setTrip(t); setShift(t.db - t.da); }
    setPhase('idle');
  };

  const drag = useRef({ x: 0, s: 0 });
  const dragNumber = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const cell = e.currentTarget.parentElement!.offsetWidth / (TOP - LOW + 2);
    move(Math.round(drag.current.s - (e.clientX - drag.current.x) / cell));
  };

  // ── Opération posée ────────────────────────────────────────────────────────
  const top = digitsOf(a, da), low = digitsOf(b, db), lowest = Math.min(-da, -db + shift);
  /** Zéros ajoutés par la machine pour remplir les colonnes vides. */
  const zeros = (cols: number[]) => {
    const from = Math.max(0, ...cols), to = Math.min(0, lowest);
    return Array.from({ length: from - to + 1 }, (_, i) => from - i).filter((c) => !cols.includes(c));
  };
  const at = (c: number) => ({ '--col': TOP - c + 1 } as React.CSSProperties);
  const calc = `${fmt(a)} ${op} ${fmt(b)}`;
  const unit = low[0]!.c, wrongBy = Math.abs(result - target);
  const placed = <>Dans {fmt(b)}, le chiffre des unités ({unit}) est placé sous les {COLUMN[shift]} : la machine a lu <strong>{fmt(read)}</strong>.</>;
  const verdict = result <= 0 ? 'AU SOL' : result < target ? 'EN PANNE' : 'TROP LOIN';

  const pct = (n: number) => `${(n / span) * 100}%`;
  return (
    <section className="px-stage vs-stage" ref={stageRef} aria-label="Le pas de tir">
      <canvas ref={canvasRef} className="px-canvas" aria-hidden="true" />
      <div className="px-stage-top">
        <button type="button" className="px-back" onClick={onBack}>← Retour</button>
        <h2 className="px-title"><Flaps text="VIRGULE" /> <Flaps text="SPATIALE" /></h2>
        <p className="px-pitch">
          {op === '+'
            ? <>Il faut <strong>{fmt(a)} t</strong> de carburant pour aller jusqu'à la Lune, puis <strong>{fmt(b)} t</strong> jusqu'à la station. </>
            : <>Il faut <strong>{fmt(a)} t</strong> de carburant pour aller jusqu'à la Lune. La station est plus près : <strong>{fmt(b)} t</strong> de moins. </>}
          Place bien les nombres : la fusée vole jusqu'à la dernière goutte !
        </p>
      </div>

      <div className="px-field" ref={fieldRef}>
        <div className="vs-map" role="img" aria-label={op === '+' ? `Trajet : Terre, Lune à ${fmt(a)} t, puis station ${fmt(b)} t plus loin` : `Trajet : Lune à ${fmt(a)} t de la Terre, station ${fmt(b)} t avant la Lune`}>
          <span className="vs-place" style={{ left: 0 }}>Terre</span>
          <span className="vs-place" style={{ left: pct(a) }}>Lune</span>
          <span className="vs-place vs-goal" style={{ left: pct(target) }}>Station</span>
          <span className="vs-leg" style={{ left: 0, width: pct(a), '--pc': C.sky } as React.CSSProperties}>{fmt(a)} t</span>
          <span className="vs-leg" data-low={op === '−'} style={{ left: pct(Math.min(a, target)), width: pct(b), '--pc': C.pink } as React.CSSProperties}>{op === '−' && '− '}{fmt(b)} t</span>
          <span className="vs-mark" ref={markRef} />
        </div>
        <div className="px-hud" data-on={phase === 'running' || over}><span>Carburant <b ref={fuelRef}>0 t</b></span></div>

        {(idle || phase === 'filling') && (
          <div className="vs-calc" data-state={phase} role="group" aria-label={`Opération posée : ${calc}`}>
            <span className="vs-laser" style={{ ...at(0), '--pc': C.sky } as React.CSSProperties} />
            <span className="vs-laser vs-laser-low" style={{ ...at(shift), '--pc': C.pink } as React.CSSProperties} />
            <span className="vs-row" aria-hidden="true">
              {top.map((d) => <span key={d.col} className="vs-digit" style={at(d.col)}>{d.c}</span>)}
              {!idle && zeros(top.map((d) => d.col)).map((c) => <span key={`z${c}`} className="vs-digit vs-zero" style={at(c)}>0</span>)}
              <span className="vs-comma" style={{ ...at(0), '--pc': C.sky } as React.CSSProperties}>,</span>
            </span>
            <span className="vs-row vs-low" aria-hidden="true">
              <span className="vs-op">{op}</span>
              {!idle && zeros(low.map((d) => d.col + shift)).map((c) => <span key={`z${c}`} className="vs-digit vs-zero" style={at(c)}>0</span>)}
              <span
                className="vs-slide" style={{ '--shift': shift } as React.CSSProperties} data-on={idle}
                onPointerDown={(e) => { if (!idle) return; drag.current = { x: e.clientX, s: shift }; e.currentTarget.setPointerCapture(e.pointerId); }}
                onPointerMove={dragNumber}
              >
                {low.map((d) => <span key={d.col} className="vs-digit" style={at(d.col)}>{d.c}</span>)}
                <span className="vs-comma" style={{ ...at(0), '--pc': C.pink } as React.CSSProperties}>,</span>
              </span>
            </span>
            <span className="vs-row vs-sum" aria-live="polite">
              {idle ? <span className="vs-hint">Glisse le nombre du bas ↔</span>
                : result <= 0 ? <span className="vs-hint">{fmt(a)} − {fmt(read)} : impossible !</span>
                  : (
                    <>
                      <span className="px-sr">{fmt(a)} {op} {fmt(read)} = {fmt(result)}</span>
                      {digitsOf(result, -lowest).map((d) => (
                        <span key={d.col} aria-hidden="true" className="vs-digit vs-res" style={{ ...at(d.col), animationDelay: `${(d.col - lowest) * 160}ms` }}>{d.c}</span>
                      ))}
                      <span aria-hidden="true" className="vs-comma" style={at(0)}>,</span>
                    </>
                  )}
            </span>
          </div>
        )}

        <div aria-live="polite">
          {over && (
            <div className="px-result" ref={reveal} data-ok={phase === 'won'} data-side={result <= 0 ? 'right' : undefined}>
              <Flaps text={phase === 'won' ? 'AMARRAGE' : verdict} />
              {phase === 'won'
                ? <p><strong>{calc} = {fmt(target)}.</strong> La virgule est sous la virgule : unités sous unités, dixièmes sous dixièmes. Juste ce qu'il fallait de carburant !</p>
                : (
                  <p>
                    {placed}{' '}
                    {result <= 0 ? <>On ne peut pas enlever {fmt(read)} à {fmt(a)} : la fusée ne décolle pas.</>
                      : result < target ? <>Il manque {fmt(wrongBy)} t de carburant.</>
                        : <>Avec {fmt(wrongBy)} t de trop, la fusée a dépassé la station.</>}
                  </p>
                )}
              <div className="px-result-actions">
                {phase === 'won'
                  ? <><button type="button" className="px-go" onClick={onStart}>Passer aux exercices ↓</button><button type="button" className="btn-secondary" onClick={() => again(op === '+' ? '−' : '+')}>{op === '+' ? 'Essayer une soustraction' : 'Essayer une addition'}</button></>
                  : <button type="button" className="px-go" onClick={() => again()}>Replacer les nombres</button>}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="px-console">
        <div className="px-dial" style={{ '--pc': C.sky } as React.CSSProperties}>
          <span className="px-dial-label">Carburant</span>
          <Flaps text={calc.replaceAll(' ', '')} />
        </div>
        <div className="px-dial px-dial-wide" style={{ '--pc': C.pink } as React.CSSProperties}>
          <span className="px-dial-label">Placer {fmt(b)} sous {fmt(a)}</span>
          <span className="px-tuner">
            <button type="button" className="px-step" disabled={!idle || shift === REACH} onClick={() => move(shift + 1)} aria-label="Une colonne vers la gauche">←</button>
            <input
              type="range" min={-REACH} max={REACH} value={-shift} disabled={!idle} aria-label={`Position de ${fmt(b)}`}
              aria-valuetext={`Le ${unit} est sous les ${shift === 0 ? 'unités' : COLUMN[shift]}`} onChange={(e) => move(-Number(e.target.value))}
            />
            <button type="button" className="px-step" disabled={!idle || shift === -REACH} onClick={() => move(shift - 1)} aria-label="Une colonne vers la droite">→</button>
          </span>
        </div>
        <button type="button" className="px-launch" disabled={!idle} onClick={launch}>
          {phase === 'filling' ? 'Calcul…' : phase === 'running' ? 'En vol…' : 'Décoller'}
        </button>
      </div>
    </section>
  );
}
