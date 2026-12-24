import { useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import { pick, randInt, shuffle } from './anglesData';
import {
  Flaps, GameResult, GameStage, alpha, boom, clamp, confetti, drawParticles, hash, reducedMotion, sprite, stepParticles, useScene, useStage,
  type Particle,
} from './MiniGameKit';

/**
 * « Manchot canon » (Vocabulaire et règles 6ᵉ, vocabulaire) : un ordre en mots (« la somme de 14 et de 6 ») donne la
 * distance du tir. L'élève choisit l'opération, le canon la calcule et tire exactement à cette distance : sur la
 * banquise si le mot est bien compris, à l'eau sinon. Trois tirs, un par mot : somme, différence, produit.
 *
 * Repère du monde : 1 m = M px, l'eau est à y = 0 et le premier canon à x = 0.
 */

const M = 36;
const ICE = -18;             // dessus de la banquise
const TILT = -0.66;          // inclinaison du canon
const BARREL = 92;
const PIVOT = -42;
const MUZZLE = { x: Math.cos(TILT) * BARREL, y: PIVOT + Math.sin(TILT) * BARREL };

const BIRD_BOX = [-34, -76, 74, 82] as const;
const BIRD = `
<path d="M-17 -30C-30 -24 -32 -10 -27 -4C-21 -6 -15 -14 -14 -22ZM17 -30C30 -24 32 -10 27 -4C21 -6 15 -14 14 -22Z" fill="#60A5FA"/>
<ellipse cx="-9" cy="0" rx="10" ry="5" fill="#FB923C"/><ellipse cx="9" cy="0" rx="10" ry="5" fill="#FB923C"/>
<path d="M0 -72C17 -72 21 -56 21 -42C23 -28 24 -2 0 -2C-24 -2 -23 -28 -21 -42C-21 -56 -17 -72 0 -72Z" fill="#60A5FA"/>
<path d="M0 -36C13 -36 16 -26 16 -19C16 -9 10 -4 0 -4C-10 -4 -16 -9 -16 -19C-16 -26 -13 -36 0 -36Z" fill="#F0EDE8"/>
<path d="M-15 -9A17 14 0 0 0 15 -9A20 24 0 0 1 -15 -9Z" fill="#1A1D27" opacity=".14"/>
<path d="M-20 -41C-8 -34 8 -34 20 -41L21 -34C8 -27 -8 -27 -21 -34Z" fill="#F472B6"/><path d="M-19 -36L-33 -30L-31 -20L-16 -31Z" fill="#F472B6"/>
<path d="M-21 -58H21" stroke="#1A1D27" stroke-width="5"/>
<circle cx="-8" cy="-57" r="9" fill="#FB923C"/><circle cx="9" cy="-57" r="9" fill="#FB923C"/>
<circle cx="-8" cy="-57" r="6" fill="#F0EDE8"/><circle cx="9" cy="-57" r="6" fill="#F0EDE8"/><circle cx="-6.500" cy="-57" r="3" fill="#1A1D27"/><circle cx="10.500" cy="-57" r="3" fill="#1A1D27"/>
<path d="M-6 -47H8L1 -39Z" fill="#FB923C"/>`;

const BARREL_BOX = [-34, -32, 134, 64] as const;
const BARREL_SVG = `
<path d="M-6 -27C-30 -27 -32 27 -6 27L${BARREL - 8} 22V-22Z" fill="#FB7185"/>
<path d="M-24 8C-20 20 -14 27 -6 27L${BARREL - 8} 22V9Z" fill="#1A1D27" opacity=".18"/>
<rect x="${BARREL - 14}" y="-28" width="16" height="56" rx="6" fill="#F0EDE8"/><rect x="14" y="-28" width="11" height="55" rx="4" fill="#F0EDE8"/>
<path d="M44 0L50 -11L56 0L50 11Z" fill="#F0EDE8"/>`;
const BASE_BOX = [-50, -60, 100, 64] as const;
const BASE = `
<path d="M-44 0L-8 -50H10L34 0Z" fill="#A78BFA"/><path d="M4 0L6 -50H10L34 0Z" fill="#1A1D27" opacity=".18"/>
<circle cx="0" cy="-25" r="25" fill="#1F2330"/><circle cx="0" cy="-25" r="22" fill="none" stroke="#F0EDE8" stroke-width="4"/>
<path d="M0 -46V-4M-21 -25H21M-15 -40L15 -10M15 -40L-15 -10" stroke="#F0EDE8" stroke-width="3.500"/><circle cx="0" cy="-25" r="6" fill="#FB923C"/>`;

// ── Les tirs ──────────────────────────────────────────────────────────────────

type Op = '+' | '−' | '×';
interface Shot { a: number; b: number; op: Op; factors: boolean }
const WORD: Record<Op, { the: string; name: string; from: string; parts: string }> = {
  '+': { the: 'la somme', name: 'Une somme', from: "une addition", parts: 'termes' },
  '−': { the: 'la différence', name: 'Une différence', from: "une soustraction", parts: 'termes' },
  '×': { the: 'le produit', name: 'Un produit', from: "une multiplication", parts: 'facteurs' },
};
const OPS: Op[] = ['+', '−', '×'];
const compute = (a: number, b: number, op: Op) => (op === '+' ? a + b : op === '−' ? a - b : a * b);
const inWords = ({ a, b }: Shot, op: Op) => `${WORD[op].the} de ${a} ${op === '×' ? 'par' : 'et de'} ${b}`;

/** Les trois mots, dans le désordre ; le produit est demandé une fois sur deux par le mot « facteurs ». */
const newShots = (): Shot[] => shuffle(OPS).map((op) => ({ a: randInt(12, 19), b: randInt(3, 5), op, factors: op === '×' && pick([true, false]) }));

type Phase = 'idle' | 'running' | 'lost' | 'won';
interface Sim { t: number; clock: number; x: number; y: number; r: number; cam: number; shake: number; recoil: number; parts: Particle[]; end: number; wait: number }
const freshSim = (cam = NaN): Sim => ({ t: 0, clock: 0, x: 0, y: 0, r: 0, cam, shake: 0, recoil: 0, parts: [], end: 0, wait: 0 });

export function ManchotStage({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const [shots, setShots] = useState(newShots);
  const [turn, setTurn] = useState(0);
  const [op, setOp] = useState<Op | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const stage = useStage();
  const { view } = stage;
  const distRef = useRef<HTMLElement>(null);
  const sim = useRef<Sim>(freshSim());

  const shot = shots[turn]!, goal = compute(shot.a, shot.b, shot.op), dist = op ? compute(shot.a, shot.b, op) : 0;
  /** Abscisse de chaque banquise : le canon part de l'une, vise la suivante. */
  const floes = shots.reduce((xs, s) => [...xs, xs.at(-1)! + compute(s.a, s.b, s.op) * M], [0]);
  const k = clamp(view.w / 1080, 0.62, 1.05), small = view.w < 720;
  const still = reducedMotion();
  const live = useRef({ phase, turn, floes, dist, goal });
  live.current = { phase, turn, floes, dist, goal };

  useScene(stage, (ctx, dpr, col) => {
    const bird = sprite(BIRD, BIRD_BOX), barrel = sprite(BARREL_SVG, BARREL_BOX), base = sprite(BASE, BASE_BOX);
    const lane = view.top + view.field * 0.81, vw = view.w / k;
    const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

    /** Position dans le vol, u allant de 0 (sortie du canon) à 1 (arrivée). */
    const path = (u: number) => {
      const { floes: f, turn: n, dist: d, goal: g } = live.current;
      const x0 = f[n]! + MUZZLE.x, x1 = f[n]! + d * M, end = d === g ? ICE : 8, high = clamp(40 + d * 6, 80, small ? 170 : 150);
      return { x: x0 + (x1 - x0) * u, y: MUZZLE.y + (end - MUZZLE.y) * u - high * 4 * u * (1 - u) };
    };

    const step = (dt: number) => {
      const s = sim.current, { phase: ph, turn: n, floes: f, dist: d, goal: g } = live.current, from = f[n]!;
      s.t += dt;
      s.shake = Math.max(0, s.shake - dt * 18);
      s.recoil = Math.max(0, s.recoil - dt * 60);
      s.parts = stepParticles(s.parts, dt);
      if (ph === 'running' || ph === 'lost' || ph === 'won') {
        const time = 1.3 + d / 38, u = still ? 1 : clamp(s.clock / time);
        if (s.clock === 0 && !still) {
          s.shake = 14; s.recoil = 22;
          boom(s.parts, from + MUZZLE.x, MUZZLE.y, 26, 240, ['#7A7F94'], true);
          boom(s.parts, from + MUZZLE.x, MUZZLE.y, 60, 520, [C.orange, C.pink, '#F0EDE8'], false);
        }
        s.clock += dt;
        const p = path(u), q = path(Math.min(1, u + 0.01)), was = path(Math.max(0, u - 0.01));
        s.x = p.x; s.y = p.y; s.r = Math.atan2(q.y - was.y, q.x - was.x) + Math.PI / 2;
        if (u < 1 && Math.random() < 0.5) { boom(s.parts, s.x, s.y, 1, 40, ['#7A7F94'], true); s.parts.at(-1)!.size *= 0.45; }
        if (u === 1) {
          if (!s.end && !still) {
            if (d === g) boom(s.parts, s.x, ICE, 26, 190, ['#F0EDE8'], true);
            else { s.shake = 9; boom(s.parts, s.x, 0, 90, 430, [C.sky, C.blue, '#F0EDE8'], false); }
          }
          s.end += dt;
          if (d === g) { s.r = 0; s.y = ICE - (still ? 0 : Math.abs(Math.sin(s.end * 5)) * 26); }
          else { s.r = Math.sin(s.t * 2) * 0.14; s.y = 40 + Math.sin(s.t * 3) * 4 + Math.max(0, 0.5 - s.end) * 160; }
          if (s.end > (d === g ? 0.5 : 1.1) && ph === 'running') setPhase(d === g ? 'won' : 'lost');
        }
      }
      if (ph === 'won' && !still) s.wait = confetti(s.parts, s.wait - dt, s.cam + vw * (0.3 + Math.random() * 0.65), -120 - Math.random() * 120);

      const home = from - (small ? 74 : 150), aim = ph === 'idle' ? home : Math.max(home, s.x - vw * (small ? 0.5 : 0.68));
      s.cam = Number.isNaN(s.cam) || still ? aim : ph === 'idle' ? s.cam + (aim - s.cam) * Math.min(1, dt * 5) : Math.max(s.cam, aim);
      if (distRef.current) distRef.current.textContent = `${ph === 'idle' ? 0 : Math.round(clamp((s.x - from) / M, 0, d))} m`;
    };

    const floe = (x: number, w: number) => {
      ctx.fillStyle = alpha(C.sky, 0.4); ctx.beginPath(); ctx.moveTo(x - w, 0); ctx.lineTo(x - w * 0.7, 46); ctx.lineTo(x - w * 0.1, 34); ctx.lineTo(x + w * 0.5, 54); ctx.lineTo(x + w, 0); ctx.fill();
      ctx.fillStyle = C.sky; ctx.beginPath(); ctx.moveTo(x - w, ICE + 6); ctx.lineTo(x + w, ICE + 6); ctx.lineTo(x + w * 0.93, 8); ctx.lineTo(x + w * 0.4, 13); ctx.lineTo(x - w * 0.2, 7); ctx.lineTo(x - w * 0.94, 11); ctx.fill();
      ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.moveTo(x - w, ICE + 9); ctx.lineTo(x - w * 0.9, ICE); ctx.lineTo(x + w * 0.88, ICE); ctx.lineTo(x + w, ICE + 9); ctx.lineTo(x + w * 0.3, ICE + 13); ctx.lineTo(x - w * 0.5, ICE + 8); ctx.fill();
    };
    const penguin = (x: number, y: number, size: number, r = 0) => {
      if (!ready(bird)) return;
      ctx.save(); ctx.translate(x, y); ctx.scale(size, size); ctx.translate(0, -36); ctx.rotate(r); ctx.translate(0, 36); ctx.drawImage(bird, ...BIRD_BOX); ctx.restore();
    };
    const cannon = (x: number, recoil: number, loaded: boolean) => {
      ctx.save(); ctx.translate(x, PIVOT); ctx.rotate(TILT); ctx.translate(-recoil, 0);
      if (loaded) { ctx.save(); ctx.translate(BARREL - 26, 0); ctx.rotate(Math.PI / 2); if (ready(bird)) ctx.drawImage(bird, ...BIRD_BOX); ctx.restore(); }
      if (ready(barrel)) ctx.drawImage(barrel, ...BARREL_BOX);
      ctx.restore();
      if (ready(base)) ctx.drawImage(base, x + BASE_BOX[0], ICE + BASE_BOX[1], BASE_BOX[2], BASE_BOX[3]);
    };

    const draw = () => {
      const s = sim.current, { phase: ph, turn: n, floes: f } = live.current;
      const x0 = s.cam - 40, x1 = s.cam + vw + 40, bottom = (view.h - lane) / k + 20;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(C.blue, col.night ? 0.1 : 0.24); ctx.fillRect(0, 0, view.w, view.h);
      ctx.translate((Math.random() - 0.5) * s.shake, lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k); ctx.translate(-s.cam, 0);

      // ciel : étoiles et aurores la nuit, soleil et nuages le jour
      const off = s.cam * 0.85;
      if (col.night) {
        for (let i = Math.floor((x0 - off) / 40); i <= (x1 - off) / 40; i++) { ctx.fillStyle = alpha('#F0EDE8', 0.25 + hash(i) * 0.5); const r = 1 + hash(i + 4) * 2; ctx.fillRect(i * 40 + hash(i + 1) * 40 + off, -110 - hash(i + 2) * 330, r, r); }
        for (const [j, tint] of [C.green, C.violet, C.mint].entries()) {
          const g = ctx.createLinearGradient(0, -330 - j * 20, 0, -190 - j * 20); g.addColorStop(0, alpha(tint, 0)); g.addColorStop(1, alpha(tint, 0.24));
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0, -400);
          for (let x = x0; x <= x1 + 16; x += 16) { const u = (x - off) / 190 + j * 2; ctx.lineTo(x, -222 - j * 26 + Math.sin(u + s.t * 0.25) * 24 + Math.sin(u * 2.7 + s.t * 0.5) * 9); }
          ctx.lineTo(x1, -400); ctx.fill();
        }
      } else {
        ctx.fillStyle = alpha(C.orange, 0.8); ctx.beginPath(); ctx.arc(s.cam + vw * 0.52, -225, 32, 0, 7); ctx.fill();
        ctx.fillStyle = '#FFFFFFCC';
        for (let i = Math.floor((x0 - off - 90) / 330); i <= (x1 - off) / 330; i++) { const x = i * 330 + hash(i) * 120 + off, y = -190 - hash(i + 1) * 70; ctx.beginPath(); ctx.arc(x, y, 19, 0, 7); ctx.arc(x + 25, y - 9, 25, 0, 7); ctx.arc(x + 54, y, 18, 0, 7); ctx.rect(x, y, 54, 18); ctx.fill(); }
      }
      // montagnes de glace, sur deux plans
      for (const [depth, h, tint] of [[0.72, 120, 0.26], [0.45, 74, 0.45]] as const) {
        const o = s.cam * depth;
        ctx.fillStyle = alpha(depth > 0.6 ? C.violet : C.blue, tint); ctx.beginPath(); ctx.moveTo(x0, 10);
        for (let i = Math.floor((x0 - o) / 120) - 1; i <= (x1 - o) / 120 + 1; i++) { ctx.lineTo(i * 120 + o, -h * 0.25); ctx.lineTo(i * 120 + 50 + hash(i + depth) * 24 + o, -h * (0.55 + hash(i + 7 + depth) * 0.6)); }
        ctx.lineTo(x1, 10); ctx.fill();
      }

      const sea = (y: number, color: string, speed: number, width: number) => {
        ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x0, bottom);
        for (let x = Math.floor(x0 / 14) * 14; x <= x1 + 14; x += 14) ctx.lineTo(x, y + Math.sin(x / width + s.t * speed) * 4);
        ctx.lineTo(x1, bottom); ctx.fill();
      };
      sea(-8, alpha(C.blue, col.night ? 0.4 : 0.55), 1.1, 38);

      // banquises : canons déjà utilisés, canon du tir, drapeau d'arrivée
      for (let i = 0; i <= n + 1; i++) {
        const x = f[i]!, last = i === f.length - 1;
        if (x < x0 - 200 || x > x1 + 200) continue;
        floe(x, last ? 128 : 84);
        if (last) {
          ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.arc(x + 70, ICE, 42, Math.PI, 0); ctx.fill();
          ctx.strokeStyle = C.sky; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x + 70, ICE, 21, Math.PI, 0); ctx.arc(x + 70, ICE, 32, Math.PI, 0); ctx.moveTo(x + 70, ICE - 42); ctx.lineTo(x + 70, ICE - 21); ctx.stroke();
          ctx.fillStyle = '#1F2330'; ctx.beginPath(); ctx.arc(x + 70, ICE, 15, Math.PI, 0); ctx.fill();
          for (const [dx, d] of [[-66, 0], [-92, 1], [-44, 2]] as const) penguin(x + dx, ICE - (still ? 0 : Math.abs(Math.sin(s.t * (ph === 'won' ? 8 : 3) + d)) * (ph === 'won' ? 14 : 4)), 0.5);
        } else if (i <= n) cannon(x, i === n ? s.recoil : 0, i === n && ph === 'idle');
        if (i === n + 1 && !(ph === 'won')) {
          ctx.strokeStyle = col.night ? '#F0EDE8' : '#7A7F94'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 2, ICE); ctx.lineTo(x + 2, ICE - 92); ctx.stroke();
          ctx.fillStyle = C.pink; ctx.beginPath(); ctx.moveTo(x + 4, ICE - 92); ctx.quadraticCurveTo(x + 32, ICE - 98 + Math.sin(s.t * 4) * 4, x + 58, ICE - 88); ctx.lineTo(x + 58, ICE - 54); ctx.quadraticCurveTo(x + 32, ICE - 62 + Math.sin(s.t * 4) * 4, x + 4, ICE - 56); ctx.fill();
          ctx.fillStyle = '#1A1D27'; ctx.font = "500 25px 'DM Mono', monospace"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', x + 31, ICE - 75);
        }
      }

      if (ph !== 'idle') penguin(s.x, s.y, 1, s.r);
      sea(6, alpha(C.blue, col.night ? 0.72 : 0.85), -1.6, 30);
      // corde graduée en mètres, depuis le canon
      if (ph !== 'idle') {
        const from = f[n]!; ctx.strokeStyle = '#F0EDE8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(from, 20); ctx.lineTo(x1, 20);
        ctx.fillStyle = '#F0EDE8'; ctx.font = "500 16px 'DM Mono', monospace"; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        for (let m = Math.max(0, Math.floor((x0 - from) / M)); from + m * M < x1; m++) { const x = from + m * M, long = m % 5 === 0; ctx.moveTo(x, 20); ctx.lineTo(x, long ? 30 : 25); if (long) ctx.fillText(String(m), x, 33); }
        ctx.stroke();
      }
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [bird, barrel, base] };
  }, [phase, turn, shots, op]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const idle = phase === 'idle', over = phase === 'lost' || phase === 'won', last = turn === shots.length - 1;
  const fire = () => {
    sim.current = freshSim(sim.current.cam);
    setPhase(still ? (dist === goal ? 'won' : 'lost') : 'running');
    if (small) stage.fieldRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); // le bouton est sous la scène
  };
  const load = (n: number, fresh = false) => {
    sim.current = freshSim(fresh ? NaN : sim.current.cam);
    if (fresh) setShots(newShots());
    setTurn(n); setOp(null); setPhase('idle');
  };

  const { a, b } = shot;
  return (
    <GameStage
      stage={stage} name="mn-stage" label="Le canon à manchot" words={['MANCHOT', 'CANON']} onBack={onBack}
      pitch={<>Un manchot ne sait pas voler… sauf avec un canon ! Lis l'ordre, choisis la <strong>bonne opération</strong> et tire. En trois tirs, ramène-le à son igloo.</>}
      desk={
        <>
          <div className="px-dial" style={{ '--pc': C.sky } as React.CSSProperties}>
            <span className="px-dial-label">Distance du tir</span>
            <Flaps text={`${a}${op ?? '?'}${b}`} />
          </div>
          <div className="px-dial px-dial-wide" style={{ '--pc': C.pink } as React.CSSProperties}>
            <span className="px-dial-label">Choisis l'opération</span>
            <span className="mn-ops" role="group" aria-label="Opération">
              {OPS.map((o) => <button key={o} type="button" className="mn-op" disabled={!idle} aria-pressed={op === o} aria-label={WORD[o].from.replace('une ', '')} onClick={() => setOp(o)}>{o}</button>)}
            </span>
          </div>
          <button type="button" className="px-launch" disabled={!idle || !op} onClick={fire}>{phase === 'running' ? 'En vol…' : 'Feu !'}</button>
        </>
      }
    >
      <div className="px-hud" data-on={!idle}><span>Distance <b ref={distRef}>0 m</b></span></div>
      {idle && (
        <div className="mn-order">
          <span className="mn-count">Tir {turn + 1} sur {shots.length}<span aria-hidden="true">{shots.map((_, i) => <i key={i} data-on={i < turn} />)}</span></span>
          <p>{shot.factors
            ? <>Distance du tir, en mètres : <strong>le résultat du calcul dont les facteurs sont {a} et {b}</strong>.</>
            : <>Distance du tir, en mètres : <strong>{inWords(shot, shot.op)}</strong>.</>}</p>
        </div>
      )}
      <div aria-live="polite">
        {over && (
          <GameResult
            ok={phase === 'won'} title={phase === 'won' ? (last ? 'À LA MAISON' : 'BIEN VISÉ') : dist < goal ? 'TROP COURT' : 'TROP LOIN'}
            text={phase === 'won'
              ? <><strong>{a} {shot.op} {b} = {goal}.</strong> {WORD[shot.op].name} est le résultat d'{WORD[shot.op].from}{'\u00a0'}; {a} et {b} sont ses <strong>{WORD[shot.op].parts}</strong>.</>
              : op && <>{a} {op} {b} = {dist}, c'est <strong>{inWords(shot, op)}</strong>. {shot.factors
                ? <>L'ordre parlait de <strong>facteurs</strong> : dans {WORD[op].from}, on parle de termes.</>
                : <>L'ordre demandait <strong>{WORD[shot.op].the}</strong>.</>}</>}
          >
            {phase === 'lost' ? <button type="button" className="px-go" onClick={() => load(turn)}>Recharger le canon</button>
              : !last ? <button type="button" className="px-go" onClick={() => load(turn + 1)}>Tir suivant →</button>
                : <><button type="button" className="px-go" onClick={onStart}>Passer aux exercices ↓</button><button type="button" className="btn-secondary" onClick={() => load(0, true)}>Rejouer</button></>}
          </GameResult>
        )}
      </div>
    </GameStage>
  );
}
