import { useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import { randInt, shuffle } from './anglesData';
import {
  Flaps, GameResult, GameStage, alpha, boom, clamp, confetti, drawParticles, ease, hash, reducedMotion, sprite, stepParticles, useScene, useStage,
  type Particle,
} from './MiniGameKit';

/**
 * « Chat perché » (Calcul littéral 5ᵉ, tester une égalité) : un chat funambule porte un poids de chaque côté de son
 * balancier, un par membre de l'égalité. L'élève choisit la valeur de x ; chaque poids prend exactement la valeur de son
 * membre. Égalité vraie : le chat traverse. Égalité fausse : il penche du côté le plus lourd et finit dans la piscine.
 *
 * Repère du monde : le fil est à y = 0 et va de x = 0 à x = WIRE.
 */

const WIRE = 700;
const FROM = -92, TO = WIRE + 110;
const FALL = 300;            // le chat perd l'équilibre ici
const POOL = 80;             // niveau de l'eau
const ARM = 122;             // demi-longueur du balancier

const CAT_BOX = [-52, -152, 104, 118] as const;
const CAT = `
<path d="M-18 -58C-46 -56 -50 -82 -38 -92" stroke="#FB923C" stroke-width="9" fill="none" stroke-linecap="round"/>
<path d="M-12 -62L-16 -40M12 -62L16 -40" stroke="#FB923C" stroke-width="10" stroke-linecap="round"/>
<path d="M-21 -92C-25 -62 -20 -52 0 -52C20 -52 25 -62 21 -92Z" fill="#FB923C"/><path d="M-11 -84C-14 -64 -10 -56 0 -56C10 -56 14 -64 11 -84Z" fill="#F0EDE8"/>
<path d="M-27 -118L-29 -147L-9 -134ZM27 -118L29 -147L9 -134Z" fill="#FB923C"/><path d="M-23 -126L-24 -139L-14 -132ZM23 -126L24 -139L14 -132Z" fill="#F472B6"/>
<ellipse cx="0" cy="-114" rx="30" ry="25" fill="#FB923C"/><path d="M-4 -138H4L2 -127H-2ZM-15 -136L-9 -138L-8 -128ZM15 -136L9 -138L8 -128Z" fill="#1A1D27" opacity=".28"/>
<ellipse cx="0" cy="-104" rx="14" ry="10" fill="#F0EDE8"/>
<circle cx="-12" cy="-117" r="7.500" fill="#F0EDE8"/><circle cx="12" cy="-117" r="7.500" fill="#F0EDE8"/><circle cx="-11" cy="-116" r="4" fill="#1A1D27"/><circle cx="13" cy="-116" r="4" fill="#1A1D27"/>
<path d="M-4 -108H4L0 -103Z" fill="#F472B6"/><path d="M0 -103Q-4 -97 -8 -100M0 -103Q4 -97 8 -100M-18 -105L-34 -109M-18 -101L-34 -99M18 -105L34 -109M18 -101L34 -99" stroke="#1A1D27" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M-15 -90L0 -84L15 -90V-78L0 -84L-15 -78Z" fill="#A78BFA"/>`;

// ── Les égalités ──────────────────────────────────────────────────────────────

/** Un membre : son écriture, sa valeur pour un x donné et le calcul écrit. */
interface Side { text: string; at: (x: number) => number; work: (x: number) => string }
interface Test { left: Side; right: Side; choices: number[] }

const linear = (a: number, b: number): Side => ({
  text: `${a}x${b ? ` + ${b}` : ''}`, at: (x) => a * x + b, work: (x) => `${a} × ${x}${b ? ` + ${b}` : ''} = ${a * x + b}`,
});
/** La bonne valeur et trois autres, dans l'ordre croissant. */
const around = (s: number, more: number[] = []) => {
  const others = shuffle([s - 2, s - 1, s + 1, s + 2, s + 3].filter((v) => v >= 1 && !more.includes(v)));
  return [s, ...more, ...others].slice(0, 4).sort((a, b) => a - b);
};
const TESTS: (() => Test)[] = [
  () => {
    const s = randInt(3, 8), b = randInt(4, 9), c = s + b;
    return { left: { text: `x + ${b}`, at: (x) => x + b, work: (x) => `${x} + ${b} = ${x + b}` }, right: { text: String(c), at: () => c, work: () => String(c) }, choices: around(s, [c + b]) };
  },
  () => {
    const s = randInt(3, 7), b = randInt(2, 4), a = b + randInt(1, 3);
    return { left: linear(a, 0), right: linear(b, (a - b) * s), choices: around(s) };
  },
  () => {
    const s = randInt(4, 7), b = randInt(2, s - 1);
    return { left: { text: 'x²', at: (x) => x * x, work: (x) => `${x} × ${x} = ${x * x}` }, right: linear(b, s * (s - b)), choices: around(s) };
  },
];
const newTests = () => TESTS.map((make) => make());

type Phase = 'idle' | 'running' | 'lost' | 'won';
interface Sim { t: number; clock: number; x: number; y: number; vy: number; tilt: number; r: number; wet: number; parts: Particle[]; shake: number; cam: number; wait: number }
const freshSim = (cam = NaN): Sim => ({ t: 0, clock: 0, x: FROM, y: 0, vy: 0, tilt: 0, r: 0, wet: 0, parts: [], shake: 0, cam, wait: 0 });

export function ChatStage({ onBack, onStart }: { onBack: () => void; onStart: () => void }) {
  const [tests, setTests] = useState(newTests);
  const [turn, setTurn] = useState(0);
  const [x, setX] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const stage = useStage();
  const { view } = stage;
  const sim = useRef<Sim>(freshSim());

  const { left, right, choices } = tests[turn]!;
  const l = x === null ? 0 : left.at(x), r = x === null ? 0 : right.at(x), ok = l === r;
  const k = clamp(view.w / 1080, 0.62, 1.05), small = view.w < 720;
  const still = reducedMotion();
  const live = useRef({ phase, l, r, lt: left.text, rt: right.text, turn });
  live.current = { phase, l, r, lt: left.text, rt: right.text, turn };

  useScene(stage, (ctx, dpr, col) => {
    const cat = sprite(CAT, CAT_BOX);
    const lane = view.top + view.field * (small ? 0.68 : 0.52), vw = view.w / k;

    const step = (dt: number) => {
      const s = sim.current, { phase: ph, l: a, r: b } = live.current, diff = b - a, way = Math.sign(diff);
      s.t += dt;
      s.shake = Math.max(0, s.shake - dt * 18);
      s.parts = stepParticles(s.parts, dt);
      const lean = way * clamp(0.3 + Math.abs(diff) * 0.03, 0, 0.62);
      if (still && ph !== 'idle') { s.x = diff ? FALL + way * 60 : TO; s.y = diff ? POOL + 34 : 0; s.wet = diff ? 9 : 0; s.tilt = 0; }
      else if (ph !== 'idle') {
        s.clock += dt;
        if (!diff) {
          s.x = Math.min(TO, s.x + Math.min(290, 60 + s.clock * 260, Math.max(40, (TO - s.x) * 3)) * dt);
          s.tilt = s.x < TO - 1 ? Math.sin(s.clock * 4) * 0.05 : 0;
          if (s.x > TO - 6 && ph === 'running') setPhase('won');
        } else if (s.x < FALL && !s.vy) {
          s.x += Math.min(230, 60 + s.clock * 220) * dt;
          const u = clamp((s.x - FROM) / (FALL - FROM));
          s.tilt = lean * ease(u) + Math.sin(s.clock * 16) * 0.05 * u; s.r = s.tilt * 0.45;
        } else if (!s.wet) {
          s.vy += 1000 * dt; s.y += s.vy * dt; s.x += way * 110 * dt; s.r += way * 2.2 * dt; s.tilt += way * 1.2 * dt;
          if (s.y > POOL + 20) { s.wet = dt; s.shake = 14; boom(s.parts, s.x, POOL, 120, 480, [C.sky, C.blue, '#F0EDE8'], false); boom(s.parts, s.x, POOL, 14, 160, ['#F0EDE8'], true); }
        } else {
          s.wet += dt; s.r = Math.sin(s.t * 2.4) * 0.1; s.y = POOL + 34 + Math.max(0, 0.6 - s.wet) * 190 + Math.sin(s.t * 3) * 3;
          if (s.wet > 1.1 && ph === 'running') setPhase('lost');
        }
      }
      if (ph === 'won' && !still) s.wait = confetti(s.parts, s.wait - dt, TO + (Math.random() - 0.5) * 420, -130 - Math.random() * 110);
      const aim = s.x - vw * (small ? 0.5 : ph === 'idle' ? 0.27 : 0.66);
      s.cam = Number.isNaN(s.cam) || still ? aim : s.cam + (aim - s.cam) * Math.min(1, dt * 5);
    };

    const windows = (x: number, y: number, cols: number, rows: number, seed: number) => {
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        ctx.fillStyle = hash(seed + i * 7 + j * 3) < 0.5 ? alpha(C.orange, col.night ? 0.75 : 0.4) : alpha(col.night ? '#F0EDE8' : '#1A1D27', 0.12);
        ctx.fillRect(x + i * 40, y + j * 46, 22, 27);
      }
    };
    const roof = (from: number, to: number, y: number, tint: string) => {
      ctx.fillStyle = col.night ? '#1F2330' : '#7A7F94'; ctx.fillRect(from, y, to - from, 900);
      ctx.fillStyle = alpha(C.violet, 0.2); ctx.fillRect(from, y, to - from, 900);
      ctx.fillStyle = tint; ctx.fillRect(from - 8, y, to - from + 16, 15);
      ctx.fillStyle = alpha('#1A1D27', 0.22); ctx.fillRect(from - 8, y + 10, to - from + 16, 5);
    };
    /** Un poids accroché au bout du balancier ; il reste vertical. */
    const weight = (value: number, text: string, live_: boolean, tint: string) => {
      const size = live_ ? clamp(0.8 + value * 0.011, 0.8, 1.35) : 1;
      ctx.strokeStyle = '#7A7F94'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 20); ctx.stroke();
      ctx.translate(0, 18); ctx.scale(size, size);
      ctx.fillStyle = tint; ctx.beginPath(); ctx.moveTo(-32, 0); ctx.lineTo(32, 0); ctx.lineTo(45, 44); ctx.quadraticCurveTo(46, 50, 40, 50); ctx.lineTo(-40, 50); ctx.quadraticCurveTo(-46, 50, -45, 44); ctx.fill();
      ctx.fillStyle = alpha('#1A1D27', 0.16); ctx.fillRect(-42, 42, 84, 8);
      ctx.fillStyle = '#0F1117'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `500 ${live_ ? 28 : text.length > 6 ? 17 : 21}px 'DM Mono', monospace`; ctx.fillText(live_ ? String(value) : text.replace(/ /g, ''), 0, 24);
    };

    const draw = () => {
      const s = sim.current, { phase: ph, l: a, r: b, lt, rt, turn: n } = live.current, idle = ph === 'idle';
      const x0 = s.cam - 40, x1 = s.cam + vw + 40;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.fillStyle = alpha(col.night ? C.blue : C.sky, col.night ? 0.12 : 0.3); ctx.fillRect(0, 0, view.w, view.h);
      ctx.translate((Math.random() - 0.5) * s.shake, lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k); ctx.translate(-s.cam, 0);

      // ciel et ville au loin
      const off = s.cam * 0.85;
      if (col.night) for (let i = Math.floor((x0 - off) / 34); i <= (x1 - off) / 34; i++) { ctx.fillStyle = alpha('#F0EDE8', 0.2 + hash(i) * 0.55); ctx.fillRect(i * 34 + hash(i + 1) * 34 + off, -90 - hash(i + 2) * 360, 2, 2); }
      ctx.fillStyle = col.night ? '#F0EDE8' : C.orange; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(s.cam + vw * (small ? 0.82 : 0.5), small ? -150 : -128, 30, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      for (const [depth, tall, tint] of [[0.7, 150, 0.2], [0.45, 80, 0.34]] as const) {
        const o = s.cam * depth;
        for (let i = Math.floor((x0 - o) / 92) - 1; i <= (x1 - o) / 92; i++) {
          const h = tall * (0.45 + hash(i + depth * 90 + n * 13) * 0.75), w = 92 - hash(i + 4) * 16;
          ctx.fillStyle = alpha(depth > 0.6 ? C.violet : C.blue, tint); ctx.fillRect(i * 92 + o, -h, w, h + 500);
          if (depth < 0.6) windows(i * 92 + o + 12, -h + 14, 2, 4, i);
        }
      }

      // toits : départ, piscine en contrebas, arrivée
      roof(130, WIRE - 100, POOL + 58, C.violet);
      roof(-900, 0, 0, C.rose); windows(-230, 40, 5, 5, 3);
      roof(WIRE, WIRE + 1200, 0, C.rose); windows(WIRE + 30, 40, 6, 5, 9);
      ctx.fillStyle = col.night ? '#1F2330' : '#7A7F94'; ctx.fillRect(-262, -64, 46, 64); ctx.fillStyle = C.rose; ctx.fillRect(-268, -72, 58, 11);
      ctx.fillStyle = C.violet; ctx.beginPath(); ctx.moveTo(TO + 190, 0); ctx.lineTo(TO + 190, -58); ctx.lineTo(TO + 234, -92); ctx.lineTo(TO + 278, -58); ctx.lineTo(TO + 278, 0); ctx.fill();
      ctx.fillStyle = '#0F1117'; ctx.beginPath(); ctx.arc(TO + 234, -28, 21, Math.PI, 0); ctx.lineTo(TO + 255, 0); ctx.lineTo(TO + 213, 0); ctx.fill();
      ctx.fillStyle = C.pink; ctx.beginPath(); ctx.moveTo(TO + 178, -52); ctx.lineTo(TO + 234, -98); ctx.lineTo(TO + 290, -52); ctx.lineTo(TO + 282, -44); ctx.lineTo(TO + 234, -84); ctx.lineTo(TO + 186, -44); ctx.fill();

      // piscine : fond, puis chat, puis eau devant lui
      ctx.fillStyle = alpha(C.sky, 0.45); ctx.fillRect(FALL - 170, POOL, 340, 60);

      // fil
      const on = !idle && !s.vy && s.x > 0 && s.x < WIRE, sag = on ? 9 : 3;
      ctx.strokeStyle = col.night ? '#F0EDE8' : '#1A1D27'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-4, 0);
      if (on) { ctx.lineTo(s.x, sag); ctx.lineTo(WIRE + 4, 0); } else ctx.quadraticCurveTo(WIRE / 2, sag * 2, WIRE + 4, 0);
      ctx.stroke();

      // chat, monocycle et balancier
      ctx.save();
      if (s.wet) { ctx.beginPath(); ctx.rect(x0, -400, x1 - x0, 400 + POOL + 40); ctx.clip(); } // seule la tête dépasse de l'eau
      ctx.translate(s.x, s.y + (on ? sag : 0)); ctx.rotate(s.r);
      if (!s.wet) {
        ctx.strokeStyle = '#7A7F94'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(0, -52); ctx.stroke();
        ctx.strokeStyle = C.mint; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, -20, 17.5, 0, 7); ctx.stroke();
        ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 3; i++) { const d = s.x / 20 + (i * Math.PI) / 3; ctx.moveTo(Math.cos(d) * 17, -20 + Math.sin(d) * 17); ctx.lineTo(-Math.cos(d) * 17, -20 - Math.sin(d) * 17); } ctx.stroke();
      }
      if (cat.complete && cat.naturalWidth) { if (s.wet) ctx.translate(0, 74); ctx.drawImage(cat, ...CAT_BOX); if (s.wet) ctx.translate(0, -74); }
      if (!s.wet) {
        ctx.translate(0, -82); ctx.rotate(s.tilt + (idle && !still ? Math.sin(s.t * 1.8) * 0.025 : 0));
        ctx.strokeStyle = '#F0EDE8'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-ARM, 0); ctx.lineTo(ARM, 0); ctx.stroke();
        ctx.strokeStyle = C.rose; ctx.setLineDash([12, 16]); ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(-ARM, 0); ctx.lineTo(ARM, 0); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = C.orange; ctx.beginPath(); ctx.arc(-26, 0, 8, 0, 7); ctx.arc(26, 0, 8, 0, 7); ctx.fill();
        for (const [side, value, text, tint] of [[-1, a, lt, C.sky], [1, b, rt, C.pink]] as const) {
          ctx.save(); ctx.translate(side * (ARM - 2), 0); ctx.rotate(-s.tilt - s.r); weight(value, text, !idle, tint); ctx.restore();
        }
      }
      ctx.restore();

      const wave = (y: number, amp: number) => { ctx.beginPath(); ctx.moveTo(FALL - 170, POOL + 60); for (let px = FALL - 170; px <= FALL + 170; px += 10) ctx.lineTo(px, y + Math.sin(px / 22 + s.t * 3) * amp); ctx.lineTo(FALL + 170, POOL + 60); ctx.fill(); };
      ctx.fillStyle = alpha(C.sky, 0.78); wave(POOL + 9, s.wet ? 5 : 2.5);
      ctx.fillStyle = '#F0EDE8'; ctx.beginPath(); ctx.roundRect(FALL - 182, POOL + 26, 364, 38, 10); ctx.fill();
      ctx.fillStyle = C.rose; for (let i = 0; i < 7; i++) ctx.fillRect(FALL - 160 + i * 50, POOL + 26, 22, 38);
      // canard en plastique
      const dx = FALL - 118, dy = POOL + 4 + Math.sin(s.t * 3 + 1) * 3;
      ctx.fillStyle = C.orange; ctx.beginPath(); ctx.ellipse(dx, dy, 17, 10, 0, 0, 7); ctx.arc(dx + 11, dy - 13, 9, 0, 7); ctx.fill();
      ctx.fillStyle = C.rose; ctx.beginPath(); ctx.moveTo(dx + 19, dy - 16); ctx.lineTo(dx + 29, dy - 12); ctx.lineTo(dx + 19, dy - 9); ctx.fill(); ctx.fillStyle = '#1A1D27'; ctx.fillRect(dx + 12, dy - 17, 3, 3);
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [cat] };
  }, [phase, turn, tests, x]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const idle = phase === 'idle', over = phase === 'lost' || phase === 'won', last = turn === tests.length - 1;
  const go = () => {
    sim.current = freshSim(sim.current.cam);
    setPhase(still ? (ok ? 'won' : 'lost') : 'running');
    if (small) stage.fieldRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); // le bouton est sous la scène
  };
  const load = (n: number, fresh = false) => {
    sim.current = freshSim();
    if (fresh) setTests(newTests());
    setTurn(n); setX(null); setPhase('idle');
  };

  const equality = `${left.text} = ${right.text}`;
  return (
    <GameStage
      stage={stage} name="mn-stage ch-stage" label="Le chat funambule" words={['CHAT', 'PERCHÉ']} onBack={onBack}
      pitch={<>Pour traverser, le chat doit porter <strong>le même poids des deux côtés</strong>. Teste l'égalité pour chaque valeur proposée, choisis celle qui la rend vraie, puis envoie-le sur le fil. Il déteste l'eau !</>}
      desk={
        <>
          <div className="px-dial" style={{ '--pc': C.sky } as React.CSSProperties}>
            <span className="px-dial-label">Valeur testée</span>
            <Flaps text={`x=${x ?? '?'}`} />
          </div>
          <div className="px-dial px-dial-wide" style={{ '--pc': C.pink } as React.CSSProperties}>
            <span className="px-dial-label">Choisis la valeur de x</span>
            <span className="mn-ops" role="group" aria-label="Valeur de x">
              {choices.map((c) => <button key={c} type="button" className="mn-op ch-op" disabled={!idle} aria-pressed={x === c} onClick={() => setX(c)}>{c}</button>)}
            </span>
          </div>
          <button type="button" className="px-launch" disabled={!idle || x === null} onClick={go}>{phase === 'running' ? 'Sur le fil…' : 'En piste !'}</button>
        </>
      }
    >
      <div className="px-hud" data-on={!idle}><span>Gauche <b>{l}</b></span><span>Droite <b>{r}</b></span></div>
      {idle && (
        <div className="mn-order">
          <span className="mn-count">Traversée {turn + 1} sur {tests.length}<span aria-hidden="true">{tests.map((_, i) => <i key={i} data-on={i < turn} />)}</span></span>
          <p>Pour quelle valeur de x cette égalité est-elle vraie ?</p>
          <p className="lm-formula">{equality}</p>
        </div>
      )}
      <div aria-live="polite">
        {over && x !== null && (
          <GameResult
            ok={phase === 'won'} title={phase === 'won' ? (last ? 'ROI DU FIL' : 'EN ÉQUILIBRE') : 'PLOUF'}
            text={phase === 'won'
              ? <>Pour x = {x}, à gauche : <strong>{left.work(x)}</strong>, à droite : <strong>{right.work(x)}</strong>. Les deux membres ont la même valeur : l'égalité est vraie.</>
              : <>Pour x = {x}, à gauche : <strong>{left.work(x)}</strong>, à droite : <strong>{right.work(x)}</strong>. {`${l}\u00a0≠\u00a0${r}`} : l'égalité est fausse, et le chat a penché à {l > r ? 'gauche' : 'droite'}.</>}
          >
            {phase === 'lost' ? <button type="button" className="px-go" onClick={() => load(turn)}>Tester une autre valeur</button>
              : !last ? <button type="button" className="px-go" onClick={() => load(turn + 1)}>Traversée suivante →</button>
                : <><button type="button" className="px-go" onClick={onStart}>Passer aux exercices ↓</button><button type="button" className="btn-secondary" onClick={() => load(0, true)}>Rejouer</button></>}
          </GameResult>
        )}
      </div>
    </GameStage>
  );
}
