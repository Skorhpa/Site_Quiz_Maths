import { useRef } from 'react';
import { C } from './ProportionnaliteVividKit';
import { GameStage, alpha, boom, clamp, confetti, drawParticles, ease, hash, reducedMotion, useScene, useStage } from './MiniGameKit';
import { FinaleDesk, FinaleHud, FinaleResult, glide, newBeat, tick, useFinale, type Beat, type FinaleProps } from './MiniGameFinale';
import { meteorSprites, newSum, rocketSprite, show, stationSprite, type Sum } from './fuseeKit';

/**
 * Final de « Virgule spatiale » : défendre la station sous une pluie de météores. Trois météores tombent, chacun avec un
 * nombre ; le laser ne détruit que celui qui porte le résultat du calcul, et son explosion emporte les deux autres. Une
 * erreur (virgules mal alignées, retenue oubliée…) fait ricocher le tir, et les météores s'abattent sur le bouclier.
 *
 * Repère : (0, 0) au milieu du bouclier, y vers le bas.
 */

const GOAL = 11;             // vagues à détruire
const TIMES = [13, 13, 13] as const; // secondes avant l'impact
export const FUSEE_RANKS = ['Cadet de l’espace', 'Pilote', 'Copilote en chef', 'Capitaine', 'Commandant', 'Amiral', 'Gardien de la galaxie'];

type Mode = 'rest' | 'wait' | 'aim' | 'beam' | 'boost' | 'plunge' | 'flat' | 'home';
/** x : la fusée ; pick : météore visé ; hunt : chute des météores, de 0 à 1 ; next : étape après l'explosion. */
interface Sim extends Beat { mode: Mode; x: number; pick: number; hunt: number; from: number; bang: number; at: number; next: Mode }
const freshSim = (): Sim => ({ ...newBeat(), mode: 'rest', x: 0, pick: 1, hunt: 0, from: 0, bang: 0, at: NaN, next: 'rest' });

export function FuseeFinale({ bonuses, onWin, onReplay, onBack, onStart }: FinaleProps) {
  const stage = useStage(), { view } = stage;
  const sim = useRef<Sim>(freshSim());
  const small = view.w < 720, still = reducedMotion();
  const run = useFinale<Sum>(stage, {
    goal: GOAL, bonuses, make: newSum, id: (q) => q.ask, lesson: (q) => `${q.ask} = ${show(q.goal)}`, onWin, double: 'Double laser : une vague de plus !',
    right: (q, move) => Number(move) === q.goal,
    keys: { ArrowLeft: (q) => String(q.choices[0]), ArrowUp: (q) => String(q.choices[1]), ArrowRight: (q) => String(q.choices[2]) },
    onPlay: (reset) => { const s = sim.current; if (reset) sim.current = { ...freshSim(), at: s.at }; else Object.assign(s, { mode: 'rest', m: 0, hunt: 0, bang: 0 }); },
  });
  const { phase, left, lives, shown } = run;

  // ── Scène ──────────────────────────────────────────────────────────────────
  useScene(stage, (ctx, dpr, col) => {
    const rocket = rocketSprite(), station = stationSprite(), rocks = meteorSprites();
    const k = clamp(view.w / 1080, 0.6, 1.05), half = view.w / k / 2, side = Math.min(270, half - 92);
    const lane = view.top + view.field * 0.76, high = (view.field * 0.76) / k; // hauteur libre au-dessus du bouclier
    const TOP = -high + (small ? 146 : 96), LOW = -118;
    const at = (i: number) => (i - 1) * side;
    /** Hauteur d'un météore ; `u` : chute, de 0 à 1. */
    const fall = (u: number, i: number) => TOP + (LOW - TOP) * u + (still ? 0 : Math.sin(sim.current.t * 2 + i * 2) * 4);

    const step = (raw: number) => {
      const s = sim.current, now = run.live.current, { phase: ph } = now, q = now.q.current;
      const dt = tick(s, raw), go = (mode: Mode) => { s.mode = mode; s.m = 0; };
      const over = ph === 'slip' || ph === 'ko' || ph === 'won';
      s.bang = Math.max(0, s.bang - dt * 2.4);
      if (still) { s.mode = ph === 'won' ? 'home' : over ? 'flat' : ph === 'play' ? 'wait' : 'rest'; s.hunt = 0.2; s.m = 1; s.x = 0; }
      else if (ph === 'won') s.wait = confetti(s.parts, s.wait - dt, (Math.random() - 0.5) * half * 1.6, -120 - Math.random() * (high - 170));
      else if (ph === 'play') {
        if (s.mode === 'rest') { if (s.m > 0.35) { now.next(); s.hunt = 0; go('wait'); } }
        else if (s.mode === 'wait') {
          const move = now.move.current;
          if (move !== null && q) { s.pick = q.choices.indexOf(Number(move)); go('aim'); }
          else { s.hunt += dt / (TIMES[now.level]! * now.ease); if (s.hunt >= 1) { s.from = s.hunt; go('plunge'); } }
        } else if (s.mode === 'aim') { if (s.m > 0.24) { s.shake = 5; go('beam'); } }
        else if (s.mode === 'beam') {
          const x = at(s.pick), y = fall(s.hunt, s.pick), good = !!q && Number(now.move.current) === q.goal;
          boom(s.parts, x, y + 40, 2, 260, [good ? C.mint : C.rose, '#F0EDE8'], false);
          if (s.m > 0.26) {
            if (good) {
              const { left: rest, twin } = now.hit();
              s.shake = 14; s.bang = 1;
              for (let i = 0; i < 3; i++) { boom(s.parts, at(i), fall(s.hunt, i), i === s.pick ? 60 : 30, i === s.pick ? 520 : 340, [C.orange, C.pink, '#F0EDE8', C.sky], false); boom(s.parts, at(i), fall(s.hunt, i), 7, 150, ['#7A7F94'], true); }
              go(!rest ? 'home' : twin ? 'boost' : 'rest');
            } else { s.slow = 0.2; s.from = s.hunt; go('plunge'); }
          }
        } else if (s.mode === 'boost') { // double laser : une vague de plus
          if (s.m > 0.62) { s.shake = 14; s.bang = 1; for (let i = 0; i < 3; i++) boom(s.parts, at(i), fall(0.25, i), 36, 420, [C.orange, C.mint, '#F0EDE8'], false); go('rest'); }
        } else if (s.mode === 'plunge') {
          s.hunt = s.from + (1.25 - s.from) * clamp(s.m / 0.55) ** 2;
          if (s.m > 0.55) { s.shake = 26; for (let i = 0; i < 3; i++) { boom(s.parts, at(i), -60, 40, 460, [C.orange, C.rose, '#F0EDE8'], false); boom(s.parts, at(i), -60, 9, 170, ['#7A7F94'], true); } go('flat'); }
        } else if (s.mode === 'flat') { if (s.m > 0.8) now.slip(); }
        else { boom(s.parts, s.x, 20 - ease(s.m / 1.5) * high, 2, 130, [C.orange, C.pink], false); if (s.m > 1.5) { s.t = 0; now.finish(); } }
      }
      const aims = s.mode === 'aim' || s.mode === 'beam' || s.mode === 'plunge';
      if (!still) s.x = glide(s.x, aims && now.move.current !== null ? at(s.pick) : s.mode === 'wait' ? Math.sin(s.t * 0.9) * side * 0.35 : 0, aims ? 16 : 3, raw);
      s.at = glide(s.at, view.w * (!small && over ? 0.69 : 0.5), 5, raw);
    };

    const draw = () => {
      const s = sim.current, now = run.live.current, { phase: ph, q: { current: q } } = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(C.violet, col.night ? 0.12 : 0.18); ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = col.night ? '#F0EDE8' : C.violet;
      for (let i = 0; i < 80; i++) { ctx.globalAlpha = 0.25 + hash(i) * 0.5; const r = 1.2 + hash(i + 3) * 2; ctx.fillRect(hash(i + 1) * view.w, (hash(i + 2) * view.h + s.t * (6 + hash(i) * 16)) % view.h, r, r); }
      ctx.globalAlpha = 1;
      if (s.bang) { ctx.fillStyle = alpha(C.orange, s.bang * 0.2); ctx.fillRect(0, 0, view.w, view.h); }
      ctx.translate(s.at + (Math.random() - 0.5) * s.shake, lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k);

      // la Terre, la station et son bouclier
      ctx.fillStyle = alpha(C.sky, 0.18); ctx.beginPath(); ctx.arc(0, 1240, 1190, 0, 7); ctx.fill();
      ctx.fillStyle = C.blue; ctx.beginPath(); ctx.arc(0, 1240, 1172, 0, 7); ctx.fill();
      ctx.fillStyle = alpha(C.green, 0.9); for (const [x, y, rx, ry] of [[-330, 128, 130, 14], [60, 92, 90, 12], [380, 146, 110, 16]] as const) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }
      ctx.save(); ctx.translate(side / 2, 8); ctx.scale(0.48, 0.48); ctx.translate(-100, 0); station.draw(ctx); ctx.restore();
      const hurt = s.mode === 'flat' ? 1 : 0, wide = Math.min(half + 60, side * 1.75);
      ctx.strokeStyle = hurt ? C.rose : C.mint; ctx.lineWidth = hurt ? 9 : 5; ctx.globalAlpha = hurt ? 0.9 : 0.35 + 0.5 * (now.lives / now.maxLives);
      ctx.beginPath(); ctx.ellipse(0, 78, wide, 138, 0, Math.PI, 0); ctx.stroke();
      ctx.globalAlpha = hurt ? 0.16 : 0.09; ctx.fillStyle = hurt ? C.rose : C.mint; ctx.fill(); ctx.globalAlpha = 1;

      // laser
      const ry = -22, spare = s.mode === 'boost', y1 = fall(s.hunt, s.pick);
      const ray = (x: number, x2: number, y2: number, w: number, tint: string) => { ctx.lineCap = 'round'; for (const [f, c] of [[1, alpha(tint, 0.5)], [0.4, '#F0EDE8']] as const) { ctx.strokeStyle = c; ctx.lineWidth = w * f; ctx.beginPath(); ctx.moveTo(x, ry - 76); ctx.lineTo(x2, y2); ctx.stroke(); } ctx.lineCap = 'butt'; };
      if (s.mode === 'beam') {
        const good = !!q && Number(now.move.current) === q.goal;
        ray(s.x, at(s.pick), y1 + 44, 20, good ? C.mint : C.rose);
        if (!good) { ctx.strokeStyle = alpha(C.rose, 0.8); ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(at(s.pick), y1 + 44); ctx.lineTo(at(s.pick) + (s.pick === 2 ? -260 : 260), y1 + 190); ctx.stroke(); }
      }
      if (spare && s.m > 0.3) for (let i = 0; i < 3; i++) ray(s.x, at(i), fall(0.25, i) + 40, 15, C.mint);

      // météores
      const seen = q && ph !== 'intro' && ph !== 'won' && (s.mode === 'wait' || s.mode === 'aim' || s.mode === 'beam' || s.mode === 'plunge' || s.mode === 'flat');
      if (seen || spare) {
        const told = ph === 'slip' || ph === 'ko', down = s.mode === 'flat';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = "500 31px 'DM Mono', monospace";
        for (let i = 0; i < 3; i++) {
          const v = spare ? null : q!.choices[i]!, x = at(i), y = down ? TOP + 34 : fall(spare ? 0.25 : s.hunt, i), pop = still ? 1 : spare ? ease(s.m / 0.25) : s.mode === 'wait' ? ease(s.m / 0.3) : 1;
          if (down && !told) continue; // après le choc, la correction remontre la vague
          ctx.save(); ctx.translate(x, y - (1 - pop) * 120); ctx.globalAlpha = pop * (told && v !== q!.goal ? 0.45 : 1);
          if (!down) for (const [len, w, c] of [[120, 40, C.orange], [74, 26, '#F0EDE8']] as const) { const l = len * (s.mode === 'plunge' ? 1.5 : 0.75 + (still ? 0 : Math.sin(s.t * 13 + i) * 0.08)); ctx.fillStyle = alpha(c, 0.55); ctx.beginPath(); ctx.moveTo(-w, -20); ctx.quadraticCurveTo(0, -30 - l, 0, -36 - l); ctx.quadraticCurveTo(0, -30 - l, w, -20); ctx.fill(); }
          ctx.save(); if (!still && !told) ctx.rotate(Math.sin(s.t * 0.8 + i) * 0.25); rocks[i]!.draw(ctx); ctx.restore();
          if (v !== null) { const text = show(v); ctx.fillStyle = told && v === q!.goal ? C.green : '#F0EDE8'; ctx.beginPath(); ctx.roundRect(-text.length * 9.5 - 12, -23, text.length * 19 + 24, 46, 14); ctx.fill(); ctx.fillStyle = '#1A1D27'; ctx.fillText(text, 0, 2); }
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      // la fusée, nez vers le haut
      const lift = s.mode === 'home' ? (ph === 'won' ? 90 + (still ? 0 : Math.sin(s.t * 1.6) * 14) : Math.sin(clamp(s.m / 1.5) * Math.PI * 0.94) * high * 0.75 + 90 * clamp(s.m / 1.5)) : 0;
      ctx.save(); ctx.translate(s.x, ry - lift + (still ? 0 : Math.sin(s.t * 3) * 3)); ctx.rotate(-Math.PI / 2 + (still ? 0 : s.mode === 'home' && ph === 'play' ? s.m * 4.19 : 0)); ctx.scale(0.62, 0.62); ctx.translate(85, 0);
      const flame = 46 + Math.random() * 26; ctx.fillStyle = C.orange; ctx.beginPath(); ctx.moveTo(-164, -16); ctx.lineTo(-164 - (still ? 50 : flame), 0); ctx.lineTo(-164, 16); ctx.fill();
      rocket.draw(ctx); ctx.restore();
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [rocket.img, station.img, ...rocks.map((r) => r.img)] };
  }, [phase, left, lives, shown]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const failed = run.q.current, trap = failed?.traps.find(([v]) => String(v) === run.moved)?.[1];
  return (
    <GameStage
      stage={stage} name="vs-stage gf-stage" label="La fusée défend la station contre les météores" words={['ALERTE', 'MÉTÉORES']} onBack={onBack}
      pitch={<>Défends la station ! <strong>Calcule, puis tire sur le météore qui porte le résultat</strong> : il explose et détruit toute la vague. Sur les autres, le laser ricoche. Une erreur coûte une vie.</>}
      desk={
        <FinaleDesk
          run={run} start="Défendre la station" group="Résultat du calcul" ask={shown?.ask ?? ''}
          moves={((phase === 'won' ? null : shown ?? run.q.current)?.choices ?? [0, 0, 0]).map((v, i) => ({ id: String(v), label: v ? show(v) : '…', key: '←↑→'[i]!, color: [C.orange, C.pink, C.sky][i]! }))}
        />
      }
    >
      <FinaleHud run={run} label={left === 0 ? 'Station sauvée !' : `Encore ${left} ${left > 1 ? 'vagues' : 'vague'}`} value={GOAL - left} max={GOAL} />
      <FinaleResult
        run={run} ranks={FUSEE_RANKS} onStart={onStart} onReplay={onReplay} title={run.moved ? 'RICOCHET' : 'TROP TARD'}
        text={failed && <>{trap ?? 'Mets la virgule sous la virgule : unités sous unités, dixièmes sous dixièmes.'} <strong>{failed.ask} = {show(failed.goal)}</strong>.</>}
      />
    </GameStage>
  );
}
