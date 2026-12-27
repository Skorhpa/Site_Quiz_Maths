import { useRef } from 'react';
import { C } from './ProportionnaliteVividKit';
import {
  GameStage, alpha, boom, clamp, confetti, drawParticles, drawStars, ease, hash, reducedMotion, stepParticles, useScene, useStage,
  type Particle,
} from './MiniGameKit';
import { FinaleDesk, FinaleHud, FinaleResult, useFinale, type FinaleProps } from './MiniGameFinale';
import { catSprite, newClaim, type Claim } from './chatKit';

/**
 * Final de « Chat perché » : le chat fuit de toit en toit devant un nuage de pluie. Chaque passerelle porte une égalité à
 * tester pour une valeur de x : vraie, la passerelle tient et on fonce ; fausse, elle va céder et il faut bondir. Foncer
 * sur une égalité fausse finit à l'eau ; bondir au-dessus d'une passerelle solide finit dans une mouette.
 *
 * Repère du monde : les toits sont à y = 0 ; la passerelle i va de x = i × PITCH à i × PITCH + GAP.
 */

const GOAL = 9;              // passerelles à franchir
const PITCH = 600, GAP = 270;
const WAIT = -52;            // le chat s'arrête à cette distance de la passerelle
const WATER = 62;
const TIMES = [17, 16, 15] as const; // secondes avant l'arrivée du nuage
const Z = 0.8;               // taille du chat
export const CHAT_RANKS = ['de gouttière', 'de balcon', 'des toits', 'de gala', 'de cirque', 'de légende', 'aux neuf vies'].map((of) => `Chat ${of}`);

type Mode = 'rest' | 'wait' | 'ride' | 'leap' | 'dash' | 'crack' | 'wet' | 'gull' | 'dizzy' | 'rain' | 'home';
/** n : passerelle à franchir ; hunt : approche du nuage, de 0 à 1 ; bx : position du nuage par rapport au chat. */
interface Sim { t: number; m: number; mode: Mode; x: number; y: number; r: number; vy: number; n: number; hunt: number; bx: number; parts: Particle[]; shake: number; slow: number; cam: number; wait: number }
const freshSim = (): Sim => ({ t: 0, m: 0, mode: 'rest', x: WAIT, y: 0, r: 0, vy: 0, n: 0, hunt: 0, bx: NaN, parts: [], shake: 0, slow: 0, cam: NaN, wait: 0 });

export function ChatFinale({ bonuses, onWin, onBack, onStart, onReplay }: FinaleProps) {
  const stage = useStage();
  const { view } = stage;
  const sim = useRef<Sim>(freshSim());
  const small = view.w < 720, still = reducedMotion();
  const run = useFinale<Claim>(stage, {
    goal: GOAL, bonuses, make: newClaim, id: (q) => `${q.left.text}=${q.right.text} ${q.x}`, onWin, double: 'Les bottes te font sauter un toit !',
    lesson: (q) => `Pour x = ${q.x}, ${q.left.at(q.x)} ${q.holds ? '=' : '≠'} ${q.right.at(q.x)} : ${q.left.text} = ${q.right.text} est ${q.holds ? 'vraie' : 'fausse'}`,
    right: (q, move) => (move === 'true') === q.holds,
    keys: { ArrowRight: () => 'true', ArrowUp: () => 'false' },
    onPlay: (reset) => {
      const s = sim.current;
      if (reset) sim.current = { ...freshSim(), cam: s.cam };
      else Object.assign(s, { mode: 'rest', m: 0, x: s.n * PITCH + WAIT, y: 0, r: 0, vy: 0, hunt: 0 });
    },
  });
  const { phase, left, lives, shown } = run;

  // ── Scène ──────────────────────────────────────────────────────────────────
  useScene(stage, (ctx, dpr, col) => {
    const cat = catSprite();
    const lane = view.top + view.field * 0.74, k = clamp(view.w / 1080, 0.6, 1.05), vw = view.w / k, res = Math.min(dpr, 1.5);
    const dark = col.night ? '#1F2330' : '#7A7F94';

    // ville au loin, peinte une fois sur une bande qui se répète
    const count = Math.ceil(vw / 92) + 1, band = count * 92, city = document.createElement('canvas');
    city.width = Math.ceil(band * k * res); city.height = Math.ceil(330 * k * res);
    const g = city.getContext('2d')!;
    g.scale(k * res, k * res);
    for (const [layer, tall, tint] of [[0, 190, 0.24], [1, 110, 0.36]] as const) for (let i = 0; i < count; i++) {
      const h = tall * (0.5 + hash(i + layer * 40) * 0.75), w = 92 - hash(i + 4) * 16;
      g.fillStyle = alpha(layer ? C.blue : C.violet, tint); g.fillRect(i * 92, 250 - h, w, h + 90);
      if (layer) for (let a = 0; a < 2; a++) for (let b = 0; b * 40 < h - 20; b++) { g.fillStyle = hash(i * 9 + a * 5 + b) < 0.5 ? alpha(C.orange, col.night ? 0.7 : 0.4) : alpha('#F0EDE8', 0.15); g.fillRect(i * 92 + 14 + a * 32, 250 - h + 14 + b * 40, 16, 20); }
    }

    const step = (raw: number) => {
      const s = sim.current, now = run.live.current, { phase: ph } = now, q = now.q.current;
      s.slow = Math.max(0, s.slow - raw);
      const dt = s.slow > 0 ? raw * 0.3 : raw;
      s.t += dt; s.m += dt;
      s.shake = Math.max(0, s.shake - raw * 22);
      s.parts = stepParticles(s.parts, dt);
      const go = (mode: Mode) => { s.mode = mode; s.m = 0; };
      const edge = s.n * PITCH, over = ph === 'slip' || ph === 'ko' || ph === 'won';
      const hit = () => { const { twin } = now.hit(); boom(s.parts, s.x, -20, twin ? 60 : 30, twin ? 460 : 320, [C.mint, C.orange, '#F0EDE8'], false); s.shake = 5; };

      if (still) {
        s.n = GOAL - now.left; s.x = s.n * PITCH + (ph === 'won' ? 120 : over ? GAP / 2 : WAIT); s.y = 0; s.r = 0; s.hunt = 0;
        s.mode = ph === 'won' ? 'home' : ph === 'play' ? 'wait' : over ? 'dizzy' : 'rest'; s.m = 1;
      } else if (ph === 'won') {
        s.y = Math.abs(Math.sin(s.t * 5)) * 24; s.r = 0;
        s.wait = confetti(s.parts, s.wait - dt, s.x + (Math.random() - 0.5) * 460, -110 - Math.random() * 110);
      } else if (ph === 'play') {
        if (s.mode === 'rest') { if (s.m > 0.25) { now.next(); s.hunt = 0; go('wait'); } }
        else if (s.mode === 'wait') {
          const move = now.move.current;
          if (move && q) go(move === 'true' ? (q.holds ? 'ride' : 'crack') : q.holds ? 'gull' : 'leap');
          else { s.hunt += dt / (TIMES[now.level]! * now.ease); if (s.hunt >= 1) go('rain'); }
        } else if (s.mode === 'ride') {
          s.x += Math.min(640, 180 + s.m * 1500) * dt;
          if (s.x > edge + GAP) { hit(); go('dash'); }
        } else if (s.mode === 'leap') { // la passerelle cède sous lui
          const u = clamp(s.m / 0.75);
          s.x = edge + WAIT + u * (GAP + 50 - WAIT); s.y = 4 * u * (1 - u) * 125; s.r = u * Math.PI * 2;
          if (s.m - dt <= 0.3 && s.m > 0.3) boom(s.parts, edge + GAP / 2, 14, 24, 220, [C.orange, '#7A7F94'], true);
          if (u === 1) { s.y = 0; s.r = 0; hit(); go('dash'); }
        } else if (s.mode === 'dash') { // jusqu'à la passerelle suivante, ou jusqu'à la maison
          const n = GOAL - now.left, to = n * PITCH + (n === GOAL ? 120 : WAIT);
          s.x = Math.min(to, s.x + Math.max(90, Math.min(760, (to - s.x) * 5)) * dt);
          if (s.x === to) { s.n = n; go(n === GOAL ? 'home' : 'rest'); }
        } else if (s.mode === 'home') { if (s.m > 0.25) now.finish(); }
        else if (s.mode === 'crack') {
          if (s.x < edge + GAP / 2) { s.x += Math.min(520, 160 + s.m * 1200) * dt; if (s.x >= edge + GAP / 2) { s.slow = 0.3; s.shake = 12; s.m = 0; boom(s.parts, s.x, 8, 30, 260, [C.orange, '#F0EDE8'], false); } }
          else { s.vy += 1100 * dt; s.y -= s.vy * dt; s.r += 1.6 * dt; if (s.y < -WATER - 30) { s.shake = 14; boom(s.parts, s.x, WATER, 90, 460, [C.sky, C.blue, '#F0EDE8'], false); go('wet'); } }
        } else if (s.mode === 'wet') { s.y = -WATER - 34 + Math.sin(s.t * 3) * 3; s.r = Math.sin(s.t * 2.4) * 0.1; if (s.m > 1) now.slip(); }
        else if (s.mode === 'gull') {
          const u = Math.min(s.m / 0.4, 1), v = clamp((s.m - 0.4) / 0.35);
          s.x = edge + WAIT + u * (GAP / 2 - WAIT); s.y = (1 - (1 - u) ** 2) * 105 * (1 - v * v); s.r = -v * 1.35;
          if (s.m - dt <= 0.4 && s.m > 0.4) { s.slow = 0.25; s.shake = 12; boom(s.parts, s.x + 50, -200, 26, 260, ['#F0EDE8'], false); }
          if (v === 1) { s.shake = 10; boom(s.parts, s.x, 0, 14, 180, ['#7A7F94'], true); go('dizzy'); }
        } else if (s.mode === 'dizzy') { if (s.m > 0.8) now.slip(); }
        else if (s.mode === 'rain') { s.r = Math.sin(s.m * 40) * 0.05; if (s.m > 1.5) now.slip(); }
      }
      const glide = (a: number, b: number, speed: number) => (Number.isNaN(a) || still ? b : a + (b - a) * Math.min(1, raw * speed));
      const back = -vw * (small ? 0.24 : 0.3) - 40, busy = s.mode === 'ride' || s.mode === 'leap' || s.mode === 'dash' || s.mode === 'home' || ph === 'won' || ph === 'intro';
      s.bx = glide(s.bx, busy ? back - 160 : s.mode === 'rain' ? 0 : back + (-46 - back) * s.hunt, 4);
      s.cam = glide(s.cam, s.x - vw * (!small && over ? 0.62 : small ? 0.24 : 0.3), 6);
    };

    /** Une passerelle ; `break_` de 0 à 1 quand elle cède. */
    const bridge = (x: number, text: string, break_: number) => {
      for (const half of break_ > 0 ? [-1, 1] : [0]) {
        ctx.save(); ctx.translate(x + GAP / 2, 0);
        if (half) { ctx.translate(half * GAP / 2, 0); ctx.rotate(half * -1.35 * ease(break_)); ctx.translate(-half * GAP / 2, 0); ctx.beginPath(); ctx.rect(half < 0 ? -GAP / 2 - 9 : 0, -9, GAP / 2 + 9, 80); ctx.clip(); }
        ctx.fillStyle = C.orange; ctx.beginPath(); ctx.roundRect(-GAP / 2 - 8, 0, GAP + 16, 42, 7); ctx.fill();
        ctx.fillStyle = alpha('#1A1D27', 0.2); ctx.fillRect(-GAP / 2 - 8, 35, GAP + 16, 7);
        if (text) { ctx.fillStyle = '#0F1117'; ctx.font = `500 ${text.length > 15 ? 24 : 27}px 'DM Mono', monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 19); }
        else { ctx.fillStyle = alpha('#1A1D27', 0.25); for (let i = -2; i <= 2; i++) ctx.fillRect(i * 48 - 2, 4, 4, 28); }
        ctx.restore();
      }
    };

    const draw = () => {
      const s = sim.current, { phase: ph, q: { current: q }, move } = run.live.current, storm = s.mode === 'rain' ? 1 : s.hunt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(col.night ? C.violet : C.sky, col.night ? 0.13 : 0.32); ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = '#F0EDE8';
      if (col.night) for (let i = 0; i < 50; i++) { ctx.globalAlpha = 0.2 + hash(i) * 0.5; ctx.fillRect(hash(i + 1) * view.w, view.top - 20 + hash(i + 2) * view.field * 0.7, 2, 2); }
      ctx.globalAlpha = 0.9; ctx.fillStyle = col.night ? '#F0EDE8' : C.orange; ctx.beginPath(); ctx.arc(view.w * 0.56, lane - 160 * k, 30 * k, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      const shift = (((s.cam * 0.35) % band) + band) % band;
      for (let i = 0; i < 2; i++) ctx.drawImage(city, (i * band - shift) * k, lane - 230 * k, band * k, 330 * k);

      ctx.translate((Math.random() - 0.5) * s.shake, lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k); ctx.translate(-s.cam, 0);
      const x0 = s.cam - 40, x1 = s.cam + vw + 40, wet = s.mode === 'wet';
      const water = (top: number, tint: string) => { ctx.fillStyle = tint; ctx.beginPath(); ctx.moveTo(x0, 900); for (let x = x0; x <= x1 + 20; x += 20) ctx.lineTo(x, top + Math.sin(x / 26 + s.t * 3) * 3); ctx.lineTo(x1 + 20, 900); ctx.fill(); };
      water(WATER, alpha(C.sky, 0.5));

      // passerelles, de part et d'autre de celle du moment
      const falling = q && !q.holds && (s.mode === 'leap' ? clamp((s.m - 0.28) / 0.4) : s.mode === 'crack' ? (s.x >= s.n * PITCH + GAP / 2 ? clamp(s.m / 0.4) : 0) : wet || (ph !== 'play' && move.current === 'true') ? 1 : 0);
      const dropped = s.mode === 'dash' && q && !q.holds;
      for (let i = Math.max(0, Math.floor(x0 / PITCH)); i < GOAL && i * PITCH < x1; i++) {
        const mine = i === s.n;
        if (mine && dropped) continue;
        bridge(i * PITCH, mine && q && s.mode !== 'rest' && ph !== 'intro' ? `${q.left.text} = ${q.right.text}` : '', mine && falling ? falling : 0);
      }

      // toits
      for (let i = Math.floor((x0 - GAP) / PITCH); i * PITCH + GAP < x1 && i < GOAL; i++) {
        const from = i < 0 ? x0 : i * PITCH + GAP, to = i < 0 ? 0 : i === GOAL - 1 ? GOAL * PITCH + 1400 : (i + 1) * PITCH;
        ctx.fillStyle = dark; ctx.fillRect(from, 0, to - from, 900);
        for (let w = Math.ceil(from / 60) * 60 + 18; w < Math.min(to, x1) - 30; w += 60) { ctx.fillStyle = hash(w) < 0.5 ? alpha(C.orange, col.night ? 0.7 : 0.45) : alpha('#F0EDE8', 0.14); ctx.fillRect(w, 34, 22, 27); }
        ctx.fillStyle = [C.rose, C.violet, C.blue][((i % 3) + 3) % 3]!; ctx.fillRect(from - 8, 0, to - from + 16, 14);
        ctx.fillStyle = alpha('#1A1D27', 0.2); ctx.fillRect(from - 8, 10, to - from + 16, 4);
        if (i >= 0 && i < GOAL - 1 && hash(i + 3) > 0.35) { ctx.fillStyle = dark; ctx.fillRect(from + 70, -46, 36, 46); ctx.fillStyle = C.rose; ctx.fillRect(from + 65, -53, 46, 9); }
      }
      // la maison du chat
      const home = GOAL * PITCH + 270;
      ctx.fillStyle = C.violet; ctx.beginPath(); ctx.moveTo(home - 56, 0); ctx.lineTo(home - 56, -76); ctx.lineTo(home, -120); ctx.lineTo(home + 56, -76); ctx.lineTo(home + 56, 0); ctx.fill();
      ctx.fillStyle = '#0F1117'; ctx.beginPath(); ctx.arc(home, -36, 26, Math.PI, 0); ctx.lineTo(home + 26, 0); ctx.lineTo(home - 26, 0); ctx.fill();
      ctx.fillStyle = C.pink; ctx.beginPath(); ctx.moveTo(home - 72, -68); ctx.lineTo(home, -128); ctx.lineTo(home + 72, -68); ctx.lineTo(home + 62, -58); ctx.lineTo(home, -110); ctx.lineTo(home - 62, -58); ctx.fill();

      // le chat sur son monocycle
      const fun = s.mode === 'wait' && !still ? Math.sin(s.t * 5) * 0.04 : 0, lying = s.mode === 'dizzy' && ph !== 'won';
      ctx.save(); ctx.translate(s.x, -s.y); ctx.scale(Z, Z);
      if (wet) ctx.translate(0, 34);
      ctx.translate(0, -20); ctx.rotate(lying ? -1.35 : s.r + fun + (s.mode === 'ride' || s.mode === 'dash' ? 0.12 : 0)); ctx.translate(0, 20);
      if (!wet) {
        ctx.strokeStyle = '#7A7F94'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, -52); ctx.stroke();
        ctx.strokeStyle = C.mint; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, -20, 17.5, 0, 7); ctx.stroke();
        ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 3; i++) { const d = s.x / 16 + (i * Math.PI) / 3; ctx.moveTo(Math.cos(d) * 17, -20 + Math.sin(d) * 17); ctx.lineTo(-Math.cos(d) * 17, -20 - Math.sin(d) * 17); } ctx.stroke();
      }
      cat.draw(ctx); ctx.restore();
      if (wet) { ctx.save(); ctx.beginPath(); ctx.rect(s.n * PITCH, 0, GAP, 900); ctx.clip(); water(WATER + 6, alpha(C.sky, 0.85)); ctx.restore(); }
      if (lying) drawStars(ctx, s.x - 92, -s.y - 52, s.t);
      if (s.mode === 'gull' || (lying && move.current === 'false')) { // la mouette
        const fly = s.mode === 'gull' ? clamp(s.m / 0.4) : 1, gx = s.n * PITCH + GAP / 2 + 60 + (1 - fly) * 260, gy = -205 - (lying ? 6 : 0), flap = still ? 0.4 : Math.sin(s.t * 16);
        ctx.strokeStyle = '#F0EDE8'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(gx - 44, gy - flap * 22); ctx.quadraticCurveTo(gx - 20, gy - 16, gx, gy); ctx.quadraticCurveTo(gx + 20, gy - 16, gx + 44, gy - flap * 22); ctx.stroke(); ctx.lineCap = 'butt';
        ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.ellipse(gx, gy + 6, 24, 13, 0, 0, 7); ctx.fill();
        ctx.fillStyle = C.orange; ctx.beginPath(); ctx.moveTo(gx - 22, gy); ctx.lineTo(gx - 40, gy + 7); ctx.lineTo(gx - 21, gy + 11); ctx.fill(); ctx.fillStyle = '#1A1D27'; ctx.fillRect(gx - 17, gy, 5, 5);
      }

      // le nuage de pluie, plus sombre à mesure qu'il approche
      if (ph !== 'intro' && ph !== 'won') {
        const cx = s.x + s.bx, cy = -168 + (still ? 0 : Math.sin(s.t * 2) * 4);
        ctx.strokeStyle = alpha(C.sky, 0.8); ctx.lineWidth = 3; ctx.beginPath();
        for (let i = 0; i < (s.mode === 'rain' ? 26 : 12); i++) { const px = cx - 52 + hash(i) * 104, py = cy + 24 + ((hash(i + 2) * 150 + s.t * 420) % 150); ctx.moveTo(px, py); ctx.lineTo(px - 3, py + 12); }
        ctx.stroke();
        ctx.fillStyle = '#7A7F94'; ctx.beginPath(); ctx.arc(cx - 40, cy + 4, 24, 0, 7); ctx.arc(cx - 8, cy - 14, 32, 0, 7); ctx.arc(cx + 32, cy, 27, 0, 7); ctx.rect(cx - 40, cy + 2, 72, 26); ctx.fill();
        ctx.fillStyle = alpha('#1A1D27', 0.15 + storm * 0.35); ctx.fill();
        ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.arc(cx - 8, cy, 7, 0, 7); ctx.arc(cx + 20, cy, 7, 0, 7); ctx.fill();
        ctx.fillStyle = '#1A1D27'; ctx.fillRect(cx - 7, cy - 3, 5, 6); ctx.fillRect(cx + 21, cy - 3, 5, 6);
        ctx.strokeStyle = '#1A1D27'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - 18, cy - 13); ctx.lineTo(cx - 2, cy - 7); ctx.moveTo(cx + 30, cy - 13); ctx.lineTo(cx + 14, cy - 7); ctx.stroke();
      }
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [cat.img] };
  }, [phase, left, lives, shown]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const failed = run.q.current;
  return (
    <GameStage
      stage={stage} name="ch-stage gf-stage" label="Le chat fuit par les toits" words={['GRANDE', 'CAVALE']} onBack={onBack}
      pitch={<>La pluie arrive ! <strong>Teste l'égalité</strong> de chaque passerelle : si elle est vraie, la passerelle tient, fonce. Si elle est fausse, elle va céder, bondis. Une erreur coûte une vie.</>}
      desk={
        <FinaleDesk
          run={run} start="S'enfuir" group="L'égalité est-elle vraie ?" ask={shown ? `${shown.left.text} = ${shown.right.text} si x = ${shown.x}` : ''}
          moves={[{ id: 'true', label: 'Vraie, foncer', key: '→', color: C.green }, { id: 'false', label: 'Fausse, bondir', key: '↑', color: C.pink }]}
        />
      }
    >
      <FinaleHud run={run} label={left === 0 ? 'À la maison !' : `Maison à ${left} ${left > 1 ? 'toits' : 'toit'}`} value={GOAL - left} max={GOAL} />
      <FinaleResult
        run={run} ranks={CHAT_RANKS} onStart={onStart} onReplay={onReplay} title={!run.moved ? 'TREMPÉ' : run.moved === 'true' ? 'PLOUF' : 'MOUETTE'}
        text={failed && <>Pour x = {failed.x}, à gauche : <strong>{failed.left.work(failed.x)}</strong>, à droite : <strong>{failed.right.work(failed.x)}</strong>. {failed.holds ? 'Les deux membres ont la même valeur : l’égalité est vraie, il fallait foncer.' : 'Les deux valeurs sont différentes : l’égalité est fausse, il fallait bondir.'}</>}
      />
    </GameStage>
  );
}
