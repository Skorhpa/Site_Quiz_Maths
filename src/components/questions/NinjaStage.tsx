import { useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import { pick, randInt, shuffle } from './anglesData';
import {
  Flaps, GameResult, GameStage, boom, clamp, confetti, drawParticles, drawStars, ease, reducedMotion, stepParticles, useScene, useStage,
  type Particle,
} from './MiniGameKit';
import {
  B, blockColor, canDrop, drawBlock, drawFlash, drawFused, drawNinja, drawPole, drawScroll, drawSign, drawTrail, makeScenery, ninjaSprite,
  type Place, type Scenery,
} from './ninjaArt';
import { Adventure, BonusWon, Loot, type Bonus, type GameProps, type OpeningProps } from './MiniGameFinale';
import { BELTS, NinjaDuel } from './NinjaDuel';

/**
 * « Sabre ninja » (Calcul littéral 5ᵉ, écriture simplifiée) : l'expression est un chemin de blocs, barré par des bambous
 * marqués ×. L'élève choisit ceux que le ninja tranche ; il saute les autres. Un × tranché rapproche ses deux voisins :
 * 4 et a donnent 4a, mais 2 et 3 donnent 23, et le chemin explose. Un × oublié arrête le ninja.
 *
 * Trois chemins, dans trois lieux, puis un duel (NinjaDuel). Un chemin réussi du premier coup donne un parchemin.
 *
 * Repère du monde : le sol est à y = 0, le premier bloc commence à x = 0, le ninja court sur les blocs.
 */

const G = 88;                // largeur du passage occupé par un bambou
const STOP = 58;             // le ninja s'arrête à cette distance du bambou
const START = -96;

const PLACES: Place[] = ['village', 'bambous', 'neige'];
const PLACE_NAMES = ['Village', 'Bambous', 'Montagne'];
const SCROLLS: Bonus[] = [
  { icon: '🛡️', name: 'Bouclier', power: 'une vie de plus pour le duel' },
  { icon: '⏳', name: 'Sablier', power: 'les attaques de l’Oni sont plus lentes' },
  { icon: '👥', name: 'Clones', power: 'un coup double toutes les 3 réussites, au lieu de 5' },
];

// ── Les expressions ───────────────────────────────────────────────────────────

/** Le × n° i ne peut pas disparaître entre deux nombres. */
const canCut = (e: string[], i: number) => canDrop(e[i - 1]!, e[i + 1]!);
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
    pick([[n(), '×', a, '×', b, '+', n(), '×', n()], [n(), '×', n(), '×', c, '−', a, '×', b]]),
    pick([[n(), '×', '(', a, '+', n(), '×', n(), ')', '+', b, '×', c], [b, '×', '(', n(), '×', n(), '−', c, ')', '+', n(), '×', a]]),
  ];
}

type Phase = 'idle' | 'running' | 'lost' | 'won';
type Mode = 'run' | 'slash' | 'jump' | 'bong' | 'boom' | 'end';
interface Sim { t: number; x: number; y: number; r: number; mode: Mode; m: number; next: number; cuts: Record<number, number>; parts: Particle[]; shake: number; aim: number; at: number; k: number; wait: number; slow: number; trail: { x: number; y: number }[] }
const freshSim = (): Sim => ({ t: 0, x: START, y: 0, r: 0, mode: 'run', m: 0, next: 0, cuts: {}, parts: [], shake: 0, aim: NaN, at: NaN, k: NaN, wait: 0, slow: 0, trail: [] });

export const NinjaStage = (props: GameProps) => <Adventure game="ninja" Opening={NinjaPaths} Finale={NinjaDuel} {...props} />;

function NinjaPaths({ best, onFinale, onBack, onStart }: OpeningProps) {
  const [paths] = useState(newPaths);
  const [turn, setTurn] = useState(0);
  const [cut, setCut] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  /** Chemins où le ninja est tombé au moins une fois : plus de parchemin. */
  const [fallen, setFallen] = useState<boolean[]>([]);
  const stage = useStage();
  const { view } = stage;
  const sim = useRef<Sim>(freshSim());

  const expr = paths[turn]!, crosses = crossesOf(expr);
  /** Premier × mal traité (−1 si tout est juste). */
  const slip = crosses.find((i) => cut.includes(i) !== canCut(expr, i)) ?? -1;
  const small = view.w < 720, still = reducedMotion();
  const live = useRef({ phase, expr, cut, crosses, slip, turn, prize: true });
  live.current = { phase, expr, cut, crosses, slip, turn, prize: !fallen[turn] };

  useScene(stage, (ctx, dpr, col) => {
    const body = ninjaSprite();
    let scenery: Scenery | null = null;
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

    const step = (raw: number) => {
      sim.current.slow = Math.max(0, sim.current.slow - raw);
      const dt = sim.current.slow > 0 ? raw * 0.3 : raw; // bref ralenti à chaque coup de sabre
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
            else if (chosen.includes(j)) { go('slash'); s.cuts[j] = 0; s.shake = 7; s.slow = 0.22; boom(s.parts, cx, -92, 26, 330, [C.green, C.mint, '#F0EDE8'], false); }
            else go(canCut(e, j) ? 'bong' : 'jump');
          }
        } else if (s.mode === 'slash') {
          if (s.m > 0.42) {
            if (canCut(e, j!)) { s.next++; go('run'); }
            else if (s.m > 1.15) { go('boom'); s.shake = 26; boom(s.parts, xs[j!]!, -B / 2, 100, 620, [C.rose, C.orange, '#F0EDE8'], false); boom(s.parts, xs[j!]!, -B / 2, 24, 240, ['#7A7F94'], true); }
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
        } else {
          if (s.m <= dt && live.current.prize) boom(s.parts, end - B / 2, -B - 116, 40, 260, [C.orange, '#F0EDE8'], false);
          s.y = B + Math.sin(clamp(s.m / 0.5) * Math.PI) * 46;
          if (s.m > 0.75) setPhase('won');
        }
        s.trail = [...s.trail, { x: s.x, y: s.y }].slice(-4);
      } else if (ph === 'won' && !still) s.wait = confetti(s.parts, s.wait - dt, Math.random() * end, -150 - Math.random() * 90);

      // caméra : tout le chemin au départ, au plus près du ninja pendant la course, puis la partie utile à droite du message
      const near = ph === 'running' || ph === 'lost', aim = ph === 'lost' ? cx : ph === 'won' ? end / 2 : ph === 'running' ? s.x + 90 : (end + START) / 2, at = view.w * (small || ph === 'idle' || ph === 'running' ? 0.5 : 0.72);
      const glide = (from: number, to: number) => (Number.isNaN(from) || still ? to : from + (to - from) * Math.min(1, raw * 5));
      s.aim = glide(s.aim, aim); s.at = glide(s.at, at); s.k = glide(s.k, near ? Math.max(zoom(), base * 1.05) : zoom());
    };

    const draw = () => {
      const s = sim.current, { phase: ph, expr: e, cut: chosen, crosses: xx, slip: bad, turn: n, prize } = live.current, k = s.k;
      const { xs, end } = layout();
      if (scenery?.place !== PLACES[n]) scenery = makeScenery(PLACES[n]!, view, dpr, lane, col);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scenery.back(ctx, (end / 2 - s.aim) * 0.1);
      ctx.translate(s.at + (Math.random() - 0.5) * s.shake, lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k); ctx.translate(-s.aim, 0);
      const x0 = s.aim - s.at / k - 30, x1 = s.aim + (view.w - s.at) / k + 30;
      scenery.ground(ctx, x0, x1);

      // blocs ; un mauvais coup de sabre colle deux nombres, qui explosent
      const wrong = bad >= 0 && chosen.includes(bad) && s.cuts[bad] !== undefined, blown = wrong && s.mode === 'boom';
      const heat = wrong ? clamp((s.cuts[bad]! - 0.3) / 0.5) : 0;
      e.forEach((c, i) => {
        if (c === '×') return;
        const fused = wrong && (i === bad - 1 || i === bad + 1);
        if (fused && (blown || heat > 0)) return;
        const lit = ph === 'won' && !still ? Math.max(0, Math.sin(s.t * 6 - i * 0.7)) * 6 : 0;
        ctx.save(); ctx.translate(0, -lit); drawBlock(ctx, xs[i]!, c, blockColor(c)); ctx.restore();
      });
      if (wrong && !blown && heat > 0) drawFused(ctx, xs[bad]!, `${e[bad - 1]}${e[bad + 1]}`, heat, s.t);
      if (prize && ph !== 'won' && !(s.mode === 'end' && ph === 'running')) drawScroll(ctx, end - B / 2, -B - 62, still ? 0 : s.t);
      // bambous
      for (const i of xx) {
        const cutFor = s.cuts[i];
        ctx.save();
        if (cutFor === undefined) {
          ctx.translate(xs[i]! + G / 2, 0);
          if (ph !== 'idle' && s.mode === 'bong' && i === bad) ctx.rotate(Math.sin(s.m * 30) * 0.13 * Math.max(0, 1 - s.m));
          drawPole(ctx, 0, 104); drawSign(ctx, ph === 'idle' && chosen.includes(i));
          if (ph === 'idle' && chosen.includes(i)) { ctx.strokeStyle = C.pink; ctx.lineWidth = 4; ctx.setLineDash([9, 7]); ctx.beginPath(); ctx.moveTo(-34, -62); ctx.lineTo(34, -90); ctx.stroke(); ctx.setLineDash([]); }
        } else if (cutFor < 1.2) {
          ctx.translate(xs[i]! + G / 2 + cutFor * 170, -240 * cutFor + 560 * cutFor * cutFor); ctx.translate(0, -90); ctx.rotate(cutFor * 5); ctx.translate(0, 90);
          drawPole(ctx, 72, 104); drawSign(ctx, true);
        }
        ctx.restore();
      }

      // ninja
      const run = ph === 'running' && s.mode === 'run', down = s.mode === 'bong' && ph !== 'idle';
      const slash = s.mode === 'slash' && ph === 'running' ? clamp(s.m / 0.16) : 0, x = s.x - (down ? 10 * clamp(s.m) : 0);
      if (ph === 'running') drawTrail(ctx, body, s.trail);
      drawNinja(ctx, body, { x, y: s.y, r: down && still ? -Math.PI / 2 : s.r, t: s.t, run, slash, up: s.mode === 'end' && ph !== 'idle', down });
      if (slash) drawFlash(ctx, s.x + 34, -B - 34, s.m / 0.3);
      if (down && s.m > 0.6) drawStars(ctx, s.x - 74, -s.y - 52, s.t);
      if (!still) scenery.weather(ctx, x0, x1, 330 * Math.max(1, base / k), s.t);
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [body.img] };
  }, [phase, turn, paths, cut]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const idle = phase === 'idle', over = phase === 'lost' || phase === 'won', last = turn === paths.length - 1;
  const go = () => {
    sim.current = { ...freshSim(), aim: sim.current.aim, at: sim.current.at, k: sim.current.k };
    if (slip >= 0) setFallen(paths.map((_, i) => !!fallen[i] || i === turn));
    setPhase(still ? (slip < 0 ? 'won' : 'lost') : 'running');
    if (small) stage.fieldRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' }); // le bouton est sous la scène
  };
  const load = (n: number) => {
    sim.current = freshSim();
    setTurn(n); setCut([]); setPhase('idle');
  };
  const toggle = (i: number) => setCut(cut.includes(i) ? cut.filter((x) => x !== i) : [...cut, i]);

  const before = spaced(expr.join('')), after = spaced(written(expr, cut));
  const kept = crosses.find((i) => !canCut(expr, i));
  const [l, r] = [expr[slip - 1] ?? '', expr[slip + 1] ?? ''];
  return (
    <GameStage
      stage={stage} name="nj-stage" label="Le ninja qui tranche les signes ×" words={['SABRE', 'NINJA']} onBack={onBack}
      pitch={<>Des bambous × barrent le chemin ! Marque ceux que l'on a <strong>le droit de supprimer</strong> : le ninja les tranche et saute les autres. Réussis du premier coup pour gagner un parchemin, utile au duel final.</>}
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
      <div className="mn-count nj-count">{PLACE_NAMES[turn]}<span aria-hidden="true">{paths.map((_, i) => <i key={i} data-on={i < turn || phase === 'won' && i === turn} />)}</span></div>
      <Loot bonuses={SCROLLS} fallen={fallen} done={turn + (phase === 'won' ? 1 : 0)} ranks={BELTS} best={best} />
      {best > 0 && idle && turn === 0 && <button type="button" className="btn-secondary gf-skip" onClick={() => onFinale([false, false, false])}>Aller droit au duel, sans parchemin</button>}
      <div aria-live="polite">
        {over && (
          <GameResult
            ok={phase === 'won'} title={phase === 'won' ? 'BIEN TRANCHÉ' : cut.includes(slip) ? 'EXPLOSION' : 'BONG'}
            text={phase === 'won'
              ? <><strong>{before} = {after}.</strong> {kept === undefined
                ? <>On supprime le signe × entre un nombre et une lettre, et entre deux lettres.</>
                : <>Entre {expr[kept - 1]} et {expr[kept + 1]}, deux nombres, on garde le signe × ou on calcule : {expr[kept - 1]} × {expr[kept + 1]} = {Number(expr[kept - 1]) * Number(expr[kept + 1])}.</>}
                {!fallen[turn] && <BonusWon bonus={SCROLLS[turn]!} />}</>
              : cut.includes(slip)
                ? <>Sans le signe ×, {l} et {r} se collent et on lit <strong>{l}{r}</strong>. Or {l} × {r} = {Number(l) * Number(r)} : on ne supprime jamais × <strong>entre deux nombres</strong>.</>
                : <>Le ninja a foncé dans le × entre <strong>{l}</strong> et <strong>{r === '(' ? 'la parenthèse' : r}</strong>. Celui-là, on peut le supprimer : {r === '(' ? <>il est devant une parenthèse.</> : <>{l} × {r} s'écrit {l}{r}.</>}</>}
          >
            {phase === 'lost' ? <button type="button" className="px-go" onClick={() => load(turn)}>Reprendre le chemin</button>
              : !last ? <button type="button" className="px-go" onClick={() => load(turn + 1)}>Chemin suivant →</button>
                : <><button type="button" className="px-go" onClick={() => onFinale(paths.map((_, i) => !fallen[i]))}>Affronter l’Oni →</button><button type="button" className="btn-secondary" onClick={onStart}>Aller aux exercices ↓</button></>}
          </GameResult>
        )}
      </div>
    </GameStage>
  );
}
