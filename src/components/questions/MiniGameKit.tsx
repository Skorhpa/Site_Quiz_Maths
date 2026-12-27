import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import { pick } from './anglesData';

/**
 * Outils communs aux mini-jeux d'ouverture (Parallèle Express en 5ᵉ ; Virgule spatiale, Méga chenille, Manchot canon et
 * Opération abysses en 6ᵉ).
 * Styles : préfixe `px-` dans global.css.
 */

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── Dessin sur canvas ─────────────────────────────────────────────────────────

export const alpha = (hex: string, a: number) => `${hex}${Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0')}`;
/** Pseudo-hasard stable : le même décor à chaque passage. */
export const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Image dessinable sur canvas ; `box` = x, y, largeur, hauteur du dessin SVG. */
export function sprite(markup: string, [x, y, w, h]: readonly [number, number, number, number]) {
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="${x} ${y} ${w} ${h}">${markup}</svg>`)}`;
  return img;
}

type Box = readonly [number, number, number, number];
/** Dessin SVG recopié dans un canvas dès qu'il est chargé, pour ne pas le recalculer à chaque image. */
export function baked(markup: string, box: Box) {
  const img = sprite(markup, box);
  let copy: HTMLCanvasElement | null = null;
  const draw = (ctx: CanvasRenderingContext2D) => {
    if (!copy) {
      if (!img.complete || !img.naturalWidth) return;
      copy = document.createElement('canvas');
      copy.width = box[2] * 2; copy.height = box[3] * 2;
      copy.getContext('2d')!.drawImage(img, 0, 0, copy.width, copy.height);
    }
    ctx.drawImage(copy, ...box);
  };
  return { img, draw };
}
export type Baked = ReturnType<typeof baked>;

/** Couleurs du thème, lues au moment du dessin. */
export function themeColors() {
  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(name).trim();
  return { bg: token('--bg'), text: token('--text'), surface: token('--surface'), surface2: token('--surface2'), night: !document.documentElement.classList.contains('light') };
}

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; smoke: boolean }

/** Ajoute n étincelles (ou volutes de fumée) qui partent de (x, y) dans toutes les directions. */
export function boom(parts: Particle[], x: number, y: number, n: number, speed: number, colors: string[], smoke: boolean) {
  for (let i = 0; i < n; i++) {
    const d = Math.random() * Math.PI * 2, v = speed * (0.25 + Math.random());
    const max = smoke ? 0.9 + Math.random() * 1.1 : 0.4 + Math.random() * 0.9;
    parts.push({ x, y, vx: Math.cos(d) * v, vy: Math.sin(d) * v, life: max, max, size: smoke ? 10 + Math.random() * 22 : 1.5 + Math.random() * 3.5, color: pick(colors), smoke });
  }
}

/** Fait avancer les particules et renvoie celles qui restent. */
export function stepParticles(parts: Particle[], dt: number) {
  for (const e of parts) { e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= 1 - 1.8 * dt; e.vy *= 1 - 1.8 * dt; e.life -= dt; }
  return parts.filter((e) => e.life > 0);
}

export function drawParticles(ctx: CanvasRenderingContext2D, parts: Particle[]) {
  for (const e of parts) {
    const a = e.life / e.max;
    ctx.fillStyle = alpha(e.color, e.smoke ? a * 0.4 : a);
    ctx.beginPath(); ctx.arc(e.x, e.y, e.smoke ? e.size * (2 - a) : e.size, 0, 7); ctx.fill();
  }
}

/** Étoiles qui tournent autour d'une tête sonnée. */
export function drawStars(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  ctx.fillStyle = C.orange; ctx.font = "500 22px 'DM Mono', monospace"; ctx.textAlign = 'center';
  for (let i = 0; i < 3; i++) { const a = t * 4 + i * 2.1; ctx.fillText('★', x + Math.cos(a) * 26, y + Math.sin(a) * 9); }
}
const icons = new Map<string, HTMLCanvasElement>();
/** Émoji peint une seule fois : l'écrire à chaque image coûte cher. */
function iconOf(text: string) {
  let icon = icons.get(text);
  if (!icon) {
    icon = document.createElement('canvas');
    icon.width = icon.height = 88;
    const ctx = icon.getContext('2d')!;
    ctx.font = '60px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 44, 48);
    icons.set(text, icon);
  }
  return icon;
}
/** Bonus à attraper, dans une bulle qui flotte. */
export function drawPrize(ctx: CanvasRenderingContext2D, icon: string, x: number, y: number, t: number) {
  const by = y + Math.sin(t * 3) * 5;
  ctx.fillStyle = alpha(C.orange, 0.3 + Math.sin(t * 5) * 0.08); ctx.beginPath(); ctx.arc(x, by, 30, 0, 7); ctx.fill();
  ctx.strokeStyle = alpha('#F0EDE8', 0.8); ctx.lineWidth = 2.5; ctx.stroke();
  ctx.drawImage(iconOf(icon), x - 22, by - 22, 44, 44);
}

/** Met à jour un compteur de la page seulement s'il change : le réécrire à chaque image ralentit tout le dessin. */
export function setText(el: HTMLElement | null, text: string) { if (el && el.textContent !== text) el.textContent = text; }

/** À poser en `ref` sur le message de fin : la page défile juste assez pour le montrer en entier. */
export const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'nearest' });

/** Fait défiler la page jusqu'aux exercices, sous le rappel de cours. */
export const goToExercises = () => document.querySelector('.pv-layout')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

// ── Scène : mise en page, taille et boucle de dessin ──────────────────────────

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = (u: number) => { const c = clamp(u); return c * c * (3 - 2 * c); };

/** Taille de la scène ; `top` et `field` situent la zone de jeu (px-field) à l'intérieur. */
export interface View { w: number; h: number; top: number; field: number }

export function useStage() {
  const stageRef = useRef<HTMLElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), fieldRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ w: 0, h: 0, top: 0, field: 0 });
  useLayoutEffect(() => {
    const s = stageRef.current!, f = fieldRef.current!;
    const measure = () => {
      const v = { w: s.clientWidth, h: s.clientHeight, top: f.offsetTop, field: f.offsetHeight };
      setView((o) => (o.w === v.w && o.h === v.h && o.top === v.top && o.field === v.field ? o : v));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(s);
    return () => ro.disconnect();
  }, []);
  return { stageRef, canvasRef, fieldRef, view };
}
export type Stage = ReturnType<typeof useStage>;

export interface SceneLoop { step: (dt: number) => void; draw: () => void; images: HTMLImageElement[] }

/**
 * Boucle de dessin, en pause hors de l'écran. Si l'élève a désactivé les animations : une image fixe, redessinée quand
 * une valeur de `frozen` change.
 */
export function useScene({ canvasRef, view }: Stage, build: (ctx: CanvasRenderingContext2D, dpr: number, col: ReturnType<typeof themeColors>) => SceneLoop, frozen: unknown[]) {
  const still = reducedMotion();
  useEffect(() => {
    if (!view.w) return;
    const canvas = canvasRef.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = view.w * dpr;
    canvas.height = view.h * dpr;
    const { step, draw, images } = build(canvas.getContext('2d')!, dpr, themeColors());
    if (still) {
      const paint = () => { step(0); draw(); };
      paint();
      for (const img of images) img.onload = paint;
      return;
    }
    let raf = 0, last = 0, visible = true;
    const frame = (now: number) => {
      const dt = Math.min(0.033, (now - (last || now)) / 1000);
      last = now;
      if (visible) { step(dt); draw(); }
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; last = 0; });
    io.observe(canvas);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [view, ...(still ? frozen : frozen.map(() => 0))]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Cadre d'un mini-jeu : titre à palettes, consigne, zone de jeu (`children`) et pupitre de commande (`desk`). */
export function GameStage({ stage, name, label, words, pitch, bar, onBack, desk, children }: {
  stage: Stage; name: string; label: string; words: [string, string]; pitch: React.ReactNode; bar?: React.ReactNode; onBack: () => void; desk: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <section className={`px-stage ${name}`} ref={stage.stageRef} aria-label={label}>
      <canvas ref={stage.canvasRef} className="px-canvas" aria-hidden="true" />
      <div className="px-stage-top">
        <button type="button" className="px-back" onClick={onBack}>← Retour</button>
        <h2 className="px-title"><Flaps text={words[0]} /> <Flaps text={words[1]} /></h2>
        <p className="px-pitch">{pitch}</p>
        {bar}
      </div>
      <div className="px-field" ref={stage.fieldRef}>{children}</div>
      <div className="px-console">{desk}</div>
    </section>
  );
}

/** Message de fin de partie, avec ses boutons (`children`). */
export function GameResult({ ok, title, text, children }: { ok: boolean; title: string; text: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="px-result" ref={reveal} data-ok={ok}>
      <Flaps text={title} />
      <p>{text}</p>
      <div className="px-result-actions">{children}</div>
    </div>
  );
}

/** Confettis de victoire : une salve toutes les 0,42 s. Renvoie le temps restant avant la prochaine. */
export function confetti(parts: Particle[], wait: number, x: number, y: number) {
  if (wait > 0 || parts.length > 500) return wait;
  boom(parts, x, y, 46, 330, [pick([C.green, C.orange, C.pink, C.blue, C.violet])], false);
  return 0.42;
}

// ── Afficheur à palettes ──────────────────────────────────────────────────────

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';

/** Chaque palette défile quelques caractères avant de s'arrêter sur le bon. */
export function Flaps({ text, className = '' }: { text: string; className?: string }) {
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (reducedMotion()) { setShown(text); return; }
    let tick = 0;
    const last = 5 + text.length * 2;
    const id = setInterval(() => {
      tick++;
      if (tick >= last) { setShown(text); clearInterval(id); return; }
      setShown([...text].map((c, i) => {
        if (tick >= 5 + i * 2 || !/[\p{L}\d]/u.test(c)) return c;
        const set = /\d/.test(c) ? DIGITS : LETTERS;
        return set[Math.floor(Math.random() * set.length)]!;
      }).join(''));
    }, 48);
    return () => clearInterval(id);
  }, [text]);
  return (
    <span className={`px-flaps ${className}`}>
      <span className="px-sr">{text}</span>
      {[...shown].map((c, i) => (
        <span key={i} className="px-flap" aria-hidden="true"><span key={c} className="px-flap-c">{c}</span></span>
      ))}
    </span>
  );
}
