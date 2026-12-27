import { useRef } from 'react';
import { C } from './ProportionnaliteVividKit';
import { GameStage, alpha, boom, clamp, confetti, drawParticles, drawStars, hash, reducedMotion, useScene, useStage } from './MiniGameKit';
import { FinaleDesk, FinaleHud, FinaleResult, glide, newBeat, tick, useFinale, type Beat, type FinaleProps } from './MiniGameFinale';
import { birdSprite, newGates, sledSprite, type Gates } from './manchotKit';

/**
 * Final de « Manchot canon » : une descente en luge, vue de derrière. Un mur de glace percé de trois tunnels arrive ; un
 * seul porte la bonne réponse, les autres sont bouchés. Sans réponse, la luge s'écrase aussi sur le mur.
 *
 * Perspective : un point à la distance z du manchot est réduit de DEPTH / (DEPTH + z).
 */

const GOAL = 11;             // murs à franchir
const DEPTH = 700;
const FAR = 1700;            // distance d'un mur quand il apparaît
const TIMES = [12, 12, 13] as const; // secondes avant le mur ; les phrases sont plus longues à la fin
export const MANCHOT_RANKS = ['débutant', 'curieux', 'agile', 'rapide', 'casse-cou', 'champion', 'légendaire'].map((it) => `Manchot ${it}`);

type Mode = 'rest' | 'wait' | 'steer' | 'pass' | 'boost' | 'flat' | 'home';
/** x : couloir du manchot, de -1 à 1 ; pan : décalage de la caméra ; z : distance du mur ; far : distance parcourue ; next : étape après le mur. */
interface Sim extends Beat { mode: Mode; x: number; pick: number; z: number; z0: number; far: number; hunt: number; at: number; pan: number; next: Mode }
const freshSim = (): Sim => ({ ...newBeat(), mode: 'rest', x: 0, pick: 0, z: FAR, z0: FAR, far: 0, hunt: 0, at: NaN, pan: 0, next: 'rest' });

export function ManchotFinale({ bonuses, onWin, onReplay, onBack, onStart }: FinaleProps) {
  const stage = useStage(), { view } = stage;
  const sim = useRef<Sim>(freshSim());
  const small = view.w < 720, still = reducedMotion();
  const run = useFinale<Gates>(stage, {
    goal: GOAL, bonuses, make: newGates, id: (q) => q.ask, lesson: (q) => q.lesson, onWin, double: 'Le poisson te donne des forces : deux murs d’un coup !',
    right: (q, move) => move === q.good,
    keys: { ArrowLeft: (q) => q.choices[0]!, ArrowUp: (q) => q.choices[1]!, ArrowRight: (q) => q.choices[2]! },
    onPlay: (reset) => { const s = sim.current; if (reset) sim.current = { ...freshSim(), at: s.at }; else Object.assign(s, { mode: 'rest', m: 0, pick: 0, z: FAR, hunt: 0 }); },
  });
  const { phase, left, lives, shown } = run;

  // ── Scène ──────────────────────────────────────────────────────────────────
  useScene(stage, (ctx, dpr, col) => {
    const sled = sledSprite(), bird = birdSprite();
    const k = clamp(view.w / 1080, 0.6, 1.05), half = view.w / k / 2, side = Math.min(250, half - 98);
    const lane = view.top + view.field * 0.9, hor = view.top + view.field * (small ? 0.3 : 0.24), high = lane - hor;

    // ciel et montagnes, peints une fois
    const sky = document.createElement('canvas'), res = Math.min(dpr, 1.5), wide = view.w + 120;
    sky.width = Math.ceil(wide * res); sky.height = Math.ceil((hor + 2) * res);
    const h = sky.getContext('2d')!;
    h.scale(res, res);
    h.fillStyle = col.bg; h.fillRect(0, 0, wide, hor + 2);
    h.fillStyle = alpha(C.blue, col.night ? 0.12 : 0.26); h.fillRect(0, 0, wide, hor + 2);
    if (col.night) for (let i = 0; i < 90; i++) { h.fillStyle = alpha('#F0EDE8', 0.25 + hash(i) * 0.5); h.fillRect(hash(i + 1) * wide, hash(i + 2) * hor, 2, 2); }
    else { h.fillStyle = alpha(C.orange, 0.8); h.beginPath(); h.arc(wide * 0.72, hor - 92 * k, 26 * k, 0, 7); h.fill(); }
    for (const [layer, tall, tint] of [[0, 120, 0.3], [1, 66, 0.5]] as const) {
      const w = 130 * k;
      h.fillStyle = alpha(layer ? C.blue : C.violet, tint); h.beginPath(); h.moveTo(0, hor + 2);
      for (let i = 0; i * w < wide + w; i++) { h.lineTo(i * w, hor - tall * 0.25 * k); h.lineTo((i + 0.5) * w, hor - tall * (0.6 + hash(i + layer * 30) * 0.5) * k); }
      h.lineTo(wide, hor + 2); h.fill();
    }

    const step = (raw: number) => {
      const s = sim.current, now = run.live.current, { phase: ph } = now, q = now.q.current;
      const dt = tick(s, raw), go = (mode: Mode) => { s.mode = mode; s.m = 0; }, px = () => s.x * side;
      const over = ph === 'slip' || ph === 'ko' || ph === 'won';
      let speed = ph === 'intro' ? 0 : 520;

      if (still) {
        s.mode = ph === 'won' ? 'home' : over ? 'flat' : ph === 'play' ? 'wait' : 'rest';
        s.z = ph === 'won' ? 260 : over ? 60 : 620; s.m = 1; s.x = over && ph !== 'won' && q && now.moved ? q.choices.indexOf(now.moved) - 1 : 0;
      } else if (ph === 'won') {
        speed = 0;
        s.wait = confetti(s.parts, s.wait - dt, (Math.random() - 0.5) * half * 1.5, -170 - Math.random() * 120);
      } else if (ph === 'play') {
        if (s.mode === 'rest') { if (s.m > 0.3) { now.next(); s.hunt = 0; s.z = FAR; go('wait'); } }
        else if (s.mode === 'wait') {
          const move = now.move.current;
          s.z = FAR * (1 - s.hunt);
          if (move !== null && q) { s.pick = q.choices.indexOf(move) - 1; s.z0 = s.z; go('steer'); }
          else { s.hunt += dt / (TIMES[now.level]! * now.ease); if (s.hunt >= 1) { s.z0 = 0; go('steer'); } }
        } else if (s.mode === 'steer') {
          const u = s.z0 ? clamp(s.m / 0.55) : 1;
          speed = 1700; s.z = s.z0 * (1 - u);
          if (Math.random() < 0.6) boom(s.parts, px(), 0, 1, 130, ['#F0EDE8'], true);
          if (u === 1) {
            if (q && now.move.current === q.good) {
              const { left: rest, twin } = now.hit();
              s.next = !rest ? 'home' : twin ? 'boost' : 'rest'; s.shake = 5;
              boom(s.parts, px(), -50, 40, 380, [C.mint, C.sky, '#F0EDE8'], false);
              go('pass');
            } else { s.shake = 24; s.slow = 0.25; s.z = 60; boom(s.parts, px(), -50, 26, 260, ['#F0EDE8'], true); boom(s.parts, px(), -60, 60, 480, [C.sky, '#F0EDE8', C.blue], false); go('flat'); }
          }
        } else if (s.mode === 'pass') { speed = 1500; s.z = -480 * clamp(s.m / 0.32); if (s.m > 0.32) { s.z = s.next === 'home' ? 1900 : FAR; go(s.next); } }
        else if (s.mode === 'boost') { // le poisson : un mur de plus, traversé à toute vitesse
          speed = 2600; s.z = 1500 - 2000 * clamp(s.m / 0.85);
          boom(s.parts, px(), 0, 1, 160, [C.orange, C.pink], false);
          if (s.m > 0.85) { s.z = FAR; go('rest'); }
        } else if (s.mode === 'flat') { speed = 0; if (s.m > 0.8) now.slip(); }
        else { const u = clamp(s.m / 1.7); speed = 1400 * (1 - u); s.z = 260 + 1640 * (1 - u) ** 2; if (u === 1) now.finish(); }
      } else speed = 0;

      s.far += speed * dt;
      const lean = s.mode === 'steer' || s.mode === 'pass' || s.mode === 'flat' || s.mode === 'boost' ? s.pick : 0;
      if (!still) s.x = glide(s.x, lean, 9, raw);
      s.pan = glide(s.pan, over ? 0 : s.x * side * 0.3, 14, raw);
      s.at = glide(s.at, view.w * (!small && over ? 0.665 : 0.5), 5, raw);
    };

    const draw = () => {
      const s = sim.current, now = run.live.current, { phase: ph, q: { current: q } } = now, cam = s.pan;
      const jx = (Math.random() - 0.5) * s.shake, jy = (Math.random() - 0.5) * s.shake;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.drawImage(sky, -60 - s.x * 24, 0, wide, hor + 2);
      ctx.fillStyle = col.bg; ctx.fillRect(0, hor, view.w, view.h - hor);
      ctx.fillStyle = alpha(C.sky, col.night ? 0.42 : 0.4); ctx.fillRect(0, hor, view.w, view.h - hor);
      ctx.translate(jx, jy);
      /** Se place au sol, à x du milieu de la piste et à la distance z. */
      const put = (x: number, z: number, paint: () => void) => {
        const f = DEPTH / (DEPTH + z);
        ctx.save(); ctx.translate(s.at + (x - cam) * f * k, hor + high * f); ctx.scale(f * k, f * k); paint(); ctx.restore();
      };
      const yAt = (z: number) => hor + (high * DEPTH) / (DEPTH + z);
      // bandes de neige qui défilent
      ctx.fillStyle = alpha('#F0EDE8', col.night ? 0.2 : 0.65);
      for (let i = Math.floor((s.far - 420) / 300); i * 300 - s.far < 5200; i++) { const z = Math.max(-560, i * 300 - s.far), y = yAt(z + 150), y2 = yAt(z); ctx.fillRect(-20, y, view.w + 40, y2 - y); }
      // bords de la piste
      ctx.fillStyle = alpha(C.blue, col.night ? 0.3 : 0.35);
      for (const e of [-1, 1]) {
        const at = (x: number, z: number) => [s.at + ((x - cam) * k * DEPTH) / (DEPTH + z), yAt(z)] as const, edge = side * 1.62;
        ctx.beginPath(); ctx.moveTo(...at(e * edge, 6000)); ctx.lineTo(...at(e * edge, -420)); ctx.lineTo(e < 0 ? -20 : view.w + 20, yAt(-420)); ctx.lineTo(e < 0 ? -20 : view.w + 20, hor); ctx.fill();
      }
      // sapins enneigés et balises, du plus loin au plus près
      for (let i = Math.floor((s.far + 3600) / 260); i * 260 - s.far > -330; i--) {
        const z = i * 260 - s.far, e = i % 2 ? 1 : -1, tall = 90 + hash(i) * 80;
        put(e * side * (1.85 + hash(i + 3) * 1.1), z, () => {
          if (hash(i + 7) < 0.25) { ctx.fillStyle = '#7A7F94'; ctx.fillRect(-3, -74, 6, 74); ctx.fillStyle = C.pink; ctx.beginPath(); ctx.moveTo(3, -74); ctx.lineTo(46, -60); ctx.lineTo(3, -46); ctx.fill(); return; }
          ctx.fillStyle = '#7A7F94'; ctx.fillRect(-7, -20, 14, 20);
          for (const [y, w] of [[-14, 46], [-tall * 0.42, 36], [-tall * 0.75, 25]] as const) {
            ctx.fillStyle = C.green; ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(0, y - tall * 0.55); ctx.lineTo(w, y); ctx.fill();
            ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.moveTo(-w * 0.4, y - tall * 0.33); ctx.lineTo(0, y - tall * 0.55); ctx.lineTo(w * 0.4, y - tall * 0.33); ctx.lineTo(0, y - tall * 0.26); ctx.fill();
          }
        });
      }

      // arrivée
      if (s.mode === 'home') put(0, s.z, () => {
        for (const [x, r] of [[-side * 0.95, 78], [side * 0.95, 78]] as const) {
          ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.arc(x, 0, r, Math.PI, 0); ctx.fill();
          ctx.strokeStyle = C.sky; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, 0, r * 0.52, Math.PI, 0); ctx.arc(x, 0, r * 0.78, Math.PI, 0); ctx.stroke();
          ctx.fillStyle = '#1F2330'; ctx.beginPath(); ctx.arc(x, 0, r * 0.36, Math.PI, 0); ctx.fill();
        }
        ctx.fillStyle = '#7A7F94'; ctx.fillRect(-150, -190, 10, 190); ctx.fillRect(140, -190, 10, 190);
        ctx.fillStyle = '#F0EDE8'; ctx.fillRect(-156, -218, 312, 48);
        ctx.fillStyle = '#1A1D27'; for (let i = 0; i < 13; i++) ctx.fillRect(-156 + i * 24, -218 + (i % 2) * 24, 24, 24);
        for (const [i, x] of [-104, -72, 74, 106].entries()) { ctx.save(); ctx.translate(x, still ? 0 : -Math.abs(Math.sin(s.t * 7 + i)) * 16); ctx.scale(0.6, 0.6); bird.draw(ctx); ctx.restore(); }
      });

      const wall = () => {
        const told = ph === 'slip' || ph === 'ko', ghost = s.mode === 'boost';
        put(0, s.z, () => {
          ctx.globalAlpha = s.z < 0 ? clamp(1 + s.z / 480) : clamp((s.mode === 'wait' ? s.m : 1) / 0.3);
          const w = side * 1.6;
          ctx.fillStyle = C.sky; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.lineTo(-w, -168);
          for (let i = 0; i <= 12; i++) ctx.lineTo(-w + (i * w) / 6, -176 - hash(i + 5) * 22);
          ctx.lineTo(w, 0); ctx.fill();
          ctx.fillStyle = alpha('#F0EDE8', 0.5); ctx.fillRect(-w, -172, w * 2, 12);
          ctx.strokeStyle = alpha('#F0EDE8', 0.45); ctx.lineWidth = 4; ctx.beginPath(); for (let i = 0; i < 9; i++) { const x = -w + (i + 0.4) * (w / 4.5), y = -40 - hash(i) * 90; ctx.moveTo(x, y); ctx.lineTo(x + 22, y - 26); } ctx.stroke();
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = "500 25px 'DM Mono', monospace";
          for (let i = 0; i < 3; i++) {
            const x = (i - 1) * side, v = ghost ? '' : q!.choices[i]!, good = ghost ? i - 1 === s.pick : v === q!.good, shut = !good && !ghost && (s.mode === 'flat' || told) && v === now.move.current;
            ctx.fillStyle = shut ? '#F0EDE8' : '#1F2330'; ctx.beginPath(); ctx.moveTo(x - 62, 0); ctx.lineTo(x - 62, -56); ctx.arc(x, -56, 62, Math.PI, 0); ctx.lineTo(x + 62, 0); ctx.fill();
            ctx.lineWidth = 7; ctx.strokeStyle = (told || s.mode === 'pass') && good ? C.green : '#F0EDE8'; ctx.stroke();
            if (shut) { ctx.strokeStyle = C.blue; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 34, -78); ctx.lineTo(x - 4, -50); ctx.lineTo(x - 16, -26); ctx.moveTo(x - 4, -50); ctx.lineTo(x + 34, -62); ctx.stroke(); }
            if (v) { const bw = v.length * 15 + 26; ctx.fillStyle = told && good ? C.green : '#F0EDE8'; ctx.beginPath(); ctx.roundRect(x - bw / 2, -190, bw, 44, 10); ctx.fill(); ctx.fillStyle = '#1A1D27'; ctx.fillText(v, x, -167); }
          }
          ctx.globalAlpha = 1;
        });
      };
      const seen = s.mode === 'boost' || (!!q && ph !== 'intro' && ph !== 'won' && s.mode !== 'rest' && s.mode !== 'home');
      if (seen && s.z >= 0) wall();

      // le manchot
      ctx.save(); ctx.translate(s.at - cam * k, lane); ctx.scale(k, k);
      const x = s.x * side, flat = s.mode === 'flat', fast = s.mode === 'steer' || s.mode === 'boost' || s.mode === 'pass';
      ctx.fillStyle = alpha('#1A1D27', 0.2); ctx.beginPath(); ctx.ellipse(x, 6, 52, 9, 0, 0, 7); ctx.fill();
      if (!flat && s.mode !== 'home' && ph !== 'intro') { ctx.strokeStyle = alpha(col.night ? '#1A1D27' : C.blue, 0.3); ctx.lineWidth = 6; ctx.beginPath(); for (const e of [-1, 1]) { ctx.moveTo(x + e * 38, 6); ctx.lineTo(x + e * 60, 90); } ctx.stroke(); }
      ctx.save(); ctx.translate(x, still || flat || ph !== 'play' ? 0 : -Math.abs(Math.sin(s.t * 9)) * (fast ? 5 : 3));
      if (ph === 'won') { ctx.translate(0, still ? 0 : -Math.abs(Math.sin(s.t * 5)) * 34); ctx.scale(1.15, 1.15); bird.draw(ctx); }
      else {
        if (flat) ctx.scale(1.25, 0.62); else ctx.rotate(still ? 0 : (s.pick - s.x) * (fast ? 0.35 : 0) + Math.sin(s.t * 3) * 0.03);
        if (s.mode === 'boost') { ctx.fillStyle = C.orange; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.lineTo(0, 46 + Math.random() * 26); ctx.fill(); }
        sled.draw(ctx);
      }
      ctx.restore();
      if (flat) drawStars(ctx, x, -66, s.t);
      drawParticles(ctx, s.parts);
      ctx.restore();
      if (seen && s.z < 0) wall();
    };
    return { step, draw, images: [sled.img, bird.img] };
  }, [phase, left, lives, shown]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const failed = run.q.current;
  return (
    <GameStage
      stage={stage} name="mn-stage gf-stage" label="Le manchot dévale la piste en luge" words={['GRANDE', 'GLISSE']} onBack={onBack}
      pitch={<>Dévale la piste jusqu'à l'arrivée ! <strong>Un seul tunnel porte la bonne réponse</strong> : les autres sont bouchés par la glace. Choisis avant d'arriver au mur. Une erreur coûte une vie.</>}
      desk={
        <FinaleDesk
          run={run} start="S'élancer" group="Réponse à la question" ask={shown?.ask ?? ''} prose
          moves={((phase === 'won' ? null : shown ?? run.q.current)?.choices ?? ['…', '…', '…']).map((v, i) => ({ id: v, label: v, key: '←↑→'[i]!, color: [C.orange, C.pink, C.sky][i]! }))}
        />
      }
    >
      <FinaleHud run={run} label={left === 0 ? 'Arrivée !' : `Encore ${left} ${left > 1 ? 'murs' : 'mur'}`} value={GOAL - left} max={GOAL} />
      <FinaleResult
        run={run} ranks={MANCHOT_RANKS} onStart={onStart} onReplay={onReplay} title={run.moved ? 'BOUCHÉ' : 'TROP TARD'}
        text={failed && <>{failed.why}. <strong>{failed.lesson}.</strong></>}
      />
    </GameStage>
  );
}
