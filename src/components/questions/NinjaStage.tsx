import { useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import { pick, randInt, shuffle } from './anglesData';
import {
  Flaps, GameResult, GameStage, alpha, boom, clamp, confetti, drawParticles, ease, hash, reducedMotion, sprite, stepParticles, useScene, useStage,
  type Particle,
} from './MiniGameKit';

/**
 * « Sabre ninja » (Calcul littéral 5ᵉ, écriture simplifiée) : l'expression est un chemin de blocs, barré par des bambous
 * marqués ×. L'élève choisit ceux que le ninja tranche ; il saute les autres. Un × tranché rapproche ses deux voisins :
 * 4 et a donnent 4a, mais 2 et 3 donnent 23, et le chemin explose. Un × oublié arrête le ninja. Trois chemins.
 *
 * Repère du monde : le sol est à y = 0, le premier bloc commence à x = 0, le ninja court sur les blocs.
 */

const B = 60;                // côté d'un bloc
const G = 88;                // largeur du passage occupé par un bambou
const STOP = 58;             // le ninja s'arrête à cette distance du bambou
const START = -96;

const BODY_BOX = [-46, -92, 96, 92] as const;
const NINJA = `
<path d="M-18 -52L-44 -64L-36 -50L-45 -40L-17 -44Z" fill="#FB7185"/>
<path d="M-17 -40H17L21 -14H-21Z" fill="#A78BFA"/><path d="M-20 -22H20L21 -14H-21Z" fill="#FB7185"/>
<circle cx="0" cy="-60" r="27" fill="#A78BFA"/><path d="M-24 -48A27 27 0 0 0 24 -48A34 34 0 0 1 -24 -48Z" fill="#1A1D27" opacity=".2"/>
<path d="M-22 -69H27C29 -60 28 -54 25 -51H-20C-24 -56 -25 -62 -22 -69Z" fill="#F0EDE8"/>
<ellipse cx="4" cy="-60" rx="4.500" ry="6" fill="#1A1D27"/><ellipse cx="18" cy="-60" rx="4.500" ry="6" fill="#1A1D27"/>
<path d="M-3 -70L8 -66M25 -70L15 -66" stroke="#1A1D27" stroke-width="3" stroke-linecap="round"/>
<path d="M-26 -74C-14 -82 14 -82 26 -74L27 -68H-27Z" fill="#FB7185"/>`;

// ── Les expressions ───────────────────────────────────────────────────────────

const isNum = (c: string) => /\d/.test(c);
/** Le × n° i ne peut pas disparaître entre deux nombres. */
const canCut = (e: string[], i: number) => !(isNum(e[i - 1]!) && isNum(e[i + 1]!));
const crossesOf = (e: string[]) => e.flatMap((c, i) => (c === '×' ? [i] : []));
/** Écriture obtenue quand on supprime les × choisis. */
const written = (e: string[], cut: number[]) => e.filter((_, i) => !cut.includes(i)).join('');
/** La même, avec des espaces autour des opérations. */
const spaced = (s: string) => s.replace(/[+−×]/g, ' $& ');

function newPaths(): string[][] {
  const [a, b, c] = shuffle(['a', 'b', 'c', 'n', 't', 'y']) as [string, string, string];
  const n = () => String(randInt(2, 9));
  return [
    pick([[a, '×', b, '+', n(), '×', c], [n(), '×', a, '−', b, '×', c]]),
    pick([[n(), '×', n(), '+', n(), '×', b], [n(), '×', c, '+', n(), '×', n()]]),
    pick([[n(), '×', '(', a, '+', n(), '×', n(), ')'], [b, '×', '(', n(), '×', n(), '−', c, ')']]),
  ];
}

type Phase = 'idle' | 'running' | 'lost' | 'won';
type Mode = 'run' | 'slash' | 'jump' | 'bong' | 'boom' | 'end';
interface Sim { t: number; x: number; y: number; r: number; mode: Mode; m: number; next: number; cuts: Record<number, number>; parts: Particle[]; shake: number; aim: number; at: number; wait: number }
const freshSim = (): Sim => ({ t: 0, x: START, y: 0, r: 0, mode: 'run', m: 0, next: 0, cuts: {}, parts: [], shake: 0, aim: NaN, at: NaN, wait: 0 });

export function NinjaStage({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const [paths, setPaths] = useState(newPaths);
  const [turn, setTurn] = useState(0);
  const [cut, setCut] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const stage = useStage();
  const { view } = stage;
  const sim = useRef<Sim>(freshSim());

  const expr = paths[turn]!, crosses = crossesOf(expr);
  /** Premier × mal traité (−1 si tout est juste). */
  const slip = crosses.find((i) => cut.includes(i) !== canCut(expr, i)) ?? -1;
  const small = view.w < 720, still = reducedMotion();
  const live = useRef({ phase, expr, cut, crosses, slip });
  live.current = { phase, expr, cut, crosses, slip };

  useScene(stage, (ctx, dpr, col) => {
    const body = sprite(NINJA, BODY_BOX);
    const lane = view.top + view.field * 0.87;
    const base = clamp(view.w / 1080, 0.6, 1.1);

    /** Bord gauche de chaque élément ; un passage se referme quand son × est tranché. */
    const layout = () => {
      const { expr: e } = live.current, { cuts } = sim.current, xs: number[] = [];
      let x = 0;
      e.forEach((c, i) => { xs.push(x); x += c === '×' ? G * (1 - ease((cuts[i] ?? 0) / 0.32)) : B + 3; });
      return { xs, end: x };
    };
    const zoom = () => { const n = live.current.crosses.length, e = live.current.expr; return Math.min(base, (view.w - 24) / ((e.length - n) * (B + 3) + n * G - START + 60)); };

    const step = (dt: number) => {
      const s = sim.current, { phase: ph, expr: e, cut: chosen, crosses: xx, slip: bad } = live.current;
      s.t += dt; s.m += dt;
      s.shake = Math.max(0, s.shake - dt * 22);
      s.parts = stepParticles(s.parts, dt);
      for (const i of Object.keys(s.cuts)) s.cuts[Number(i)]! += dt;
      if (still && (ph === 'lost' || ph === 'won')) {
        for (const i of xx) if (chosen.includes(i) && (bad < 0 || i <= bad)) s.cuts[i] = 9;
        s.mode = bad < 0 ? 'end' : chosen.includes(bad) ? 'boom' : 'bong'; s.m = 9; s.next = xx.indexOf(bad);
      }
      const { xs, end } = layout(), j = xx[s.next], cx = j === undefined ? NaN : xs[j]! + G / 2;
      const go = (mode: Mode) => { s.mode = mode; s.m = 0; };
      const top = s.x > -34 ? B : clamp((s.x + 80) / 40) * B + (s.x > -80 && s.x < -36 ? 18 : 0);

      if (ph === 'idle') { s.x = START; s.y = 0; }
      else if (still) { s.x = bad < 0 ? end - B / 2 : cx - STOP; s.y = s.mode === 'boom' ? 0 : B; }
      else if (ph === 'running') {
        if (s.mode === 'run') {
          s.x += 330 * dt; s.y = top;
          if (j === undefined ? s.x > end - B / 2 : s.x >= cx - STOP) {
            if (j === undefined) go('end');
            else if (chosen.includes(j)) { go('slash'); s.cuts[j] = 0; s.shake = 7; boom(s.parts, cx, -92, 26, 330, [C.green, C.mint, '#F0EDE8'], false); }
            else go(canCut(e, j) ? 'bong' : 'jump');
          }
        } else if (s.mode === 'slash') {
          if (s.m > 0.42) {
            if (canCut(e, j!)) { s.next++; go('run'); }
            else if (s.m > 1.15) { go('boom'); s.shake = 26; boom(s.parts, xs[j!]!, -B / 2, 120, 620, [C.rose, C.orange, '#F0EDE8'], false); boom(s.parts, xs[j!]!, -B / 2, 24, 240, ['#7A7F94'], true); }
          }
        } else if (s.mode === 'jump') {
          const u = clamp(s.m / 0.62);
          s.x = cx - STOP + u * STOP * 2; s.y = B + 4 * u * (1 - u) * 128; s.r = u * Math.PI * 2;
          if (u === 1) { s.r = 0; s.next++; go('run'); }
        } else if (s.mode === 'bong') {
          if (s.m - dt <= 0.09 && s.m > 0.09) { s.shake = 14; boom(s.parts, cx - 24, -B - 50, 24, 260, [C.orange, '#F0EDE8'], false); }
          const u = clamp((s.m - 0.1) / 0.6);
          s.x = cx - STOP + (s.m < 0.1 ? s.m * 260 : 26 - u * 62); s.y = B + 4 * u * (1 - u) * 60; s.r = -u * Math.PI / 2;
          if (s.m > 1.3) setPhase('lost');
        } else if (s.mode === 'boom') {
          const u = Math.min(1.2, s.m);
          s.x -= 210 * dt; s.y = B + 420 * u - 620 * u * u; s.r -= 9 * dt;
          if (s.m > 1.25) setPhase('lost');
        } else if (s.m > 0.55) setPhase('won');
      } else if (ph === 'won' && !still) s.wait = confetti(s.parts, s.wait - dt, Math.random() * end, -150 - Math.random() * 90);

      // caméra : tout le chemin au départ, puis la partie utile à droite du message
      const aim = ph === 'lost' ? cx : ph === 'won' ? end / 2 : (end + START) / 2, at = view.w * (small || ph === 'idle' || ph === 'running' ? 0.5 : 0.72);
      const glide = (from: number, to: number) => (Number.isNaN(from) || still ? to : from + (to - from) * Math.min(1, dt * 5));
      s.aim = glide(s.aim, aim); s.at = glide(s.at, at);
    };

    const pagoda = (x: number, size: number, tint: string) => {
      ctx.fillStyle = tint;
      for (let f = 0; f < 4; f++) {
        const w = (74 - f * 13) * size, y = -f * 46 * size;
        ctx.fillRect(x - w * 0.55, y - 46 * size, w * 1.1, 47 * size);
        ctx.beginPath(); ctx.moveTo(x - w * 1.15, y - 38 * size); ctx.quadraticCurveTo(x - w * 0.6, y - 44 * size, x - w * 0.4, y - 60 * size); ctx.lineTo(x + w * 0.4, y - 60 * size); ctx.quadraticCurveTo(x + w * 0.6, y - 44 * size, x + w * 1.15, y - 38 * size); ctx.fill();
      }
      ctx.fillRect(x - 2.5 * size, -226 * size, 5 * size, 50 * size);
    };
    const block = (x: number, text: string, tint: string, w = B) => {
      ctx.fillStyle = tint; ctx.beginPath(); ctx.roundRect(x, -B, w, B, 9); ctx.fill();
      ctx.fillStyle = alpha('#1A1D27', 0.18); ctx.beginPath(); ctx.roundRect(x, -13, w, 13, [0, 0, 9, 9]); ctx.fill();
      ctx.fillStyle = alpha('#F0EDE8', 0.5); ctx.fillRect(x + 9, -B + 5, w - 18, 4);
      ctx.fillStyle = '#0F1117'; ctx.font = "500 36px 'DM Mono', monospace"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + w / 2, -B / 2 - 1);
    };
    const pole = (from: number, to: number) => {
      ctx.fillStyle = C.green; ctx.fillRect(-9, -to, 18, to - from);
      ctx.fillStyle = alpha('#1A1D27', 0.2); ctx.fillRect(2, -to, 7, to - from);
      ctx.fillStyle = C.mint; for (let y = Math.ceil(from / 34) * 34; y < to; y += 34) ctx.fillRect(-11, -y - 3, 22, 5);
    };
    const sign = (marked: boolean) => {
      ctx.fillStyle = marked ? C.pink : '#F0EDE8'; ctx.beginPath(); ctx.arc(0, -126, 25, 0, 7); ctx.fill();
      ctx.strokeStyle = C.green; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = '#0F1117'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-9, -135); ctx.lineTo(9, -117); ctx.moveTo(9, -135); ctx.lineTo(-9, -117); ctx.stroke(); ctx.lineCap = 'butt';
    };

    const draw = () => {
      const s = sim.current, { phase: ph, expr: e, cut: chosen, crosses: xx, slip: bad } = live.current, k = zoom();
      const { xs } = layout();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(col.night ? C.violet : C.pink, col.night ? 0.14 : 0.16); ctx.fillRect(0, 0, view.w, view.h);

      // décor : astre, pagodes et collines, à l'échelle de l'écran
      ctx.save(); ctx.translate(view.w / 2 - (s.aim || 0) * 0.12, lane); ctx.scale(base, base);
      const half = view.w / base / 2 + 160;
      if (col.night) for (let i = 0; i < 70; i++) { ctx.fillStyle = alpha('#F0EDE8', 0.2 + hash(i) * 0.5); ctx.fillRect((hash(i + 1) - 0.5) * half * 2, -90 - hash(i + 2) * 330, 2, 2); }
      ctx.fillStyle = col.night ? '#F0EDE8' : C.rose; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(half * 0.42, -205, 50, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = alpha(C.violet, col.night ? 0.28 : 0.24); ctx.beginPath(); ctx.moveTo(-half - 300, 60);
      for (let x = -half - 300; x <= half + 300; x += 24) ctx.lineTo(x, -76 - Math.sin(x / 150) * 38 - Math.sin(x / 61) * 12);
      ctx.lineTo(half + 300, 60); ctx.fill();
      for (const [x, size] of [[-half * 0.62, 0.95], [half * 0.2, 0.68], [half * 0.72, 1.05]] as const) pagoda(x, size, col.night ? '#1F2330' : alpha(C.violet, 0.55));
      ctx.restore();

      ctx.translate(s.at + (Math.random() - 0.5) * s.shake, lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k); ctx.translate(-s.aim, 0);
      const x0 = s.aim - s.at / k - 30, x1 = s.aim + (view.w - s.at) / k + 30;
      ctx.fillStyle = col.night ? '#1F2330' : '#7A7F94'; ctx.fillRect(x0, 0, x1 - x0, view.h);
      ctx.fillStyle = C.green; ctx.fillRect(x0, 0, x1 - x0, 7);

      // blocs ; un mauvais coup de sabre colle deux nombres, qui explosent
      const wrong = bad >= 0 && chosen.includes(bad) && s.cuts[bad] !== undefined, blown = wrong && s.mode === 'boom';
      const heat = wrong ? clamp((s.cuts[bad]! - 0.3) / 0.5) : 0;
      e.forEach((c, i) => {
        if (c === '×') return;
        const fused = wrong && (i === bad - 1 || i === bad + 1);
        if (fused && (blown || heat > 0)) return;
        const lit = ph === 'won' && !still ? Math.max(0, Math.sin(s.t * 6 - i * 0.7)) * 6 : 0;
        ctx.save(); ctx.translate(0, -lit); block(xs[i]!, c, isNum(c) ? C.blue : /[a-z]/.test(c) ? C.orange : '#F0EDE8'); ctx.restore();
      });
      if (wrong && !blown && heat > 0) {
        ctx.save(); ctx.translate(xs[bad]!, -B / 2); const big = 1 + heat * 0.18 + Math.sin(s.t * 40) * 0.04 * heat; ctx.scale(big, big); ctx.translate(0, B / 2);
        block(-B - 2, `${e[bad - 1]}${e[bad + 1]}`, C.rose, B * 2 + 4); ctx.restore();
      }
      // bambous
      for (const i of xx) {
        const cutFor = s.cuts[i];
        ctx.save();
        if (cutFor === undefined) {
          ctx.translate(xs[i]! + G / 2, 0);
          if (ph !== 'idle' && s.mode === 'bong' && i === bad) ctx.rotate(Math.sin(s.m * 30) * 0.13 * Math.max(0, 1 - s.m));
          pole(0, 104); sign(ph === 'idle' && chosen.includes(i));
          if (ph === 'idle' && chosen.includes(i)) { ctx.strokeStyle = C.pink; ctx.lineWidth = 4; ctx.setLineDash([9, 7]); ctx.beginPath(); ctx.moveTo(-34, -62); ctx.lineTo(34, -90); ctx.stroke(); ctx.setLineDash([]); }
        } else if (cutFor < 1.2) {
          ctx.translate(xs[i]! + G / 2 + cutFor * 170, -240 * cutFor + 560 * cutFor * cutFor); ctx.translate(0, -90); ctx.rotate(cutFor * 5); ctx.translate(0, 90);
          pole(72, 104); sign(true);
        }
        ctx.restore();
      }

      // ninja
      const run = ph === 'running' && s.mode === 'run';
      ctx.save(); ctx.translate(s.x, -s.y);
      const down = s.mode === 'bong' && ph !== 'idle';
      if (down) { ctx.translate(-10 * clamp(s.m), 0); ctx.rotate(still ? -Math.PI / 2 : s.r); ctx.translate(0, s.r < -1 || still ? 26 : 0); } else { ctx.translate(0, -42); ctx.rotate(s.r); ctx.translate(0, 42); }
      ctx.strokeStyle = C.violet; ctx.lineWidth = 9; ctx.lineCap = 'round';
      const swing = run ? Math.sin(s.t * 26) * 15 : 7;
      ctx.beginPath(); ctx.moveTo(-6, -16); ctx.lineTo(-6 - swing, -4); ctx.moveTo(6, -16); ctx.lineTo(6 + swing, -4); ctx.stroke();
      const slash = s.mode === 'slash' && ph === 'running' ? clamp(s.m / 0.16) : 0;
      ctx.save(); ctx.translate(18, -34); ctx.rotate(slash ? -1.9 + slash * 2.7 : s.mode === 'end' && ph !== 'idle' ? -1.5 : -0.75);
      ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.moveTo(8, -4); ctx.lineTo(58, -3); ctx.lineTo(66, 4); ctx.lineTo(8, 4); ctx.fill();
      ctx.strokeStyle = alpha('#1A1D27', 0.45); ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = C.orange; ctx.fillRect(4, -9, 5, 18); ctx.fillStyle = '#1A1D27'; ctx.fillRect(-10, -4, 14, 8); ctx.restore();
      if (body.complete && body.naturalWidth) { ctx.save(); if (run) ctx.rotate(0.12); ctx.drawImage(body, ...BODY_BOX); ctx.restore(); }
      ctx.lineCap = 'butt';
      ctx.restore();
      if (slash && s.m < 0.3) { // éclair du sabre
        ctx.save(); ctx.translate(s.x + 34, -B - 34); ctx.rotate(-0.4); ctx.fillStyle = alpha('#F0EDE8', 1 - s.m / 0.3);
        ctx.beginPath(); ctx.arc(0, 0, 74, -1.5, 1.2); ctx.arc(-22, 0, 74, 1, -1.3, true); ctx.fill(); ctx.restore();
      }
      if (down && s.m > 0.6) { ctx.fillStyle = C.orange; ctx.font = "500 22px 'DM Mono', monospace"; ctx.textAlign = 'center'; for (let i = 0; i < 3; i++) { const a = s.t * 4 + i * 2.1; ctx.fillText('★', s.x - 74 + Math.cos(a) * 26, -s.y - 52 + Math.sin(a) * 9); } }

      // pétales
      if (!still) for (let i = 0; i < 16; i++) {
        const w = x1 - x0, x = x0 + ((hash(i) * w + s.t * (26 + hash(i + 3) * 30)) % w), y = -330 + ((hash(i + 1) * 330 + s.t * (22 + hash(i + 2) * 26)) % 330);
        ctx.save(); ctx.translate(x, y); ctx.rotate(s.t * 1.5 + i); ctx.fillStyle = alpha(C.pink, 0.75); ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.5, 0, 0, 7); ctx.fill(); ctx.restore();
      }
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [body] };
  }, [phase, turn, paths, cut]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const idle = phase === 'idle', over = phase === 'lost' || phase === 'won', last = turn === paths.length - 1;
  const go = () => {
    sim.current = { ...freshSim(), aim: sim.current.aim, at: sim.current.at };
    setPhase(still ? (slip < 0 ? 'won' : 'lost') : 'running');
    if (small) stage.fieldRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); // le bouton est sous la scène
  };
  const load = (n: number, fresh = false) => {
    sim.current = freshSim();
    if (fresh) setPaths(newPaths());
    setTurn(n); setCut([]); setPhase('idle');
  };
  const toggle = (i: number) => setCut(cut.includes(i) ? cut.filter((x) => x !== i) : [...cut, i]);

  const before = spaced(expr.join('')), after = spaced(written(expr, cut));
  const kept = crosses.find((i) => !canCut(expr, i));
  const [l, r] = [expr[slip - 1] ?? '', expr[slip + 1] ?? ''];
  return (
    <GameStage
      stage={stage} name="nj-stage" label="Le ninja qui tranche les signes ×" words={['SABRE', 'NINJA']} onBack={onBack}
      pitch={<>Des bambous × barrent le chemin ! Marque ceux que l'on a <strong>le droit de supprimer</strong> : le ninja les tranche et saute par-dessus les autres. Attention, un mauvais coup de sabre fait tout exploser.</>}
      desk={
        <>
          <div className="px-dial" style={{ '--pc': C.sky } as React.CSSProperties}>
            <span className="px-dial-label">Écriture obtenue</span>
            <Flaps text={written(expr, cut)} />
          </div>
          <div className="px-dial px-dial-wide" style={{ '--pc': C.pink } as React.CSSProperties}>
            <span className="px-dial-label">Clique les signes × à trancher</span>
            <span className="nj-expr" role="group" aria-label={`Expression ${before}`}>
              {expr.map((c, i) => (c === '×'
                ? <button key={i} type="button" className="nj-cross" disabled={!idle} aria-pressed={cut.includes(i)} aria-label={`Trancher le signe × entre ${expr[i - 1]} et ${expr[i + 1]}`} onClick={() => toggle(i)}>×</button>
                : <span key={i} data-op={/[+−]/.test(c)}>{c}</span>))}
            </span>
          </div>
          <button type="button" className="px-launch" disabled={!idle} onClick={go}>{phase === 'running' ? 'Hiii-ya !' : 'À l’attaque'}</button>
        </>
      }
    >
      <div className="mn-count nj-count">Chemin {turn + 1} sur {paths.length}<span aria-hidden="true">{paths.map((_, i) => <i key={i} data-on={i < turn || phase === 'won' && i === turn} />)}</span></div>
      <div aria-live="polite">
        {over && (
          <GameResult
            ok={phase === 'won'} title={phase === 'won' ? (last ? 'MAÎTRE' : 'BIEN TRANCHÉ') : cut.includes(slip) ? 'EXPLOSION' : 'BONG'}
            text={phase === 'won'
              ? <><strong>{before} = {after}.</strong> {kept === undefined
                ? <>On supprime le signe × entre un nombre et une lettre, et entre deux lettres.</>
                : <>Entre {expr[kept - 1]} et {expr[kept + 1]}, deux nombres, on garde le signe × ou on calcule : {expr[kept - 1]} × {expr[kept + 1]} = {Number(expr[kept - 1]) * Number(expr[kept + 1])}.</>}</>
              : cut.includes(slip)
                ? <>Sans le signe ×, {l} et {r} se collent et on lit <strong>{l}{r}</strong>. Or {l} × {r} = {Number(l) * Number(r)} : on ne supprime jamais × <strong>entre deux nombres</strong>.</>
                : <>Le ninja a foncé dans le × entre <strong>{l}</strong> et <strong>{r === '(' ? 'la parenthèse' : r}</strong>. Celui-là, on peut le supprimer : {r === '(' ? <>il est devant une parenthèse.</> : <>{l} × {r} s'écrit {l}{r}.</>}</>}
          >
            {phase === 'lost' ? <button type="button" className="px-go" onClick={() => load(turn)}>Reprendre le chemin</button>
              : !last ? <button type="button" className="px-go" onClick={() => load(turn + 1)}>Chemin suivant →</button>
                : <><button type="button" className="px-go" onClick={onStart}>Passer aux exercices ↓</button><button type="button" className="btn-secondary" onClick={() => load(0, true)}>Rejouer</button></>}
          </GameResult>
        )}
      </div>
    </GameStage>
  );
}
