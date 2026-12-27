import { useRef } from 'react';
import { C } from './ProportionnaliteVividKit';
import { GameStage, alpha, boom, clamp, confetti, drawParticles, drawStars, ease, hash, reducedMotion, useScene, useStage } from './MiniGameKit';
import { FinaleDesk, FinaleHud, FinaleResult, glide, newBeat, tick, useFinale, type Beat, type FinaleProps } from './MiniGameFinale';
import { FAT, drawCaterpillar, droneSprite, newHole, size, times, truckSprite, type Hole } from './chenilleKit';

/**
 * Final de « Méga chenille » : le camion de pastèques ne freine plus et la route est pleine de trous. Avant qu'il arrive
 * au trou, le rayon doit donner à la chenille la bonne longueur : trop courte, elle tombe et le camion aussi ; trop
 * longue, elle fait une bosse et le camion s'envole.
 *
 * Repère du monde : le trou n va de n × SPAN à n × SPAN + GAP ; dessus de la route à y = 0.
 */

const GOAL = 10;             // trous à boucher
const GAP = 240;
const SPAN = 1000;           // distance entre deux trous
const WATER = 80;
const TIMES = [12, 12, 12] as const; // secondes avant le trou
const SIDE = 100;            // le camion attend une réponse jusqu'à cette distance du trou
export const CHENILLE_RANKS = ['Petit œuf', 'Jeune chenille', 'Chenille rapide', 'Super chenille', 'Méga chenille', 'Papillon', 'Papillon royal'];

type Mode = 'rest' | 'wait' | 'zap' | 'cross' | 'boost' | 'crash' | 'flat' | 'home';
/** x, y, r : le camion ; n : trou en cours ; v : taille de la chenille, 1 = pile le trou ; drop : sa chute ; from : départ du camion. */
interface Sim extends Beat { mode: Mode; x: number; y: number; r: number; n: number; to: number; v: number; aim: number; drop: number; hunt: number; from: number; cx: number; at: number; down: boolean }
const freshSim = (): Sim => ({ ...newBeat(), mode: 'rest', x: NaN, y: 0, r: 0, n: 0, to: 0, v: 0.4, aim: 0, drop: 0, hunt: 0, from: 0, cx: NaN, at: NaN, down: false });

export function ChenilleFinale({ bonuses, onWin, onReplay, onBack, onStart }: FinaleProps) {
  const stage = useStage(), { view } = stage;
  const sim = useRef<Sim>(freshSim());
  const small = view.w < 720, still = reducedMotion();
  const run = useFinale<Hole>(stage, {
    goal: GOAL, bonuses, make: newHole, id: (q) => `${q.digits} ${q.low} ${q.power}`, lesson: (q) => `${size(q, 0)} ${times(q.power)} = ${size(q, q.power)}`, onWin, double: 'Turbo : le camion saute le trou suivant !',
    right: (q, move) => Number(move) === q.power,
    keys: { ArrowLeft: (q) => String(q.choices[0]), ArrowUp: (q) => String(q.choices[1]), ArrowRight: (q) => String(q.choices[2]) },
    onPlay: (reset) => { const s = sim.current; if (reset) sim.current = { ...freshSim(), at: s.at }; else Object.assign(s, { mode: 'rest', m: 0, hunt: 0, x: NaN, y: 0, r: 0, drop: 0, down: false }); },
  });
  const { phase, left, lives, shown } = run;

  // ── Scène ──────────────────────────────────────────────────────────────────
  useScene(stage, (ctx, dpr, col) => {
    const truck = truckSprite(), drone = droneSprite();
    const k = clamp(view.w / 1080, 0.6, 1.05), half = view.w / k / 2, lane = view.top + view.field * (small ? 0.7 : 0.66);
    const START = Math.min(470, half - 10), HOVER = 84; // place du camion et hauteur de la chenille, avant la réponse
    /** Taille dessinée : on voit bien « trop petite » ou « trop grande » sans que la chenille sorte de l'écran. */
    const look = (power: number) => (power === 0 ? 1 : power < 0 ? [0.5, 0.36, 0.26][Math.min(2, -power - 1)]! : [1.5, 1.7, 1.85][Math.min(2, power - 1)]!);

    // collines, peintes une fois et répétées
    const hills = document.createElement('canvas'), res = Math.min(dpr, 1.5), tile = 780 * k, tall = 210 * k;
    hills.width = Math.ceil(tile * res); hills.height = Math.ceil(tall * res);
    const h = hills.getContext('2d')!;
    h.scale(res * k, res * k);
    for (const [layer, up, tint] of [[0, 165, 0.24], [1, 96, 0.4]] as const) {
      h.fillStyle = alpha(layer ? C.blue : C.violet, tint); h.beginPath(); h.moveTo(0, 212);
      for (let i = 0; i <= 6; i++) { h.lineTo(i * 130, 210 - up * 0.3); if (i < 6) h.lineTo((i + 0.5) * 130, 210 - up * (0.6 + hash(i + layer * 40) * 0.6)); }
      h.lineTo(780, 212); h.fill();
    }

    const step = (raw: number) => {
      const s = sim.current, now = run.live.current, { phase: ph } = now, q = now.q.current;
      const dt = tick(s, raw), go = (mode: Mode) => { s.mode = mode; s.m = 0; };
      const over = ph === 'slip' || ph === 'ko' || ph === 'won', bx = s.n * SPAN, rough = () => (still ? 0 : -Math.abs(Math.sin(s.x / 13)) * 2.5);
      if (Number.isNaN(s.x)) s.x = bx - START;

      if (still) {
        s.n = GOAL - now.left; s.x = s.n * SPAN - (ph === 'won' ? 300 : START * 0.8); s.m = 1; s.drop = 0; s.v = q && ph !== 'won' ? look(-q.power) : 0.4;
        s.mode = ph === 'won' ? 'home' : over ? 'flat' : ph === 'play' ? 'wait' : 'rest';
      } else if (ph === 'won') s.wait = confetti(s.parts, s.wait - dt, s.cx + (Math.random() - 0.5) * half * 1.5, -110 - Math.random() * 130);
      else if (ph === 'play') {
        if (s.mode === 'rest') { s.x = glide(s.x, bx - START, 6, raw); if (s.m > 0.3) { now.next(); s.hunt = 0; s.drop = 0; s.from = s.x; s.v = look(-now.q.current!.power); go('wait'); } }
        else if (s.mode === 'wait') {
          s.x = s.from + (bx - SIDE - s.from) * s.hunt; s.y = rough();
          const move = now.move.current;
          if (move !== null && q) { s.aim = Number(move) - q.power; s.from = s.x; boom(s.parts, bx + GAP / 2, -HOVER, 24, 260, [C.magenta, C.violet], false); go('zap'); }
          else { s.hunt += dt / (TIMES[now.level]! * now.ease); if (s.hunt >= 1) { s.aim = -9; s.down = false; go('crash'); } }
        } else if (s.mode === 'zap') { // le rayon, puis la chute de la chenille
          const u = clamp(s.m / 0.4), big = look(s.aim);
          s.v = glide(s.v, big, 13, raw); s.drop = clamp((s.m - 0.4) / 0.26) ** 2;
          s.x += (bx - SIDE - s.x) * Math.min(1, dt * 3);
          if (u === 1 && s.drop === 1) {
            s.v = big;
            if (s.aim === 0) {
              const { left: rest, twin } = now.hit();
              s.shake = 6; s.to = GOAL - rest; s.from = s.x;
              boom(s.parts, bx + GAP / 2, 0, 40, 340, [C.mint, C.green, '#F0EDE8'], false);
              go(!rest ? 'home' : twin ? 'boost' : 'cross');
            } else {
              s.shake = s.aim > 0 ? 18 : 6; s.down = s.aim < 0; s.from = s.x;
              if (s.aim < 0) boom(s.parts, bx + GAP / 2, WATER, 40, 380, [C.sky, '#F0EDE8'], false); else boom(s.parts, bx + GAP / 2, 0, 16, 220, ['#7A7F94'], true);
              go('crash');
            }
          }
        } else if (s.mode === 'cross' || s.mode === 'boost') {
          const twin = s.mode === 'boost', u = clamp(s.m / (twin ? 1.35 : 0.85)), hop = s.to * SPAN - SPAN + GAP / 2; // turbo : saut par-dessus le trou suivant
          s.x = s.from + (s.to * SPAN - START - s.from) * (twin ? u : ease(u * 0.5 + 0.5) * 2 - 1);
          s.y = twin ? -Math.max(0, 1 - ((s.x - hop) / 330) ** 2) * 100 : rough(); s.r = twin ? clamp((s.x - hop) / 330, -1, 1) * 0.25 * (s.y < 0 ? 1 : 0) : 0;
          if (twin) boom(s.parts, s.x - 84, s.y - 26, 2, 140, [C.orange, C.pink], false);
          if (u === 1) { s.n = s.to; s.y = s.r = s.drop = 0; s.v = 0.4; go('rest'); }
        } else if (s.mode === 'crash') {
          if (s.aim > 0) { // une bosse : le camion part en arrière en tournant
            const u = clamp(s.m / 1.05);
            if (s.m < 0.2) s.x = s.from + (bx - 70 - s.from) * clamp(s.m / 0.2);
            else { const f = (u - 0.19) / 0.81; s.x = bx - 70 - 130 * f; s.y = -4 * f * (1 - f) * 190; s.r = -Math.PI * 2 * f + (f === 1 ? 0.3 : 0); }
            if (u === 1) { s.r = -0.12; s.y = 0; s.shake = 20; boom(s.parts, s.x, 0, 24, 230, ['#7A7F94'], true); boom(s.parts, s.x, -60, 40, 420, [C.green, C.rose], false); go('flat'); }
          } else { // rien sous les roues : il tombe à l'eau
            const u = clamp(s.m / 0.95);
            s.x = Math.min(bx + GAP * 0.5, bx - SIDE + u * 300); const f = clamp((u - 0.35) / 0.65);
            s.y = f * f * (WATER + 20); s.r = f * 0.85;
            if (u === 1) { s.shake = 16; boom(s.parts, s.x, WATER, 80, 480, [C.sky, C.blue, '#F0EDE8'], false); go('flat'); }
          }
        } else if (s.mode === 'flat') { if (s.m > 0.8) now.slip(); }
        else { const u = clamp(s.m / 1.6); s.x = s.from + (GOAL * SPAN - 300 - s.from) * ease(u); s.y = rough(); if (u === 1) now.finish(); }
      }
      const follow = s.mode === 'cross' || s.mode === 'boost' || s.mode === 'home' || ph === 'won';
      const home = ph === 'won' || s.mode === 'home' ? Math.min(s.x + 120, GOAL * SPAN - 160) : s.mode === 'cross' || s.mode === 'boost' ? Math.min(s.x + (s.mode === 'boost' ? 150 : START + GAP / 2 - 50), s.to * SPAN + GAP / 2 - 50) : bx + GAP / 2 - 50;
      s.cx = glide(s.cx, home, follow ? 9 : 7, raw);
      s.at = glide(s.at, view.w * (!small && over ? 0.69 : 0.5), 5, raw);
    };

    const draw = () => {
      const s = sim.current, now = run.live.current, { phase: ph, q: { current: q } } = now, bx = s.n * SPAN;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(C.sky, col.night ? 0.1 : 0.26); ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(col.night ? '#F0EDE8' : C.orange, 0.85); ctx.beginPath(); ctx.arc(view.w * 0.2, view.top + (small ? 130 : 78) * k, 28 * k, 0, 7); ctx.fill();
      for (let x = -((((s.cx * k * 0.25) % tile) + tile) % tile); x < view.w; x += tile) ctx.drawImage(hills, x, lane - tall + 50 * k, tile + 1, tall);
      ctx.translate(s.at + (Math.random() - 0.5) * s.shake, lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k); ctx.translate(-s.cx, 0);
      const x0 = s.cx - s.at / k - 30, x1 = s.cx + (view.w - s.at) / k + 30, bottom = (view.h - lane) / k + 20;
      const sea = (y: number, color: string, speed: number) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x0, bottom); for (let x = Math.floor(x0 / 20) * 20; x <= x1 + 20; x += 20) ctx.lineTo(x, y + Math.sin(x / 34 + s.t * speed) * 4); ctx.lineTo(x1, bottom); ctx.fill(); };
      sea(WATER - 6, alpha(C.sky, col.night ? 0.25 : 0.4), 1.4);

      // la route, coupée par les trous
      for (let n = Math.floor(x0 / SPAN); n <= x1 / SPAN + 1; n++) {
        const a = n * SPAN - SPAN + (n - 1 >= 0 && n - 1 < GOAL ? GAP : 0), b = n * SPAN;
        const l = Math.max(a, x0), r = Math.min(b, x1);
        if (r <= l) continue;
        for (let x = Math.ceil((l + 40) / 220) * 220; x < r - 20; x += 220) { ctx.fillStyle = '#7A7F94'; ctx.fillRect(x - 13, 14, 26, bottom); ctx.fillStyle = alpha('#1A1D27', 0.22); ctx.fillRect(x + 2, 14, 11, bottom); }
        ctx.fillStyle = '#7A7F94'; ctx.fillRect(l, 0, r - l, 25); ctx.fillStyle = alpha('#1A1D27', 0.25); ctx.fillRect(l, 15, r - l, 10); ctx.fillStyle = '#F0EDE8'; ctx.fillRect(l, 0, r - l, 5);
        ctx.strokeStyle = alpha(col.night ? '#F0EDE8' : '#7A7F94', col.night ? 0.3 : 0.7); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(l, -24); ctx.lineTo(r, -24); for (let x = Math.ceil(l / 40) * 40; x < r; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, -24); } ctx.stroke();
      }
      // trous déjà bouchés : une chenille dans chacun
      const cat = (x: number, y: number, v: number, wave: number, mood: 'ok' | 'oh') => { const f = (v * GAP) / 300; ctx.save(); ctx.translate(x - 150 * f, y); ctx.scale(f, f); drawCaterpillar(ctx, still ? 0 : s.t, wave, mood); ctx.restore(); };
      const past = s.n - 1;
      if (past >= 0 && past * SPAN + GAP > x0) cat(past * SPAN + GAP / 2, 0, 1, 0, 'ok');
      if (s.mode === 'boost' && s.to * SPAN - SPAN < x1) cat((s.to - 1) * SPAN + GAP / 2, 0, 1, 0, 'ok');

      // l'arrivée : le marché
      const end = GOAL * SPAN;
      if (x1 > end - 260) {
        for (let i = 0; i < 2; i++) {
          const x = end - 150 + i * 190; ctx.fillStyle = '#F0EDE8'; ctx.fillRect(x, -86, 150, 86); ctx.fillStyle = alpha('#1A1D27', 0.16); ctx.fillRect(x, -40, 150, 40);
          for (let j = 0; j < 5; j++) { ctx.fillStyle = j % 2 ? '#F0EDE8' : i ? C.orange : C.rose; ctx.beginPath(); ctx.moveTo(x - 8 + j * 33, -122); ctx.lineTo(x + 25 + j * 33, -122); ctx.lineTo(x + 25 + j * 33, -90); ctx.arc(x + 8.5 + j * 33, -90, 16.5, 0, Math.PI); ctx.fill(); }
          ctx.fillStyle = i ? C.violet : C.green; for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.arc(x + 24 + j * 34, -50, 14, 0, 7); ctx.fill(); }
        }
      }

      // la chenille et le drone
      const hover = ph !== 'intro' && ph !== 'won' && (s.mode === 'wait' || s.mode === 'zap' || s.mode === 'flat' || s.mode === 'crash' || s.mode === 'cross' || s.mode === 'home' || s.mode === 'boost') && !!q;
      const thick = (s.v * GAP * FAT) / 300, mid = bx + GAP / 2, told = ph === 'slip' || ph === 'ko';
      const tooBig = s.v > 1.2 && s.drop === 1, cy = -(HOVER + thick * 0.5) * (1 - s.drop) - (tooBig ? thick - 26 : 0), dy = -HOVER - 78 + (still ? 0 : Math.sin(s.t * 3) * 4);
      if (hover && s.mode !== 'home' && s.mode !== 'cross' && s.mode !== 'boost') {
        if (s.mode === 'zap' && s.drop < 1) { ctx.fillStyle = alpha(C.magenta, 0.35 + Math.random() * 0.2); ctx.beginPath(); ctx.moveTo(mid - 16, dy + 28); ctx.lineTo(mid + 16, dy + 28); ctx.lineTo(mid + s.v * 120, cy + 20); ctx.lineTo(mid - s.v * 120, cy + 20); ctx.fill(); }
        ctx.save(); ctx.translate(mid, dy); ctx.scale(0.8, 0.8); drone.draw(ctx); ctx.restore();
      }
      if (hover && !(s.down && s.drop === 1) && !(s.mode === 'flat' && s.aim === -9 && !still)) cat(mid, cy, s.v, s.drop ? 0 : 3, s.mode === 'zap' || s.mode === 'crash' || told ? (s.aim === 0 && !told ? 'ok' : 'oh') : 'ok');

      // le camion
      const fell = s.mode === 'flat' && s.aim < 0 && !still;
      ctx.save(); ctx.translate(s.x, s.y - 40); ctx.rotate(s.r); ctx.translate(0, 40); truck.draw(ctx); ctx.restore();
      if (s.mode === 'flat' && !fell) drawStars(ctx, s.x + 40, -104, s.t);
      sea(WATER, alpha(C.blue, col.night ? 0.62 : 0.75), -1.9);

      // mesures : la chenille, et le trou quand il est connu
      if (q && ph !== 'intro' && (s.mode === 'wait' || told)) {
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const text = (str: string, y: number, color: string) => { ctx.font = "500 25px 'DM Mono', monospace"; ctx.lineWidth = 8; ctx.lineJoin = 'round'; ctx.strokeStyle = col.bg; ctx.strokeText(str, mid, y); ctx.fillStyle = color; ctx.fillText(str, mid, y); };
        if (!told) text(`${size(q, 0)} cm`, cy + (s.v > 1 ? thick / 2 : -20), col.text);
        const y = told ? -12 : 36; // au-dessus de la route quand le camion est au fond du trou
        ctx.strokeStyle = C.orange; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx + 6, y); ctx.lineTo(bx + GAP - 6, y); for (const [x, w] of [[bx + 6, 9], [bx + GAP - 6, -9]] as const) { ctx.moveTo(x + w, y - 8); ctx.lineTo(x, y); ctx.lineTo(x + w, y + 8); } ctx.stroke();
        text(q.factor || told ? `${size(q, q.power)} cm` : '? cm', told ? -34 : 60, col.night ? C.orange : col.text);
      }
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [truck.img, drone.img] };
  }, [phase, left, lives, shown]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const q = run.q.current, gap = q && run.moved ? Number(run.moved) - q.power : 0, times10 = (p: number) => times(Math.abs(p)).slice(2);
  return (
    <GameStage
      stage={stage} name="vs-stage cg-stage gf-stage" label="Le camion traverse une route pleine de trous" words={['CAMION', 'FOU']} onBack={onBack}
      pitch={<>Le camion n'a plus de freins ! <strong>Donne à la chenille la longueur du trou</strong> avant qu'il arrive : trouve le nombre par lequel multiplier, ou la longueur obtenue. Une erreur coûte une vie.</>}
      desk={
        <FinaleDesk
          run={run} start="Démarrer" group="Réglage du rayon" ask={shown ? (shown.factor ? `${size(shown, 0)} × ? = ${size(shown, shown.power)}` : `${size(shown, 0)} ${times(shown.power)}`) : ''}
          moves={((phase === 'won' ? null : q)?.choices ?? [1, 2, 3]).map((p, i) => ({ id: String(p), label: !q || phase === 'won' ? '…' : q.factor ? times(p) : size(q, p), key: '←↑→'[i]!, color: [C.orange, C.pink, C.sky][i]! }))}
        />
      }
    >
      <FinaleHud run={run} label={left === 0 ? 'Livré !' : `Encore ${left} ${left > 1 ? 'trous' : 'trou'}`} value={GOAL - left} max={GOAL} />
      <FinaleResult
        run={run} ranks={CHENILLE_RANKS} onStart={onStart} onReplay={onReplay} title={gap > 0 ? 'TROP LONGUE' : gap < 0 ? 'TROP COURTE' : 'TROP TARD'}
        text={q && <>{q.power > 0 ? `Multiplier par ${times10(q.power)}, c'est donner à chaque chiffre une place ${times10(q.power)} fois plus grande.` : `Multiplier par ${times(q.power).slice(2)}, c'est diviser par ${times10(q.power)}.`} <strong>{size(q, 0)} {times(q.power)} = {size(q, q.power)}</strong>.</>}
      />
    </GameStage>
  );
}
