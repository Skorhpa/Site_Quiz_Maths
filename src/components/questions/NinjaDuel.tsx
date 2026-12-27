import { useRef } from 'react';
import { C } from './ProportionnaliteVividKit';
import { pick, randInt, shuffle } from './anglesData';
import {
  GameStage, boom, clamp, confetti, drawParticles, drawStars, ease, reducedMotion, stepParticles, useScene, useStage,
  type Particle,
} from './MiniGameKit';
import {
  B, blockColor, blockWidth, canDrop, drawBlock, drawFlash, drawFused, drawNinja, drawPole, drawSign, drawTrail, isNum, makeScenery, ninjaSprite, oniSprites,
} from './ninjaArt';
import { FinaleDesk, FinaleHud, FinaleResult, useFinale, type FinaleProps } from './MiniGameFinale';

/**
 * Duel final de « Sabre ninja » : l'Oni des × lance des produits. Avant l'impact, l'élève décide si le ninja tranche le ×
 * (il peut disparaître : 7 × b = 7b) ou saute (il doit rester : 4 × 5). Chaque bonne décision renvoie un coup ; une
 * erreur coûte une vie et met le combat en pause, le temps de lire la correction.
 *
 * Repère du monde : le sol est à y = 0, le ninja attend en x = 0, l'Oni est en x = d.
 */

const LIFE = 12;             // points de vie de l'Oni
const GAP = 88;              // passage occupé par le bambou d'un projectile
const CONTACT = 62;          // le projectile touche le ninja à cette distance
const TIMES = [6.5, 5.4, 4.6] as const; // secondes de vol selon l'humeur de l'Oni
/** De la plus basse à la plus haute. */
export const BELTS = ['blanche', 'jaune', 'orange', 'verte', 'bleue', 'marron', 'noire'].map((c) => `Ceinture ${c}`);

interface Shot { a: string; b: string }
const join = (q: Shot) => `${q.a}${q.b}`, times = (q: Shot) => `${q.a} × ${q.b}`;

function newShot(mood: number): Shot {
  const n = () => String(randInt(2, 9)), [x, y] = shuffle(['a', 'b', 'c', 'n', 't', 'y']) as [string, string];
  const group = `(${x}${pick(['+', '−'])}${n()})`;
  if (Math.random() < 0.45) return mood === 2 && Math.random() < 0.6 ? { a: n(), b: `${n()}${x}` } : { a: n(), b: n() };
  return pick<Shot>([
    [{ a: n(), b: x }, { a: n(), b: x }, { a: x, b: y }],
    [{ a: n(), b: x }, { a: x, b: y }, { a: n(), b: group }, { a: y, b: group }],
    [{ a: `${n()}${x}`, b: y }, { a: x, b: y }, { a: n(), b: group }, { a: `${n()}${y}`, b: group }],
  ][mood]!);
}

/** Ce qu'il fallait retenir du projectile. */
function lesson(q: Shot) {
  if (canDrop(q.a, q.b)) return `${times(q)} s’écrit ${join(q)}`;
  const letter = q.b.replace(/\d/g, '');
  return `${times(q)} = ${Number(q.a) * parseInt(q.b, 10)}${letter}, et non ${join(q)}`;
}

const IDLE: Shot = { a: '4', b: 'a' };

type Mode = 'rest' | 'fly' | 'slash' | 'shot' | 'jump' | 'bong' | 'boom' | 'dead';
interface Sim {
  t: number; m: number; mode: Mode; px: number; x: number; y: number; r: number; star: number; hurt: number; twin: boolean; slow: number;
  parts: Particle[]; shake: number; trail: { x: number; y: number }[]; at: number; d: number; wait: number;
}
const freshSim = (): Sim => ({
  t: 0, m: 0, mode: 'rest', px: 0, x: 0, y: 0, r: 0, star: -1, hurt: 0, twin: false, slow: 0,
  parts: [], shake: 0, trail: [], at: NaN, d: NaN, wait: 0,
});

/** Le ninja à sa place, avant chaque attaque. */
const STAND = { x: 0, y: 0, r: 0, star: -1 };

export function NinjaDuel({ bonuses, onWin, onBack, onStart, onReplay }: FinaleProps) {
  const stage = useStage();
  const { view } = stage;
  const sim = useRef<Sim>(freshSim());
  const small = view.w < 720, still = reducedMotion();
  const run = useFinale<Shot>(stage, {
    goal: LIFE, bonuses, make: newShot, id: times, lesson, onWin, double: 'Attaque des clones !',
    right: (q, move) => (move === 'cut') === canDrop(q.a, q.b),
    keys: { ArrowRight: () => 'cut', ArrowUp: () => 'jump' },
    onPlay: (reset) => {
      if (reset) sim.current = { ...freshSim(), at: sim.current.at, d: sim.current.d };
      Object.assign(sim.current, STAND, { mode: still ? 'fly' : 'rest', m: 0 });
    },
  });
  const { phase, left, lives, shown, level } = run;

  // ── Scène ──────────────────────────────────────────────────────────────────
  useScene(stage, (ctx, dpr, col) => {
    const body = ninjaSprite(), oni = oniSprites();
    const lane = view.top + view.field * 0.87, k = clamp(view.w / 1080, 0.6, 1.1);
    const scenery = makeScenery('chateau', view, dpr, lane, col);
    const homeN = small ? 54 : 190, homeO = view.w - (small ? 62 : 160), edge = (view.w - homeO) / k;
    const sparks = [C.green, C.mint, '#F0EDE8'];

    const step = (raw: number) => {
      const s = sim.current, now = run.live.current, { phase: ph } = now, q = now.q.current ?? IDLE;
      s.slow = Math.max(0, s.slow - raw);
      const dt = s.slow > 0 ? raw * 0.3 : raw; // bref ralenti à chaque coup de sabre
      s.t += dt; s.m += dt;
      s.shake = Math.max(0, s.shake - raw * 22); s.hurt = Math.max(0, s.hurt - dt);
      s.parts = stepParticles(s.parts, dt);
      const aside = !small && (ph === 'slip' || ph === 'ko' || ph === 'won'); // le message occupe la gauche
      const glide = (from: number, to: number) => (Number.isNaN(from) || still ? to : from + (to - from) * Math.min(1, raw * 5));
      const won = ph === 'won', atN = aside ? view.w * (won ? 0.52 : 0.62) : homeN + (ph === 'slip' || ph === 'ko' ? 50 : 0);
      s.at = glide(s.at, atN);
      s.d = glide(s.d, (won ? view.w - atN : aside ? view.w * 0.87 - atN : homeO - atN) / k - (won ? 215 : 0)); // vaincu, l'Oni tombe de tout son long

      const wa = blockWidth(q.a), w = wa + GAP + blockWidth(q.b), ok = canDrop(q.a, q.b);
      const start = Math.min(s.d - 60, s.d + edge - 8 - w);
      const go = (mode: Mode) => { s.mode = mode; s.m = 0; };
      const impact = () => {
        const { left, twin } = now.hit();
        s.twin = twin; s.hurt = 0.6; s.shake = s.twin ? 24 : 12;
        boom(s.parts, s.d - 20, -100, s.twin ? 80 : 40, s.twin ? 560 : 400, [C.orange, C.mint, '#F0EDE8'], false);
        if (left === 8 || left === 4 || !left) boom(s.parts, s.d, -60, 18, 200, ['#7A7F94', C.rose], true); // il change d'humeur
        return left;
      };
      if (still) {
        s.px = CONTACT + (start - CONTACT) * 0.6;
        if (ph === 'slip' || ph === 'ko') { s.x = -20; s.y = 0; s.r = -Math.PI / 2; } else { s.x = 0; s.y = 0; s.r = 0; }
        return;
      }
      if (ph === 'won') { s.x = 0; s.y = Math.abs(Math.sin(s.t * 5)) * 26; s.r = 0; s.wait = confetti(s.parts, s.wait - dt, (Math.random() - 0.3) * 500, -170 - Math.random() * 90); }
      if (ph !== 'play') return;

      if (s.mode === 'rest') { if (s.m > 0.55) { now.next(); Object.assign(s, STAND); go('fly'); } }
      else if (s.mode === 'fly') {
        const time = TIMES[now.level]! * now.ease, move = now.move.current;
        if (s.m <= dt) s.px = start;
        s.px -= move ? 1500 * dt : ((start - CONTACT) / time) * dt; // une fois la décision prise, le choc est immédiat
        if (s.px <= CONTACT) { s.px = CONTACT; go(move === 'cut' ? 'slash' : move === 'jump' && !ok ? 'jump' : 'bong'); }
      } else if (s.mode === 'slash') {
        const u = ease(s.m / 0.1);
        s.x = u * (CONTACT + wa + GAP / 2 - 58); s.y = u * B;
        if (s.m - dt <= 0.1 && s.m > 0.1) { s.slow = 0.22; s.shake = 8; boom(s.parts, CONTACT + wa + GAP / 2, -92, 28, 340, sparks, false); }
        if (ok && s.m > 0.42) go('shot');
        else if (!ok && s.m > 1.1) { go('boom'); s.shake = 26; boom(s.parts, CONTACT + wa, -B / 2, 100, 620, [C.rose, C.orange, '#F0EDE8'], false); boom(s.parts, CONTACT + wa, -B / 2, 20, 240, ['#7A7F94'], true); }
      } else if (s.mode === 'shot') {
        const back = 1 - ease(s.m / 0.25);
        s.x = back * (CONTACT + wa + GAP / 2 - 58); s.y = back * B;
        s.px = CONTACT + (s.d - 40 - CONTACT) * clamp(s.m / 0.28) ** 2;
        if (s.m > 0.28) go(impact() ? 'rest' : 'dead');
      } else if (s.mode === 'jump') {
        const u = clamp(s.m / 0.8);
        s.y = 4 * u * (1 - u) * 215; s.r = u * Math.PI * 2;
        s.px = CONTACT - ease((u - 0.05) / 0.85) * (w + 170);
        if (u > 0.4 && s.star < 0) s.star = 0;
        if (s.star >= 0 && s.star < 1) { s.star += dt / 0.24; if (s.star >= 1 && !impact()) go('dead'); }
        if (s.mode === 'jump' && u === 1) { s.y = 0; s.r = 0; go('rest'); }
      } else if (s.mode === 'bong') {
        const hitAt = CONTACT + wa - 26, u = clamp((s.m - 0.14) / 0.6);
        if (s.m - dt <= 0.14 && s.m > 0.14) { s.shake = 14; boom(s.parts, hitAt + 30, -B - 60, 26, 280, [C.orange, '#F0EDE8'], false); }
        s.x = s.m < 0.14 ? (hitAt * s.m) / 0.14 : hitAt - u * (hitAt + 40); s.y = s.m < 0.14 ? (B * s.m) / 0.14 : B * (1 - u) + 4 * u * (1 - u) * 70; s.r = -u * Math.PI / 2;
        if (s.m > 1.2) now.slip();
      } else if (s.mode === 'boom') {
        const u = clamp(s.m / 0.75), from = CONTACT + wa + GAP / 2 - 58;
        s.x = from - u * (from + 40); s.y = B * (1 - u) + 4 * u * (1 - u) * 150; s.r = -u * Math.PI * 2.5;
        if (u === 1) s.r = -Math.PI / 2;
        if (s.m > 1.1) now.slip();
      } else if (s.mode === 'dead') {
        s.y = Math.max(0, s.y - 500 * dt); s.r = 0; s.x *= 1 - Math.min(1, dt * 8);
        if (Math.random() < dt * 9) boom(s.parts, s.d + (Math.random() - 0.5) * 120, -Math.random() * 180, 22, 300, [C.orange, C.rose, '#F0EDE8'], false);
        if (s.m > 1.3) now.finish();
      }
      s.trail = s.mode === 'fly' || s.mode === 'rest' ? [] : [...s.trail, { x: s.x, y: s.y }].slice(-4);
    };

    const draw = () => {
      const s = sim.current, { phase: ph, level: angry, q: { current } } = run.live.current, q = current ?? IDLE;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scenery.back(ctx, (s.at - homeN) * 0.12);
      ctx.translate(s.at + (Math.random() - 0.5) * s.shake, lane + (Math.random() - 0.5) * s.shake); ctx.scale(k, k);
      const x0 = -s.at / k - 30, x1 = (view.w - s.at) / k + 30;
      scenery.ground(ctx, x0, x1);

      // l'Oni : il respire, arme son lancer, recule quand il est touché
      const beaten = ph === 'won' || s.mode === 'dead', fall = s.mode === 'dead' && ph !== 'won' ? ease(s.m / 0.9) : beaten ? 1 : 0;
      const breath = still ? 0 : Math.sin(s.t * (2.5 + angry * 1.5)) * 0.015, throwing = s.mode === 'fly' && ph === 'play' && !still ? 1 - clamp(s.m / 0.35) : 0;
      const laugh = (s.mode === 'bong' || s.mode === 'boom') && !still ? Math.abs(Math.sin(s.t * 14)) * 7 : 0;
      ctx.save(); ctx.translate(s.d + (s.hurt > 0 ? Math.sin(s.hurt * 50) * 9 + 14 * s.hurt : 0), -laugh);
      ctx.rotate(fall * 1.45); if (fall) ctx.translate(-20 * fall, 12 * fall);
      const size = 0.9 + angry * 0.06; ctx.scale(size * (1 - breath), size * (1 + breath));
      ctx.save(); ctx.translate(-62, -62); ctx.rotate(-0.5 - throwing * 1.5); oni.club.draw(ctx); ctx.restore();
      oni.moods[angry]!.draw(ctx);
      if (s.hurt > 0.4) { ctx.globalAlpha = 0.5; ctx.globalCompositeOperation = 'lighter'; oni.moods[angry]!.draw(ctx); }
      ctx.restore();
      if (beaten) drawStars(ctx, s.d + 150, -70, s.t);

      // le projectile
      const { a, b } = q, wa = blockWidth(a), wb = blockWidth(b), ok = canDrop(a, b), cutFor = s.mode === 'slash' ? s.m - 0.1 : -1;
      const flying = s.mode === 'fly' || s.mode === 'jump' || s.mode === 'bong' || s.mode === 'slash';
      if (flying && ph !== 'won' && ph !== 'intro' && !(still && ph !== 'play')) {
        const heat = cutFor > 0 && !ok ? clamp((cutFor - 0.25) / 0.6) : 0, gap = GAP * (cutFor > 0 ? 1 - ease(cutFor / 0.25) : 1);
        const pop = s.mode === 'fly' && !still ? ease(s.m / 0.22) : 1;
        ctx.save(); ctx.translate(s.px + (wa + GAP + wb) / 2, 0); ctx.scale(pop, pop); ctx.translate(-(wa + GAP + wb) / 2, 0);
        if (heat > 0) drawFused(ctx, wa, join(q), heat, s.t);
        else { drawBlock(ctx, 0, a, blockColor(a)); drawBlock(ctx, wa + gap, b, blockColor(b)); }
        ctx.save(); ctx.translate(wa + GAP / 2, 0);
        if (cutFor <= 0) {
          if (s.mode === 'bong' && s.m > 0.14) ctx.rotate(Math.sin(s.m * 30) * 0.13 * Math.max(0, 1 - s.m));
          drawPole(ctx, 0, 104); drawSign(ctx, false);
        } else { ctx.translate(cutFor * 220, -240 * cutFor + 560 * cutFor * cutFor - 90); ctx.rotate(cutFor * 5); ctx.translate(0, 90); drawPole(ctx, 72, 104); drawSign(ctx, true); }
        ctx.restore(); ctx.restore();
      }
      if (s.mode === 'shot') { // le produit simplifié est renvoyé à l'Oni
        const lift = Math.sin(clamp(s.m / 0.28) * Math.PI) * 50 + clamp(s.m / 0.28) * 50;
        ctx.save(); ctx.translate(s.px, -lift); drawBlock(ctx, 0, join(q), C.mint, blockWidth(join(q))); ctx.restore();
      }
      if (s.star >= 0 && s.star < 1) {
        ctx.save(); ctx.translate(20 + (s.d - 30) * s.star, -(200 - 90 * s.star)); ctx.rotate(s.t * 30); ctx.fillStyle = '#F0EDE8'; ctx.beginPath();
        for (let i = 0; i < 8; i++) { const z = (i * Math.PI) / 4, r = i % 2 ? 7 : 22; ctx.lineTo(Math.cos(z) * r, Math.sin(z) * r); }
        ctx.fill(); ctx.restore();
      }

      // le ninja, et ses clones quand la série est assez longue
      const pose = { x: s.x, y: s.y, r: s.r, t: s.t, run: false, slash: s.mode === 'slash' && ph === 'play' ? clamp((s.m - 0.04) / 0.16) : 0, up: ph === 'won', down: (s.mode === 'bong' && s.m > 0.14) || (s.mode === 'boom' && s.m > 0.75) || (still && (ph === 'slip' || ph === 'ko')) };
      if (!still && ph === 'play') drawTrail(ctx, body, s.trail);
      drawNinja(ctx, body, pose);
      if (pose.slash && s.m > 0.1) drawFlash(ctx, s.x + 34, -B - 34, (s.m - 0.1) / 0.2);
      if (s.twin && s.hurt > 0) for (const side of [-1, 1]) {
        ctx.save(); ctx.globalAlpha = 0.65; ctx.translate(s.d + side * 95, -70 - s.hurt * 40); ctx.scale(-side, 1);
        drawNinja(ctx, body, { ...pose, x: 0, y: 0, r: 0, down: false, up: false, slash: clamp((0.6 - s.hurt) / 0.2) }); drawFlash(ctx, 34, -34, (0.6 - s.hurt) / 0.4); ctx.restore();
      }
      if (pose.down && s.m > 0.7) drawStars(ctx, s.x - 64, -s.y - 52, s.t);
      if (!still) scenery.weather(ctx, x0, x1, 340, s.t);
      drawParticles(ctx, s.parts);
    };
    return { step, draw, images: [body.img, oni.club.img, ...oni.moods.map((m) => m.img)] };
  }, [phase, left, lives, shown]);

  // ── Commandes ──────────────────────────────────────────────────────────────
  const failed = run.q.current ?? IDLE, late = !run.moved;
  return (
    <GameStage
      stage={stage} name="nj-stage gf-stage" label="Duel du ninja contre l'Oni des ×" words={['DUEL', 'FINAL']} onBack={onBack}
      pitch={<>L'Oni des × lance ses produits ! <strong>Tranche</strong> le signe × si on a le droit de le supprimer, <strong>saute</strong> par-dessus s'il doit rester. Une bonne décision le touche, une erreur coûte une vie.</>}
      desk={
        <FinaleDesk
          run={run} start="Commencer le duel" ask={shown ? times(shown) : ''} group="Que fait le ninja ?"
          moves={[{ id: 'cut', label: 'Trancher', key: '→', color: C.orange }, { id: 'jump', label: 'Sauter', key: '↑', color: C.sky }]}
        />
      }
    >
      <FinaleHud run={run} label={left === 0 ? 'Oni vaincu' : ['Oni des ×', 'Oni fâché', 'Oni furieux'][level]!} value={left} max={LIFE} />
      <FinaleResult final="le duel" bonus="les trois parchemins"
        run={run} ranks={BELTS} onStart={onStart} onReplay={onReplay} title={late ? 'TROP TARD' : run.moved === 'cut' ? 'EXPLOSION' : 'BONG'}
        text={canDrop(failed.a, failed.b)
          ? <>{late ? 'Il fallait trancher' : 'Ce × pouvait être tranché'} : <strong>{lesson(failed)}</strong>. {isNum(failed.a.at(-1)!) ? 'Après un nombre' : 'Après une lettre'}, on supprime × devant une {failed.b.startsWith('(') ? 'parenthèse' : 'lettre'}.</>
          : <>{late ? 'Il fallait sauter' : 'Ce × devait rester'} : <strong>{lesson(failed)}</strong>. Sans le signe ×, les deux nombres se collent.</>}
      />
    </GameStage>
  );
}
