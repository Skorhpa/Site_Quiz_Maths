import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import { pick, randInt } from './anglesData';
import { Flaps, alpha, boom, drawParticles, hash, reducedMotion, reveal, sprite, stepParticles, themeColors, type Particle } from './MiniGameKit';
import { GAUGE, LOCO, WAGON, carOffset } from './expressTrainSvg';

/**
 * Scène d'ouverture de « Parallèle Express » : l'élève règle l'angle du rail du bas, puis lance le train.
 * Les deux angles marqués sont correspondants. S'ils sont égaux, l'écart entre les rails ne change jamais et le train
 * arrive ; sinon l'écart change et il déraille, d'autant plus tôt que la différence est grande.
 *
 * Repère du monde (en px du dessin) : le point B du rail du bas est à x = 0, le milieu de la voie à y = 0.
 */

const HALF = GAUGE / 2;
const NOSE = 122;            // du centre de la locomotive à son nez
const START = -70;           // position du nez au départ
const DEPOT = -120;          // sortie du dépôt
const CARS = 3;
const TOLERANCE = 30;        // écart (en px) à partir duquel le train déraille
const M_PER_PX = 1.435 / GAUGE; // l'écart des rails français est de 1,435 m : la figure est à cette échelle
const GOAL_M = 100;
const GOAL = GOAL_M / M_PER_PX;
const SPREAD = 12;           // réglage possible : ± 12°

type Phase = 'idle' | 'running' | 'crashed' | 'won';
interface Body { x: number; y: number; r: number; vx: number; vy: number; w: number }
interface Sim {
  nose: number; v: number; cam: number; shake: number; bodies: Body[] | null; parts: Particle[]; t: number; burst: number; ended: boolean;
}

const freshSim = (): Sim => ({ nose: START, v: 0, cam: 0, shake: 0, bodies: null, parts: [], t: 0, burst: 0, ended: false });
const rad = (d: number) => (d * Math.PI) / 180;
const fr = (x: number, d: number) => x.toFixed(d).replace('.', ',');

/** Écart horizontal toléré avant déraillement, ou null si les rails sont parallèles. */
const crashAt = (diff: number) => (diff === 0 ? null : TOLERANCE / Math.abs(Math.tan(rad(diff))));

const newSetting = () => {
  const a1 = pick([randInt(62, 80), randInt(100, 116)]);
  return { a1, a2: a1 + pick([-9, -7, -5, 5, 7, 9]) };
};

const CAR_BOX = [-135, -70, 270, 140] as const;

export function ExpressStage({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const [{ a1, a2 }, setAngles] = useState(newSetting);
  const [phase, setPhase] = useState<Phase>('idle');
  const [metres, setMetres] = useState(0);
  const [view, setView] = useState({ w: 0, h: 0, cy: 0 });

  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const distRef = useRef<HTMLElement>(null);
  const gapRef = useRef<HTMLElement>(null);
  const sim = useRef<Sim>(freshSim());
  const live = useRef({ a1, a2, phase, view });
  live.current = { a1, a2, phase, view };

  const k = Math.max(0.62, Math.min(1.12, view.w / 1000));
  const homeCam = -Math.max(150, (view.w / k) * 0.3); // abscisse du bord gauche au repos
  const slope = Math.tan(rad(a1 - a2));               // pente du rail du bas

  // ── Taille du canvas ───────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const measure = () => {
      const s = stageRef.current, f = fieldRef.current;
      if (s && f) setView({ w: s.clientWidth, h: s.clientHeight, cy: f.offsetTop + f.offsetHeight / 2 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (stageRef.current) ro.observe(stageRef.current);
    return () => ro.disconnect();
  }, []);

  // ── Boucle de dessin ───────────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = view.w * dpr;
    canvas.height = view.h * dpr;
    const col = themeColors();
    const loco = sprite(LOCO, CAR_BOX), wagon = sprite(WAGON, CAR_BOX);
    const still = reducedMotion();
    let raf = 0, last = 0, visible = true;

    const step = (dt: number) => {
      const s = sim.current;
      const { a1: p, a2: q, phase: ph } = live.current;
      const sl = Math.tan(rad(p - q));
      const vw = view.w / k;
      s.t += dt;
      s.shake = Math.max(0, s.shake - dt * 16);
      s.parts = stepParticles(s.parts, dt);

      if (s.bodies) {
        for (const b of s.bodies) { b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.w * dt; const f = Math.exp(-2.6 * dt); b.vx *= f; b.vy *= f; b.w *= f; }
        s.v *= Math.exp(-2.6 * dt);
        s.nose += s.v * dt;
        if (s.v > 60 && Math.random() < 0.7) boom(s.parts, s.bodies[0]!.x + 60, s.bodies[0]!.y, 3, 260, [C.orange, C.pink, '#F0EDE8'], false);
        s.burst += dt;
        if (s.burst > 1.5 && !s.ended) { s.ended = true; setPhase('crashed'); }
      } else if (ph === 'running') {
        const left = GOAL - s.nose;
        s.v = left < 1300 ? Math.max(90, Math.min(s.v, 90 + left * 1.7)) : Math.min(2300, s.v + 950 * dt);
        s.nose += s.v * dt;
        const limit = crashAt(p - q);
        if (limit !== null && s.nose >= limit) {
          s.nose = limit;
          const v = Math.max(420, s.v), way = sl > 0 ? -1 : 1;
          s.bodies = Array.from({ length: CARS }, (_, i) => {
            const x = s.nose - NOSE - carOffset(i);
            const alt = i % 2 ? -1 : 1;
            return { x, y: x > 0 ? (-x * sl) / 2 : 0, r: -Math.atan(sl / 2), vx: v * (1 - i * 0.13), vy: way * alt * (190 - i * 50), w: way * alt * (2.1 - i * 0.5) };
          });
          s.v = v; s.shake = 16; s.burst = 0;
          boom(s.parts, s.nose, -s.nose * sl / 2, 130, 620, [C.orange, C.orange, C.pink, '#F0EDE8'], false);
          boom(s.parts, s.nose, -s.nose * sl / 2, 26, 170, ['#7A7F94'], true);
          setMetres(limit * M_PER_PX);
        } else if (s.nose >= GOAL) {
          s.nose = GOAL; s.v = 0; s.burst = 0; s.ended = true;
          setMetres(GOAL_M);
          setPhase('won');
        }
      } else if (ph === 'won') {
        s.burst -= dt;
        if (s.burst <= 0 && s.parts.length < 500) {
          s.burst = 0.42;
          boom(s.parts, s.cam + vw * (0.15 + Math.random() * 0.7), (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 110), 46, 330, [pick([C.green, C.orange, C.pink, C.blue, C.violet])], false);
        }
      }
      if (ph === 'idle') s.cam = homeCam;
      else s.cam = Math.max(homeCam, s.cam, s.nose - vw * 0.66);
      // après un déraillement, les compteurs restent bloqués à l'endroit où le train a quitté les rails
      const at = Math.max(0, s.bodies ? crashAt(p - q) ?? s.nose : s.nose), m = at * M_PER_PX;
      if (distRef.current) distRef.current.textContent = `${fr(m, s.bodies && m < 10 ? 1 : 0)} m`;
      if (gapRef.current) gapRef.current.textContent = `${fr((GAUGE - at * sl) * M_PER_PX, 2)} m`;
    };

    const draw = () => {
      const s = sim.current;
      const { a1: p, a2: q, phase: ph } = live.current;
      const sl = Math.tan(rad(p - q));
      const vw = view.w / k, top = -view.cy / k, bottom = (view.h - view.cy) / k;
      const x0 = s.cam - 40, x1 = s.cam + vw + 40;
      const fast = Math.min(1, s.v / 1700);
      const yLow = (x: number) => HALF - x * sl;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg;
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(C.green, col.night ? 0.07 : 0.2);
      ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(C.blue, col.night ? 0.09 : 0.06);
      ctx.fillRect(0, 0, view.w, view.h);

      const jx = s.shake ? (Math.random() - 0.5) * s.shake : 0, jy = s.shake ? (Math.random() - 0.5) * s.shake : 0;
      ctx.translate(jx, view.cy + jy);
      ctx.scale(k, k);
      ctx.translate(-s.cam, 0);

      // paysage vu du dessus : arbres, maisons éclairées, étangs
      const CELL = 74;
      for (let i = Math.floor((x0 - 60) / CELL); i <= x1 / CELL + 1; i++) {
        for (const side of [-1, 1]) {
          for (let row = 0; row < 4; row++) {
            const id = i * 13 + row * 5 + (side > 0 ? 7 : 0);
            const h = hash(id), y = side * (132 + row * 78 + hash(id + 1) * 34), x = i * CELL + hash(id + 2) * 40;
            if (y < top - 60 || y > bottom + 60) continue;
            if (h < 0.5) {
              const r = 13 + hash(id + 3) * 15;
              ctx.fillStyle = alpha('#1A1D27', col.night ? 0.35 : 0.12);
              ctx.beginPath(); ctx.arc(x + 5, y + 7, r, 0, 7); ctx.fill();
              ctx.fillStyle = alpha(C.green, col.night ? 0.2 : 0.5);
              ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
              ctx.fillStyle = alpha(C.mint, col.night ? 0.16 : 0.45);
              ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.28, r * 0.55, 0, 7); ctx.fill();
            } else if (h < 0.6) {
              if (col.night) {
                const g = ctx.createRadialGradient(x, y, 4, x, y, 58);
                g.addColorStop(0, alpha(C.orange, 0.3)); g.addColorStop(1, alpha(C.orange, 0));
                ctx.fillStyle = g; ctx.fillRect(x - 60, y - 60, 120, 120);
              }
              ctx.fillStyle = col.night ? col.surface2 : col.surface; ctx.fillRect(x - 21, y - 14, 42, 28);
              ctx.fillStyle = alpha(pick2(id), col.night ? 0.5 : 0.75); ctx.fillRect(x - 21, y - 14, 42, 14);
            } else if (h < 0.64) {
              ctx.fillStyle = alpha(C.sky, col.night ? 0.2 : 0.4);
              ctx.beginPath(); ctx.ellipse(x, y, 44, 21, 0.3, 0, 7); ctx.fill();
            }
          }
        }
      }

      // ballast et traverses
      ctx.fillStyle = alpha('#7A7F94', col.night ? 0.13 : 0.22);
      ctx.beginPath(); ctx.moveTo(x0, -HALF - 24); ctx.lineTo(x1, -HALF - 24); ctx.lineTo(x1, yLow(x1) + 24); ctx.lineTo(x0, yLow(x0) + 24); ctx.fill();
      ctx.lineWidth = 9;
      ctx.strokeStyle = alpha('#7A7F94', 0.42 * (1 - fast * 0.75));
      ctx.beginPath();
      for (let x = Math.floor(x0 / 30) * 30; x < x1; x += 30) { ctx.moveTo(x, -HALF - 13); ctx.lineTo(x, yLow(x) + 13); }
      ctx.stroke();

      // arrivée
      if (x1 > GOAL - 200) {
        for (let r = 0; r < 14; r++) for (let c = 0; c < 3; c++) {
          ctx.fillStyle = (r + c) % 2 ? '#1A1D27' : '#F0EDE8';
          ctx.fillRect(GOAL + 26 + c * 12, -HALF - 29 + r * 12, 12, 12);
        }
      }

      // rails
      const crashed = !!s.bodies;
      const railColor = ph === 'won' ? C.green : crashed ? '#F87171' : col.text;
      for (const [w, a] of [[9, 0.2], [3.4, 1]] as const) {
        ctx.lineWidth = w; ctx.globalAlpha = a; ctx.strokeStyle = railColor;
        ctx.beginPath(); ctx.moveTo(x0, -HALF); ctx.lineTo(x1, -HALF); ctx.moveTo(x0, yLow(x0)); ctx.lineTo(x1, yLow(x1)); ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // laser (la sécante) et les deux angles correspondants
      const seen = ph === 'idle' ? 1 : Math.max(0, 1 - (s.nose - START) / 320);
      if (seen > 0) {
        const t1 = rad(p), ax = GAUGE / Math.tan(t1), ux = Math.cos(t1), uy = -Math.sin(t1);
        ctx.globalAlpha = seen;
        const sector = (x: number, y: number, from: number, color: string, label: string) => {
          const mid = -(from + t1) / 2;
          ctx.fillStyle = alpha(color, 0.42); ctx.strokeStyle = color; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 42, -t1, -from); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.font = "500 21px 'DM Mono', monospace"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 6; ctx.strokeStyle = col.bg; ctx.fillStyle = color;
          const lx = x + Math.cos(mid) * 72, ly = y + Math.sin(mid) * 66;
          ctx.strokeText(label, lx, ly); ctx.fillStyle = col.night ? color : col.text; ctx.fillText(label, lx, ly);
        };
        sector(ax, -HALF, 0, C.sky, `${p}°`);
        sector(0, HALF, rad(p - q), C.pink, `${q}°`);
        const pulse = 0.75 + Math.sin(s.t * 5) * 0.25;
        for (const [w, a] of [[16, 0.16 * pulse], [7, 0.35 * pulse], [2.6, 1]] as const) {
          ctx.lineWidth = w; ctx.strokeStyle = alpha(C.orange, a);
          ctx.beginPath(); ctx.moveTo(-ux * 92, HALF - uy * 92); ctx.lineTo(ax + ux * 92, -HALF + uy * 92); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // train
      const cars: { x: number; y: number; r: number }[] = s.bodies ?? Array.from({ length: CARS }, (_, i) => {
        const x = s.nose - NOSE - carOffset(i);
        return { x, y: x > 0 ? (-x * sl) / 2 : 0, r: x > 0 ? -Math.atan(sl / 2) : 0 };
      });
      for (let i = cars.length - 1; i >= 0; i--) {
        const c = cars[i]!;
        ctx.save();
        ctx.translate(c.x, c.y); ctx.rotate(c.r);
        ctx.fillStyle = alpha('#1A1D27', 0.32); ctx.fillRect(-104, -36, 204, 92);
        if (i === 0 && !crashed) {
          const g = ctx.createLinearGradient(110, 0, 470, 0);
          g.addColorStop(0, alpha('#F0EDE8', col.night ? 0.42 : 0.5)); g.addColorStop(1, alpha('#F0EDE8', 0));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(108, -26); ctx.lineTo(470, -120); ctx.lineTo(470, 120); ctx.lineTo(108, 26); ctx.fill();
        }
        const img = i === 0 ? loco : wagon;
        if (img.complete && img.naturalWidth) ctx.drawImage(img, -135, -70, 270, 140);
        ctx.restore();
      }

      // dépôt d'où sort le train
      if (x0 < DEPOT) {
        ctx.fillStyle = alpha('#1A1D27', 0.4); ctx.fillRect(x0, -HALF - 40, DEPOT - x0 + 12, GAUGE + 96);
        ctx.fillStyle = '#1F2330'; ctx.fillRect(x0, -HALF - 44, DEPOT - x0, GAUGE + 88);
        ctx.strokeStyle = alpha('#F0EDE8', 0.12); ctx.lineWidth = 3; ctx.beginPath();
        for (let x = DEPOT - 22; x > x0; x -= 22) { ctx.moveTo(x, -HALF - 44); ctx.lineTo(x, HALF + 44); }
        ctx.stroke();
        ctx.fillStyle = C.orange; ctx.fillRect(DEPOT - 9, -HALF - 44, 9, GAUGE + 88);
      }

      // vitesse
      if (fast > 0.35 && !crashed) {
        ctx.strokeStyle = alpha('#F0EDE8', (fast - 0.35) * (col.night ? 0.3 : 0.7)); ctx.lineWidth = 2.5; ctx.beginPath();
        for (let i = 0; i < 26; i++) {
          const y = top + Math.random() * (bottom - top);
          if (Math.abs(y) < 74) continue;
          const x = s.cam + Math.random() * vw; ctx.moveTo(x, y); ctx.lineTo(x + 90 + 190 * fast, y);
        }
        ctx.stroke();
      }

      drawParticles(ctx, s.parts);
    };

    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - (last || now)) / 1000);
      last = now;
      if (visible) { step(dt); draw(); }
      raf = requestAnimationFrame(frame);
    };
    if (still) {
      // sans animation : une image fixe, redessinée quand le réglage change
      const paint = () => { step(0); draw(); };
      paint();
      loco.onload = paint; wagon.onload = paint;
      return;
    }
    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; last = 0; });
    io.observe(canvas);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [view, k, homeCam, ...(reducedMotion() ? [a1, a2, phase] : [0, 0, 0])]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Commandes ──────────────────────────────────────────────────────────────
  const tune = useCallback((v: number) => setAngles((s) => ({ ...s, a2: Math.max(s.a1 - SPREAD, Math.min(s.a1 + SPREAD, v)) })), []);

  const launch = () => {
    sim.current = { ...freshSim(), cam: homeCam };
    if (reducedMotion()) {
      const limit = crashAt(a1 - a2);
      setMetres(limit === null ? GOAL_M : limit * M_PER_PX);
      setPhase(limit === null ? 'won' : 'crashed');
      return;
    }
    setPhase('running');
  };
  const again = (fresh: boolean) => {
    sim.current = freshSim();
    if (fresh) setAngles(newSetting());
    setPhase('idle');
  };

  const knobX = Math.min(330, (view.w / k + homeCam) * 0.78);
  const dragKnob = (e: React.PointerEvent) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = stageRef.current!.getBoundingClientRect();
    const x = (e.clientX - box.left) / k + homeCam, y = (e.clientY - box.top - view.cy) / k;
    if (x < 60) return;
    tune(Math.round(a1 - (Math.atan2(HALF - y, x) * 180) / Math.PI));
  };

  const idle = phase === 'idle';
  const diff = Math.abs(a1 - a2);
  return (
    <section className="px-stage" ref={stageRef} aria-label="Le poste d'aiguillage">
      <canvas ref={canvasRef} className="px-canvas" aria-hidden="true" />
      <div className="px-stage-top">
        <button type="button" className="px-back" onClick={onBack}>← Retour</button>
        <h2 className="px-title"><Flaps text="PARALLÈLE" /> <Flaps text="EXPRESS" /></h2>
        <p className="px-pitch">
          <strong>Propriétés de parallélisme.</strong> Te voilà aiguilleur : tourne le rail du bas, puis lance le train d'essai.
          S'il tient {GOAL_M} mètres, tu as compris le chapitre.
        </p>
      </div>

      <div className="px-field" ref={fieldRef}>
        {idle && view.w > 0 && (
          <span
            className="px-knob" aria-hidden="true"
            style={{ left: (knobX - homeCam) * k, top: `calc(50% + ${(HALF - knobX * slope) * k}px)` }}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={dragKnob}
          >↕</span>
        )}
        <div className="px-hud" data-on={!idle}>
          <span>Distance <b ref={distRef}>0 m</b></span>
          <span>Écart des rails <b ref={gapRef}>1,44 m</b></span>
        </div>
        <div aria-live="polite">
          {(phase === 'crashed' || phase === 'won') && (
            <div className="px-result" ref={reveal} data-ok={phase === 'won'}>
              <Flaps text={phase === 'won' ? 'TERMINUS' : 'DÉRAILLÉ'} />
              {phase === 'won'
                ? <p><strong>{a1}° = {a2}°.</strong> Les angles correspondants sont égaux, donc les rails sont parallèles : leur écart n'a pas bougé d'un millimètre.</p>
                : <p><strong>{a1}° ≠ {a2}°.</strong> Le train a tenu {fr(metres, metres < 10 ? 1 : 0)} m. {diff === 1 ? 'Un seul degré de différence, et les rails ne sont déjà plus parallèles !' : 'Angles différents, donc rails non parallèles : leur écart change.'}</p>}
              <div className="px-result-actions">
                {phase === 'won'
                  ? <><button type="button" className="px-go" onClick={onStart}>Passer aux exercices ↓</button><button type="button" className="btn-secondary" onClick={() => again(true)}>Rejouer</button></>
                  : <button type="button" className="px-go" onClick={() => again(false)}>Corriger le réglage</button>}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="px-console">
        <div className="px-dial" style={{ '--pc': C.sky } as React.CSSProperties}>
          <span className="px-dial-label">Angle du haut</span>
          <Flaps text={`${a1}°`} />
        </div>
        <div className="px-dial px-dial-wide" style={{ '--pc': C.pink } as React.CSSProperties}>
          <span className="px-dial-label">Angle du bas, à régler</span>
          <span className="px-tuner">
            <span className="px-num" aria-hidden="true">{a2}°</span>
            <button type="button" className="px-step" disabled={!idle} onClick={() => tune(a2 - 1)} aria-label="Un degré de moins">−</button>
            <input
              type="range" min={a1 - SPREAD} max={a1 + SPREAD} value={a2} disabled={!idle}
              aria-label="Angle du bas, en degrés" onChange={(e) => tune(Number(e.target.value))}
            />
            <button type="button" className="px-step" disabled={!idle} onClick={() => tune(a2 + 1)} aria-label="Un degré de plus">+</button>
          </span>
        </div>
        <button type="button" className="px-launch" disabled={!idle} onClick={launch}>
          {phase === 'running' ? 'En route…' : 'Lancer le train'}
        </button>
      </div>
    </section>
  );
}

const ROOFS = [C.orange, C.pink, C.violet, C.rose];
/** Couleur de toit, stable pour une maison donnée. */
function pick2(id: number): string {
  return ROOFS[Math.floor(hash(id + 9) * ROOFS.length)]!;
}
