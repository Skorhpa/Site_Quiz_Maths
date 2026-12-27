import { useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import {
  Flaps, GameResult, GameStage, alpha, boom, clamp, confetti, drawParticles, drawPrize, drawStars, ease, hash, reducedMotion, setText, stepParticles, useScene, useStage,
  type Particle,
} from './MiniGameKit';
import { JUMPS, lamaSprite, ufoSprite } from './lamaKit';
import { LAMA_RANKS, LamaFinale } from './LamaFinale';
import { Adventure, BonusWon, Loot, type Bonus, type GameProps, type OpeningProps } from './MiniGameFinale';

/**
 * « Lama turbo » (Calcul littéral 5ᵉ, évaluer une expression) : la hauteur de la falaise est donnée par une formule, où x
 * est le nombre de ressorts du trampoline. L'élève calcule et règle la hauteur ; le lama saute exactement à cette
 * hauteur. Trop bas, il retombe ; trop haut, une soucoupe volante l'emporte. Trois sauts : ax + b, x² ± b, a(x + b),
 * puis un final (LamaFinale). Un saut réussi du premier coup donne un bonus.
 *
 * Repère du monde : 1 m = M px vers le haut, le trampoline est à x = 0 et à l'altitude 0.
 */

const M = 26;
const MAX = 99;
const EDGE = 118;            // bord de la falaise
const LAND = 214;            // le lama atterrit ici

const START = 10;
const newJumps = () => JUMPS.map((make) => {
  for (;;) { const j = make(); if (j.goal >= 13 && j.goal <= 62 && j.traps.every(([v]) => v !== j.goal)) return j; }
});

type Phase = 'idle' | 'running' | 'lost' | 'won';
interface Sim { t: number; clock: number; x: number; y: number; end: number; fell: boolean; parts: Particle[]; shake: number; slow: number; cx: number; lane: number; wait: number }
const freshSim = (): Sim => ({ t: 0, clock: 0, x: 0, y: 0, end: 0, fell: false, parts: [], shake: 0, slow: 0, cx: NaN, lane: NaN, wait: 0 });

const GEAR: Bonus[] = [
  { icon: '🪂', name: 'Parachute', power: 'une vie de plus pour le final' },
  { icon: '💨', name: 'Vent arrière', power: 'la soucoupe avance moins vite' },
  { icon: '🚀', name: 'Fusée', power: 'deux nuages d’un coup toutes les 3 réussites, au lieu de 5' },
];

export const LamaStage = (props: GameProps) => <Adventure game="lama" Opening={LamaCliffs} Finale={LamaFinale} {...props} />;

function LamaCliffs({ best, onFinale, onBack, onStart }: OpeningProps) {
  const [jumps] = useState(newJumps);
  const [turn, setTurn] = useState(0);
  const [height, setHeight] = useState(START);
  const [phase, setPhase] = useState<Phase>('idle');
  /** Falaises ratées au moins une fois : plus de bonus. */
  const [fallen, setFallen] = useState<boolean[]>([]);
  const stage = useStage();
  const { view } = stage;
  const altRef = useRef<HTMLElement>(null);
  const sim = useRef<Sim>(freshSim());

  const jump = jumps[turn]!, { goal, x } = jump;
  const k = clamp(view.w / 1080, 0.6, 1.05), small = view.w < 720;
  const still = reducedMotion();
  const live = useRef({ phase, turn, height, goal, springs: x, prize: true });
  live.current = { phase, turn, height, goal, springs: x, prize: !fallen[turn] };

  useScene(stage, (ctx, dpr, col) => {
    const lama = lamaSprite(), ufo = ufoSprite();

    const step = (raw: number) => {
      sim.current.slow = Math.max(0, sim.current.slow - raw);
      const dt = sim.current.slow > 0 ? raw * 0.3 : raw; // bref ralenti au sommet du saut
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
          if (s.end === 0) s.slow = 0.3;
          s.end += dt;
          if (h === g) {
            const v = clamp(s.end / 0.55);
            if (v === 1 && s.end - dt < 0.55) { boom(s.parts, LAND, -top, 14, 150, ['#7A7F94'], true); if (live.current.prize) boom(s.parts, LAND, -top - 90, 40, 260, [C.orange, '#F0EDE8'], false); }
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
      setText(altRef.current, `${Math.round(clamp(s.clock ? (h < g && s.end ? h : s.y / M) : still && ph !== 'idle' ? h : 0, 0, h))} m`);
    };

    const draw = () => {
      const s = sim.current, { phase: ph, turn: n, height: h, goal: g, springs, prize } = live.current;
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

      if (prize && ph !== 'won' && !(h === g && s.end > 0.55)) drawPrize(ctx, GEAR[n]!.icon, LAND, -cliff - 92, still ? 0 : s.t);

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
        ctx.save(); ctx.translate(ux, y); ufo.draw(ctx); ctx.restore();
      }
      if (lift < 1) {
        const flat = s.fell ? 1 : 0, sit = ph === 'idle' ? load : 0;
        ctx.save(); ctx.translate(s.x, -(taken ? h * M : s.y) + sit - lift * 130 - (ph === 'idle' || flat ? 3 : 0));
        ctx.scale((1 + flat * 0.28) * (1 - lift * 0.75), (1 - flat * 0.5) * (1 - lift * 0.75));
        if (taken || (ph === 'running' && !s.end)) { ctx.translate(0, -55); ctx.rotate(taken ? lift * 5 : Math.sin(s.clock * 5) * 0.1); ctx.translate(0, 55); }
        lama.draw(ctx); ctx.restore();
      }
      if (s.fell && ph !== 'idle') drawStars(ctx, 34, -78, s.t);
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [lama.img, ufo.img] };
  }, [phase, turn, jumps, height]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const idle = phase === 'idle', over = phase === 'lost' || phase === 'won', last = turn === jumps.length - 1;
  const set = (n: number) => setHeight(clamp(n, 1, MAX));
  const go = () => {
    sim.current = { ...freshSim(), cx: sim.current.cx, lane: sim.current.lane };
    if (height !== goal) setFallen(jumps.map((_, i) => !!fallen[i] || i === turn));
    setPhase(still ? (height === goal ? 'won' : 'lost') : 'running');
    if (small) stage.fieldRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); // le bouton est sous la scène
  };
  const load = (n: number) => {
    sim.current = freshSim();
    setTurn(n); setHeight(START); setPhase('idle');
  };

  const trap = jump.traps.find(([v]) => v === height)?.[1];
  return (
    <GameStage
      stage={stage} name="mn-stage lm-stage" label="Le lama au trampoline" words={['LAMA', 'TURBO']} onBack={onBack}
      pitch={<>Ce lama rêve de sommets ! <strong>Calcule la hauteur</strong> de la falaise avec la formule, règle le trampoline et saute. Réussis du premier coup pour gagner un bonus, utile au final.</>}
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
          <Loot bonuses={GEAR} fallen={fallen} done={turn} ranks={LAMA_RANKS} best={best} />
        </div>
      )}
      {best > 0 && idle && turn === 0 && <button type="button" className="btn-secondary gf-skip" onClick={() => onFinale([false, false, false])}>Aller droit au final, sans bonus</button>}
      <div aria-live="polite">
        {over && (
          <GameResult
            ok={phase === 'won'} title={phase === 'won' ? 'BIEN SAUTÉ' : height < goal ? 'TROP COURT' : 'ENLEVÉ'}
            text={phase === 'won'
              ? <><strong>h = {jump.work}.</strong> {jump.tip}{!fallen[turn] && <BonusWon bonus={GEAR[turn]!} />}</>
              : <>À {height} m, c'est {height < goal ? 'trop bas' : 'trop haut'}. {trap ?? <>{jump.tip} Remplace x par {x} : <strong>h = {jump.swap}</strong>.</>}</>}
          >
            {phase === 'lost' ? <button type="button" className="px-go" onClick={() => load(turn)}>Refaire le calcul</button>
              : !last ? <button type="button" className="px-go" onClick={() => load(turn + 1)}>Falaise suivante →</button>
                : <><button type="button" className="px-go" onClick={() => onFinale(jumps.map((_, i) => !fallen[i]))}>Cap sur la Lune →</button><button type="button" className="btn-secondary" onClick={onStart}>Aller aux exercices ↓</button></>}
          </GameResult>
        )}
      </div>
    </GameStage>
  );
}
