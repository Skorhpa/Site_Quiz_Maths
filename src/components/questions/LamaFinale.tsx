import { useRef } from 'react';
import { C } from './ProportionnaliteVividKit';
import {
  GameStage, alpha, boom, clamp, confetti, drawParticles, drawStars, ease, hash, reducedMotion, stepParticles, useScene, useStage,
  type Particle,
} from './MiniGameKit';
import { FinaleDesk, FinaleHud, FinaleResult, useFinale, type FinaleProps } from './MiniGameFinale';
import { cloudSprites, lamaSprite, newClimb, ufoSprite, type Climb } from './lamaKit';

/**
 * Final de « Lama turbo » : grimper jusqu'à la Lune, de nuage en nuage. Une formule et la valeur de x sont données ; un
 * seul des trois nuages porte le bon résultat, les autres (des erreurs classiques) sont en brume et laissent tomber le
 * lama. Pendant ce temps, une soucoupe approche : si elle arrive avant le saut, elle emporte le lama.
 *
 * Repère du monde : l'étage n est à la hauteur n × STEP ; le lama se tient sur un nuage centré en bx.
 */

const GOAL = 12;             // nuages à grimper
const STEP = 200;            // hauteur entre deux nuages
const MOON = GOAL * STEP + 330; // sol de la Lune
const TIMES = [13, 12, 11] as const; // secondes avant l'arrivée de la soucoupe
const BEAM = 172;            // hauteur de la soucoupe au-dessus du lama qu'elle enlève
export const LAMA_RANKS = ['du pré', 'des collines', 'des sommets', 'des nuages', 'du ciel', 'de la Lune', 'des étoiles'].map((of) => `Lama ${of}`);

type Mode = 'rest' | 'wait' | 'leap' | 'boost' | 'fall' | 'flat' | 'taken' | 'moon';
/** x, y : le lama ; n, bx : son nuage ; hunt : approche de la soucoupe, de 0 à 1. */
interface Sim { t: number; m: number; mode: Mode; x: number; y: number; n: number; bx: number; pick: number; hunt: number; ux: number; uy: number; parts: Particle[]; shake: number; slow: number; cx: number; cy: number; at: number; wait: number }
const freshSim = (): Sim => ({ t: 0, m: 0, mode: 'rest', x: 0, y: 0, n: 0, bx: 0, pick: 1, hunt: 0, ux: NaN, uy: 0, parts: [], shake: 0, slow: 0, cx: 0, cy: 0, at: NaN, wait: 0 });

export function LamaFinale({ bonuses, onWin, onBack, onStart, onReplay }: FinaleProps) {
  const stage = useStage();
  const { view } = stage;
  const sim = useRef<Sim>(freshSim());
  const small = view.w < 720, still = reducedMotion();
  const run = useFinale<Climb>(stage, {
    goal: GOAL, bonuses, make: newClimb, id: (q) => `${q.formula} ${q.x}`, lesson: (q) => `Pour x = ${q.x}, ${q.formula} = ${q.work}`, onWin, double: 'La fusée t’emmène un nuage plus haut !',
    right: (q, move) => Number(move) === q.goal,
    keys: { ArrowLeft: (q) => String(q.choices[0]), ArrowUp: (q) => String(q.choices[1]), ArrowRight: (q) => String(q.choices[2]) },
    onPlay: (reset) => {
      const s = sim.current;
      if (reset) sim.current = { ...freshSim(), at: s.at };
      else Object.assign(s, { mode: 'rest', m: 0, x: s.bx, y: s.n * STEP, hunt: 0 });
    },
  });
  const { phase, left, lives, shown } = run;

  // ── Scène ──────────────────────────────────────────────────────────────────
  useScene(stage, (ctx, dpr, col) => {
    const lama = lamaSprite(), ufo = ufoSprite(), clouds = cloudSprites();
    const lane = view.top + view.field * 0.88, k = clamp(view.w / 1080, 0.6, 1.05), half = view.w / k / 2;
    const side = Math.min(265, half - 84); // écart entre deux nuages

    // montagnes, peintes une fois : elles s'enfoncent quand le lama grimpe
    const hills = document.createElement('canvas'), res = Math.min(dpr, 1.5);
    hills.width = Math.ceil(view.w * res); hills.height = Math.ceil(260 * k * res);
    const h = hills.getContext('2d')!;
    h.scale(res, res);
    for (const [layer, tall, tint] of [[0, 230, 0.28], [1, 130, 0.42]] as const) {
      const w = 150 * k;
      h.fillStyle = alpha(layer ? C.blue : C.violet, tint); h.beginPath(); h.moveTo(-20, 260 * k);
      for (let i = 0; i * w < view.w + w; i++) { h.lineTo(i * w, (260 - tall * 0.3) * k); h.lineTo((i + 0.5) * w, (260 - tall * (0.6 + hash(i + layer * 30) * 0.5)) * k); }
      h.lineTo(view.w + 20, 260 * k); h.fill();
    }

    const step = (raw: number) => {
      const s = sim.current, now = run.live.current, { phase: ph } = now, q = now.q.current;
      s.slow = Math.max(0, s.slow - raw);
      const dt = s.slow > 0 ? raw * 0.3 : raw;
      s.t += dt; s.m += dt;
      s.shake = Math.max(0, s.shake - raw * 22);
      s.parts = stepParticles(s.parts, dt);
      const go = (mode: Mode) => { s.mode = mode; s.m = 0; };
      const base = s.n * STEP, from = (s.n % 2 ? -1 : 1) * (half - 70);
      const over = ph === 'slip' || ph === 'ko' || ph === 'won';

      if (still) {
        s.n = GOAL - now.left; s.bx = s.x = 0; s.y = ph === 'won' ? MOON : s.n * STEP; s.hunt = 0;
        s.mode = ph === 'won' ? 'moon' : ph === 'play' ? 'wait' : over ? 'flat' : 'rest'; s.m = 1;
      } else if (ph === 'won') {
        s.y = MOON + Math.abs(Math.sin(s.t * 3)) * 34;
        s.wait = confetti(s.parts, s.wait - dt, s.x + (Math.random() - 0.5) * 520, -MOON - 130 - Math.random() * 110);
      } else if (ph === 'play') {
        if (s.mode === 'rest') { if (s.m > 0.3) { now.next(); s.hunt = 0; go('wait'); } }
        else if (s.mode === 'wait') {
          const move = now.move.current;
          if (move !== null && q) { s.pick = q.choices.indexOf(Number(move)); boom(s.parts, s.bx, -base, 12, 150, ['#F0EDE8'], true); go('leap'); }
          else { s.hunt += dt / (TIMES[now.level]! * now.ease); if (s.hunt >= 1) go('taken'); }
        } else if (s.mode === 'leap') {
          const u = clamp(s.m / 0.6), to = s.bx + (s.pick - 1) * side;
          s.x = s.bx + (to - s.bx) * u; s.y = base + STEP * u + 4 * u * (1 - u) * 45;
          if (u === 1) {
            if (q && Number(now.move.current) === q.goal) {
              const { left: rest, twin } = now.hit();
              s.bx = to; s.n++; s.shake = 6;
              boom(s.parts, to, -s.n * STEP, 34, 330, [C.mint, C.orange, '#F0EDE8'], false);
              if (twin || !rest) boom(s.parts, to, -s.n * STEP, 14, 190, ['#7A7F94'], true);
              go(!rest ? 'moon' : twin ? 'boost' : 'rest');
            } else { s.slow = 0.28; boom(s.parts, to, -s.y + 20, 26, 170, ['#F0EDE8', C.violet], true); go('fall'); }
          }
        } else if (s.mode === 'boost') { // la fusée : un nuage de plus
          const goal = GOAL - now.left, u = ease(s.m / 0.6);
          s.y = (goal - 1 + u) * STEP;
          boom(s.parts, s.x, -s.y + 10, 2, 120, [C.orange, C.pink], false);
          if (s.m > 0.6) { s.n = goal; s.y = goal * STEP; go('rest'); }
        } else if (s.mode === 'fall') {
          const u = clamp(s.m / 0.62), to = s.bx + (s.pick - 1) * side;
          s.x = to + (s.bx - to) * u; s.y = base + STEP * (1 - u * u);
          if (u === 1) { s.y = base; s.shake = 16; boom(s.parts, s.bx, -base, 24, 230, ['#F0EDE8'], true); boom(s.parts, s.bx, -base - 20, 26, 320, [C.orange, '#F0EDE8'], false); go('flat'); }
        } else if (s.mode === 'flat') { if (s.m > 0.7) now.slip(); }
        else if (s.mode === 'taken') { s.y = base + ease((s.m - 0.5) / 0.9) * 90; if (s.m > 1.6) now.slip(); }
        else if (s.mode === 'moon') {
          const u = clamp(s.m / 1.5);
          s.y = GOAL * STEP + (MOON - GOAL * STEP) * u + 4 * u * (1 - u) * 90;
          if (u < 0.6) boom(s.parts, s.x, -s.y + 10, 2, 130, [C.orange, C.pink], false);
          if (u === 1) { boom(s.parts, s.x, -MOON, 20, 200, ['#7A7F94'], true); now.finish(); }
        }
      }

      // soucoupe : elle glisse vers le lama, puis se place au-dessus de lui
      const grab = s.mode === 'taken', tx = grab ? s.bx : s.bx + from + (Math.sign(from) * 62 - from) * s.hunt, ty = base + (grab ? BEAM : 62);
      const glide = (a: number, b: number, speed: number) => (Number.isNaN(a) || still ? b : a + (b - a) * Math.min(1, raw * speed));
      s.ux = glide(s.ux, tx, 6); s.uy = glide(s.uy, ty, 7);
      const chase = s.mode === 'boost' || s.mode === 'moon' || ph === 'won';
      s.cx = glide(s.cx, s.bx, 5); s.cy = glide(s.cy, s.mode === 'moon' || ph === 'won' ? s.y - 60 * clamp((s.y - GOAL * STEP) / 300) : chase ? s.y : base, chase ? 12 : 6);
      s.at = glide(s.at, view.w * (!small && over ? 0.69 : 0.5), 5);
    };

    const draw = () => {
      const s = sim.current, { phase: ph, q: { current: q } } = run.live.current, high = clamp(s.cy / MOON);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(C.sky, (col.night ? 0.2 : 0.45) * (1 - high)); ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(C.violet, high * (col.night ? 0.16 : 0.45)); ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = '#F0EDE8';
      if (col.night || high > 0.4) for (let i = 0; i < 60; i++) { ctx.globalAlpha = (0.2 + hash(i) * 0.5) * clamp(0.4 + high); ctx.fillRect((hash(i + 1) * view.w + view.w - s.cx * 0.03) % view.w, (hash(i + 2) * view.h + s.cy * 0.08) % view.h, 2.5, 2.5); }
      ctx.globalAlpha = 1;
      const sink = s.cy * k * 0.3;
      if (sink < 340 * k) ctx.drawImage(hills, 0, lane - 215 * k + sink, view.w, 260 * k);

      ctx.translate(s.at + (Math.random() - 0.5) * s.shake, lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k); ctx.translate(-s.cx, s.cy);
      // la Lune, au bout du voyage
      if (s.cy > MOON - 1100) {
        ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.arc(s.bx, -MOON + 640, 640, 0, 7); ctx.fill();
        ctx.fillStyle = alpha('#7A7F94', 0.35);
        for (const [x, y, r] of [[-190, 80, 34], [120, 60, 24], [-60, 150, 40], [260, 130, 36], [-330, 170, 30]] as const) { ctx.beginPath(); ctx.ellipse(s.bx + x, -MOON + y, r, r * 0.45, 0, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#7A7F94'; ctx.fillRect(s.bx + 108, -MOON - 92, 5, 100);
        ctx.fillStyle = C.pink; ctx.beginPath(); ctx.moveTo(s.bx + 113, -MOON - 92); ctx.lineTo(s.bx + 172, -MOON - 74); ctx.lineTo(s.bx + 113, -MOON - 54); ctx.fill();
      }

      const base = s.n * STEP, cloud = (x: number, y: number, good: boolean, scale = 1) => { ctx.save(); ctx.translate(x, -y + 50); ctx.scale(scale, scale); (good ? clouds.good : clouds.plain).draw(ctx); ctx.restore(); };
      cloud(s.bx, base, s.n > 0 && s.mode !== 'fall');
      if (s.mode === 'boost') cloud(s.bx, (GOAL - run.live.current.left) * STEP, true);
      // les trois nuages au choix
      if (q && ph !== 'intro' && ph !== 'won' && (s.mode === 'wait' || s.mode === 'leap' || s.mode === 'fall' || s.mode === 'flat' || s.mode === 'taken')) {
        const pop = s.mode === 'wait' && !still ? ease(s.m / 0.25) : 1, told = ph === 'slip' || ph === 'ko';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = "500 34px 'DM Mono', monospace";
        q.choices.forEach((v, i) => {
          const gone = v !== q.goal && String(v) === run.live.current.move.current && s.mode !== 'leap', x = s.bx + (i - 1) * side, y = base + STEP + (still ? 0 : Math.sin(s.t * 2 + i * 2) * 3);
          ctx.globalAlpha = gone ? 0.25 : 1;
          cloud(x, y, told && v === q.goal, pop);
          ctx.fillStyle = '#0F1117'; if (pop > 0.6) ctx.fillText(String(v), x, -y + 24);
          ctx.globalAlpha = 1;
        });
      }

      // soucoupe
      if (ph !== 'intro' && s.mode !== 'boost' && s.mode !== 'moon' && ph !== 'won') {
        const y = -s.uy + (still ? 0 : Math.sin(s.t * 4) * 4);
        if (s.mode === 'taken' && s.m > 0.3) { ctx.fillStyle = alpha(C.magenta, 0.4); ctx.beginPath(); ctx.moveTo(s.ux - 18, y + 26); ctx.lineTo(s.ux + 18, y + 26); ctx.lineTo(s.ux + 74, -base + 8); ctx.lineTo(s.ux - 74, -base + 8); ctx.fill(); }
        ctx.save(); ctx.translate(s.ux, y); ctx.scale(0.72, 0.72); ctx.rotate(s.mode === 'wait' && !still ? -Math.sign(s.ux - s.bx) * 0.08 : 0); ufo.draw(ctx); ctx.restore();
      }

      // le lama
      const flat = s.mode === 'flat' && ph !== 'won', air = s.mode === 'leap' || s.mode === 'fall' || s.mode === 'moon', spin = still || ph === 'won' ? 0 : s.mode === 'fall' ? s.m * 7 : s.mode === 'taken' ? ease((s.m - 0.5) / 0.9) * 1.2 : air ? Math.sin(s.m * 6) * 0.12 : 0;
      const bob = s.mode === 'wait' && !still ? Math.abs(Math.sin(s.t * 4)) * 4 : 0;
      ctx.save(); ctx.translate(s.x, -s.y - bob + 4); ctx.scale(flat ? 1.28 : 1, flat ? 0.5 : 1); ctx.translate(0, -55); ctx.rotate(spin); ctx.translate(0, 55);
      if (s.mode === 'boost' || (s.mode === 'moon' && ph === 'play')) { ctx.fillStyle = C.rose; ctx.beginPath(); ctx.roundRect(-20, -34, 40, 44, 12); ctx.fill(); ctx.fillStyle = C.orange; ctx.beginPath(); ctx.moveTo(-14, 10); ctx.lineTo(14, 10); ctx.lineTo(0, 46 + Math.random() * 22); ctx.fill(); }
      lama.draw(ctx); ctx.restore();
      if (flat) drawStars(ctx, s.x + 34, -s.y - 78, s.t);
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [lama.img, ufo.img, clouds.plain.img, clouds.good.img] };
  }, [phase, left, lives, shown]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const failed = run.q.current, trap = failed?.traps.find(([v]) => String(v) === run.moved)?.[1];
  return (
    <GameStage
      stage={stage} name="lm-stage gf-stage" label="Le lama grimpe jusqu'à la Lune" words={['CAP', 'LUNE']} onBack={onBack}
      pitch={<>Grimpe jusqu'à la Lune ! <strong>Calcule la formule</strong> et saute sur le nuage qui porte le bon résultat : les autres sont en brume. Fais vite, la soucoupe approche. Une erreur coûte une vie.</>}
      desk={
        <FinaleDesk
          run={run} start="Décoller" group="Résultat de la formule" ask={shown ? `${shown.formula} avec x = ${shown.x}` : ''}
          moves={(shown?.choices ?? [0, 0, 0]).map((v, i) => ({ id: String(v), label: shown ? String(v) : '…', key: '←↑→'[i]!, color: [C.orange, C.pink, C.sky][i]! }))}
        />
      }
    >
      <FinaleHud run={run} label={left === 0 ? 'La Lune !' : `Lune à ${left} ${left > 1 ? 'nuages' : 'nuage'}`} value={GOAL - left} max={GOAL} />
      <FinaleResult
        run={run} ranks={LAMA_RANKS} onStart={onStart} onReplay={onReplay} title={run.moved ? 'BRUME' : 'ENLEVÉ'}
        text={failed && <>{run.moved ? trap ?? failed.tip : failed.tip} Pour x = {failed.x} : <strong>{failed.formula} = {failed.work}</strong>.</>}
      />
    </GameStage>
  );
}
