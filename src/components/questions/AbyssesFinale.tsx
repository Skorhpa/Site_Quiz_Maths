import { useRef } from 'react';
import { C } from './ProportionnaliteVividKit';
import { GameStage, alpha, boom, clamp, confetti, drawParticles, ease, hash, reducedMotion, useScene, useStage } from './MiniGameKit';
import { FinaleDesk, FinaleHud, FinaleResult, glide, newBeat, tick, useFinale, type Beat, type FinaleProps } from './MiniGameFinale';
import { RULE, drawKraken, lineText, newNet, opText, rightOp, solve, subSprite, type Line } from './abyssesKit';

/**
 * Final d'« Opération abysses » : remonter à la surface, le kraken aux trousses. Des filets barrent la route ; chacun
 * tient par des nœuds, un par opération du calcul. Seul le nœud de l'opération à effectuer en premier cède sous la
 * torpille. Une erreur ou trop d'attente, et le kraken attrape le sous-marin.
 *
 * Repère du monde : le sous-marin attend à la hauteur n × STEP, sous le filet n, placé NET plus haut.
 */

const GOAL = 10;             // filets à couper
const STEP = 330;            // hauteur entre deux filets
const NET = 120;
const TOP = GOAL * STEP + 190; // surface de l'eau
const TIMES = [12, 12, 13] as const; // secondes avant l'arrivée du kraken
export const ABYSSES_RANKS = ['Matelot', 'Plongeur', 'Pilote', 'Navigateur', 'Capitaine', 'Commandant', 'Légende des abysses'];
const TINTS = [C.orange, C.pink, C.sky];

type Mode = 'rest' | 'wait' | 'shoot' | 'rise' | 'caught' | 'surface';
/** y : hauteur du sous-marin ; n : filet au-dessus de lui ; to : filet visé en remontant ; hunt : approche du kraken. */
interface Sim extends Beat { mode: Mode; y: number; n: number; to: number; hunt: number; gap: number; cy: number; at: number }
const LOW = 270;             // le kraken, au plus loin sous le sous-marin
const freshSim = (): Sim => ({ ...newBeat(), mode: 'rest', y: 0, n: 0, to: 0, hunt: 0, gap: LOW, cy: 0, at: NaN });

export function AbyssesFinale({ bonuses, onWin, onReplay, onBack, onStart }: FinaleProps) {
  const stage = useStage(), { view } = stage;
  const sim = useRef<Sim>(freshSim());
  const small = view.w < 720, still = reducedMotion();
  const first = (q: Line) => opText(q, rightOp(q).j);
  const run = useFinale<Line>(stage, {
    goal: GOAL, bonuses, make: newNet, id: lineText, lesson: (q) => `Dans ${lineText(q)}, on commence par ${first(q)}`, onWin, double: 'Le dauphin t’aide à passer deux filets !',
    right: (q, move) => Number(move) === rightOp(q).j,
    keys: { ArrowLeft: () => '0', ArrowUp: (q) => (q.ops.length > 2 ? '1' : ''), ArrowRight: (q) => String(q.ops.length - 1) },
    onPlay: (reset) => { const s = sim.current; if (reset) sim.current = { ...freshSim(), at: s.at }; else Object.assign(s, { mode: 'rest', m: 0, hunt: 0, y: s.n * STEP }); },
  });
  const { phase, left, lives, shown } = run;

  // ── Scène ──────────────────────────────────────────────────────────────────
  useScene(stage, (ctx, dpr, col) => {
    const sub = subSprite();
    const k = clamp(view.w / 1080, 0.6, 1.05), half = view.w / k / 2, lane = view.top + view.field * (small ? 0.62 : 0.68);
    const knot = (i: number, count: number) => (i - (count - 1) / 2) * Math.min(230, (half * 2 - 130) / 2);

    const step = (raw: number) => {
      const s = sim.current, now = run.live.current, { phase: ph } = now, q = now.q.current;
      const dt = tick(s, raw), go = (mode: Mode) => { s.mode = mode; s.m = 0; };
      const over = ph === 'slip' || ph === 'ko' || ph === 'won';
      for (const p of s.parts) if (p.smoke) p.vy -= 260 * dt; // les bulles remontent

      if (still) {
        s.n = GOAL - now.left; s.y = ph === 'won' ? TOP : s.n * STEP; s.m = 1; s.hunt = 0.4;
        s.mode = ph === 'won' ? 'surface' : over ? 'caught' : ph === 'play' ? 'wait' : 'rest';
      } else if (ph === 'won') {
        s.y = TOP + Math.sin(s.t * 2) * 5;
        s.wait = confetti(s.parts, s.wait - dt, (Math.random() - 0.5) * half * 1.5, -TOP - 70 - Math.random() * 90);
      } else if (ph === 'play') {
        if (s.mode === 'rest') { if (s.m > 0.3) { now.next(); s.hunt = 0; go('wait'); } }
        else if (s.mode === 'wait') {
          if (now.move.current !== null) { boom(s.parts, 0, -s.y - 40, 6, 90, [C.sky], true); go('shoot'); }
          else { s.hunt += dt / (TIMES[now.level]! * now.ease); if (s.hunt >= 1) go('caught'); }
        } else if (s.mode === 'shoot') {
          if (s.m > 0.32 && q) {
            const j = Number(now.move.current), x = knot(j, q.ops.length), y = -s.y - NET;
            if (j === rightOp(q).j) {
              const { left: rest, twin } = now.hit();
              s.to = GOAL - rest; s.shake = 8;
              boom(s.parts, x, y, 46, 420, [C.orange, C.mint, '#F0EDE8'], false); boom(s.parts, x, y, 12, 130, [C.sky], true);
              if (twin) boom(s.parts, 0, -s.y, 40, 380, [C.mint, C.sky], false);
              go(rest ? 'rise' : 'surface');
            } else { s.slow = 0.25; s.shake = 14; boom(s.parts, x, y, 30, 300, [C.violet, C.rose], false); go('caught'); }
          }
        } else if (s.mode === 'rise') {
          const u = clamp(s.m / (s.to - s.n > 1 ? 1 : 0.65));
          s.y = (s.n + (s.to - s.n) * ease(u)) * STEP;
          if (Math.random() < 0.8) boom(s.parts, (Math.random() - 0.5) * 120, -s.y + 40, 1, 60, [C.sky], true);
          if (u === 1) { s.n = s.to; go('rest'); }
        } else if (s.mode === 'caught') {
          if (s.m > 0.45) s.shake = Math.max(s.shake, 8);
          if (Math.random() < 0.4) boom(s.parts, (Math.random() - 0.5) * 140, -s.y, 1, 120, [C.sky], true);
          if (s.m > 1.5) now.slip();
        } else { // dernier filet coupé : le sous-marin jaillit hors de l'eau
          const u = clamp(s.m / 1.9), from = (GOAL - 1) * STEP, up = clamp(s.m / 0.95);
          s.y = u < 0.5 ? from + (TOP - from) * up * up : TOP + Math.sin((u - 0.5) * 2 * Math.PI) * 110;
          if (s.wait === 0 && u >= 0.5) { s.wait = 0.01; s.shake = 14; boom(s.parts, 0, -TOP, 90, 520, [C.sky, C.blue, '#F0EDE8'], false); }
          if (u === 1) { s.wait = 0; boom(s.parts, 0, -TOP, 50, 340, [C.sky, '#F0EDE8'], false); now.finish(); }
        }
      }
      const calm = s.mode === 'rise' || s.mode === 'surface' || ph === 'won' || ph === 'intro';
      s.gap = still ? (s.mode === 'caught' ? 0 : 150) : glide(s.gap, s.mode === 'caught' ? 0 : calm ? LOW + 130 : LOW - 170 * s.hunt, s.mode === 'caught' ? 5 : 3, raw);
      s.cy = glide(s.cy, s.mode === 'surface' ? Math.min(s.y, TOP) - 40 : s.y, s.mode === 'surface' ? 9 : 12, raw);
      s.at = glide(s.at, view.w * (!small && over ? 0.69 : 0.5), 5, raw);
    };

    const draw = () => {
      const s = sim.current, now = run.live.current, { phase: ph, q: { current: q } } = now;
      const x0 = -s.at / k - 30, x1 = (view.w - s.at) / k + 30, top = -s.cy - lane / k, bottom = -s.cy + (view.h - lane) / k;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.translate(s.at + (Math.random() - 0.5) * s.shake, lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k); ctx.translate(0, s.cy);
      // ciel, puis eau de plus en plus claire
      const surf = Math.max(top - 20, -TOP);
      if (top < -TOP) {
        ctx.fillStyle = alpha(C.violet, 0.14); ctx.fillRect(x0, top - 20, x1 - x0, -TOP - top + 30);
        ctx.fillStyle = alpha(col.night ? '#F0EDE8' : C.orange, 0.85); ctx.beginPath(); ctx.arc(-half * 0.55, -TOP - 120, 30, 0, 7); ctx.fill();
      }
      const wave = () => { ctx.beginPath(); ctx.moveTo(x0, bottom + 20); if (surf > -TOP) { ctx.lineTo(x0, surf); ctx.lineTo(x1, surf); } else for (let x = x0; x <= x1 + 16; x += 16) ctx.lineTo(x, surf + Math.sin(x / 36 + s.t * 1.6) * 5); ctx.lineTo(x1 + 16, bottom + 20); ctx.fill(); };
      ctx.globalAlpha = col.night ? 0.55 : 0.85; ctx.fillStyle = C.blue; wave(); ctx.globalAlpha = 1;
      ctx.fillStyle = alpha('#0F1117', 0.8 * clamp(1 - s.cy / TOP)); wave();
      const light = clamp(s.cy / TOP - 0.35);
      ctx.fillStyle = alpha('#F0EDE8', light * 0.16);
      for (let i = 0; i < 5; i++) { const x = x0 + ((i + 0.3) / 5) * (x1 - x0) + Math.sin(s.t * 0.4 + i) * 16, w = 24 + hash(i) * 30; ctx.beginPath(); ctx.moveTo(x, surf + 6); ctx.lineTo(x + w, surf + 6); ctx.lineTo(x + w * 2 - 130, bottom); ctx.lineTo(x - 130 - w, bottom); ctx.fill(); }
      // bulles et poissons, au second plan
      ctx.fillStyle = alpha('#F0EDE8', 0.22);
      const tall = bottom - top + 60;
      for (let i = 0; i < 24; i++) { const y = bottom + 30 - ((((hash(i) * tall + s.t * (24 + hash(i + 1) * 30) - s.cy * 0.5) % tall) + tall) % tall); if (y > surf + 12) { ctx.beginPath(); ctx.arc(x0 + hash(i + 2) * (x1 - x0), y, 2 + hash(i + 3) * 5, 0, 7); ctx.fill(); } }
      for (let i = Math.floor(-bottom / 150); i <= -top / 150; i++) {
        const y = -i * 150 - hash(i) * 70, way = hash(i + 1) < 0.5 ? 1 : -1, wide = x1 - x0 + 120, x = x0 - 60 + ((((hash(i + 2) * wide + way * s.t * (24 + hash(i + 3) * 34)) % wide) + wide) % wide);
        if (y < surf + 40) continue;
        ctx.save(); ctx.translate(x, y); ctx.scale(way * 0.8, 0.8); ctx.fillStyle = alpha([C.pink, C.mint, C.orange, C.rose][Math.floor(hash(i + 4) * 4)]!, 0.75);
        ctx.beginPath(); ctx.ellipse(0, 0, 24, 14, 0, 0, 7); ctx.moveTo(-19, 0); ctx.lineTo(-39, -13); ctx.lineTo(-33, 0); ctx.lineTo(-39, 13); ctx.fill();
        ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.arc(11, -4, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#1A1D27'; ctx.beginPath(); ctx.arc(12.5, -4, 2.5, 0, 7); ctx.fill(); ctx.restore();
      }

      // filets : cousu de maille, ou déchiré au milieu
      const net = (n: number, torn: boolean) => {
        const y = -n * STEP - NET, hole = torn ? 150 : 0;
        ctx.strokeStyle = alpha(C.mint, torn ? 0.4 : 0.8); ctx.lineWidth = 3.5; ctx.beginPath();
        for (const e of [-1, 1]) {
          const end = e < 0 ? -x0 : x1, sag = (x: number) => (torn ? Math.max(0, 1 - (x - hole) / 110) ** 2 * 60 : 0);
          for (const r of [-24, 0, 24]) { ctx.moveTo(e * hole, y + r + sag(hole)); for (let x = hole; x <= end; x += 44) ctx.lineTo(e * x, y + r + sag(x) + (still ? 0 : Math.sin(x / 60 + s.t * 2) * 3)); }
          for (let x = hole; x <= end; x += 44) { ctx.moveTo(e * x, y - 24 + sag(x)); ctx.lineTo(e * (x + 18), y + 24 + sag(x)); }
        }
        ctx.stroke();
      };
      const rising = s.mode === 'rise' || s.mode === 'surface';
      for (let n = Math.max(0, s.n - 1); n < Math.min(GOAL, s.n + 3); n++) net(n, n < s.n || (rising && n < (s.mode === 'surface' ? GOAL : s.to)) || ph === 'won');
      if (s.gap < LOW + 110 && ph !== 'won') drawKraken(ctx, still ? 0 : s.t, -s.y + s.gap, 1);
      // les nœuds : une opération chacun
      if (q && ph !== 'intro' && (s.mode === 'wait' || s.mode === 'shoot' || s.mode === 'caught')) {
        const told = ph === 'slip' || ph === 'ko', j = rightOp(q).j, pop = still || s.mode !== 'wait' ? 1 : ease(s.m / 0.25);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = "500 27px 'DM Mono', monospace";
        q.ops.forEach((_, i) => {
          const text = opText(q, i), w = (text.length * 16.5 + 30) * pop;
          ctx.save(); ctx.translate(knot(i, q.ops.length), -s.n * STEP - NET);
          ctx.fillStyle = told && i === j ? C.green : '#F0EDE8'; ctx.beginPath(); ctx.roundRect(-w / 2, -25 * pop, w, 50 * pop, 16); ctx.fill();
          ctx.lineWidth = 5; ctx.strokeStyle = told && i === j ? C.green : TINTS[q.ops.length > 2 ? i : i * 2]!; ctx.stroke();
          if (pop > 0.6) { ctx.fillStyle = '#1A1D27'; ctx.fillText(text, 0, 2); }
          ctx.restore();
        });
        if (s.mode === 'shoot') {
          const u = clamp(s.m / 0.32), x = knot(Number(now.move.current), q.ops.length) * u, y = -s.y - 50 + (-NET + 60) * u;
          ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(knot(Number(now.move.current), q.ops.length), NET - 60)); ctx.fillStyle = C.rose; ctx.beginPath(); ctx.roundRect(-7, -20, 14, 36, 7); ctx.fill(); ctx.fillStyle = C.orange; ctx.beginPath(); ctx.moveTo(-6, 16); ctx.lineTo(6, 16); ctx.lineTo(0, 34); ctx.fill(); ctx.restore();
        }
      }

      // sous-marin, nez vers le haut pendant la remontée
      const tilt = still ? 0 : s.mode === 'caught' ? Math.sin(s.m * 16) * 0.16 : s.mode === 'rise' ? -0.5 * Math.sin(clamp(s.m / 0.65) * Math.PI) : s.mode === 'surface' && ph === 'play' ? -0.75 * Math.cos(clamp(s.m / 1.9 - 0.5) * 2.6) : 0;
      ctx.save(); ctx.translate(0, -s.y + (still ? 0 : Math.sin(s.t * 2) * 4)); ctx.rotate(tilt);
      if (s.y < TOP - 60) { ctx.fillStyle = alpha('#F0EDE8', 0.16); ctx.beginPath(); ctx.moveTo(84, -10); ctx.lineTo(330, -80); ctx.lineTo(330, 90); ctx.lineTo(84, 10); ctx.fill(); }
      if (s.mode === 'rise' && s.to - s.n > 1) for (const e of [-1, 1]) { // le dauphin
        ctx.fillStyle = C.sky; ctx.save(); ctx.translate(e * 116, 10 + Math.sin(s.t * 9 + e) * 12); ctx.rotate(-1.1); ctx.beginPath(); ctx.ellipse(0, 0, 38, 14, 0, 0, 7); ctx.moveTo(-4, -12); ctx.lineTo(-14, -28); ctx.lineTo(-18, -9); ctx.moveTo(-34, 0); ctx.lineTo(-54, -14); ctx.lineTo(-50, 12); ctx.moveTo(34, -5); ctx.lineTo(54, 2); ctx.lineTo(34, 7); ctx.fill(); ctx.fillStyle = '#1A1D27'; ctx.beginPath(); ctx.arc(25, -4, 2.6, 0, 7); ctx.fill(); ctx.restore();
      }
      sub.draw(ctx); ctx.restore();
      // une tentacule passe devant le sous-marin attrapé
      if (s.mode === 'caught' && s.gap < 90) {
        const u = 1 - s.gap / 90; ctx.lineCap = 'round';
        for (const [w, c] of [[30, C.violet], [9, C.pink]] as const) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(-130, -s.y + 160); ctx.quadraticCurveTo(-150, -s.y - 20, -150 + 230 * u, -s.y + 4 + Math.sin(s.t * 5) * 5); ctx.stroke(); }
        ctx.lineCap = 'butt';
      }
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [sub.img] };
  }, [phase, left, lives, shown]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const failed = run.q.current, now = phase === 'won' ? null : shown ?? failed;
  return (
    <GameStage
      stage={stage} name="ab-stage gf-stage" label="Le sous-marin remonte, poursuivi par le kraken" words={['REMONTÉE', 'EXPRESS']} onBack={onBack}
      pitch={<>Le kraken s'est réveillé : remonte ! <strong>Quelle opération effectue-t-on en premier ?</strong> Vise le bon nœud pour couper le filet, avant que le kraken arrive. Une erreur coûte une vie.</>}
      desk={
        <FinaleDesk
          run={run} start="Remonter" group="Opération à effectuer en premier" ask={shown ? lineText(shown) : ''}
          moves={(now?.ops ?? ['+', '−']).map((_, i, all) => ({ id: String(i), label: now ? opText(now, i) : '…', key: all.length > 2 ? '←↑→'[i]! : '←→'[i]!, color: TINTS[all.length > 2 ? i : i * 2]! }))}
        />
      }
    >
      <FinaleHud run={run} label={left === 0 ? 'La surface !' : `Surface à ${left} ${left > 1 ? 'filets' : 'filet'}`} value={GOAL - left} max={GOAL} />
      <FinaleResult
        run={run} ranks={ABYSSES_RANKS} onStart={onStart} onReplay={onReplay} title={run.moved ? 'ATTRAPÉ' : 'TROP TARD'}
        text={failed && <>{RULE[rightOp(failed).rule]} Dans {lineText(failed)}, on commence par <strong>{first(failed)}</strong>. Résultat : {solve(failed)}.</>}
      />
    </GameStage>
  );
}
