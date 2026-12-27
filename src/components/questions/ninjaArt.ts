import { C } from './ProportionnaliteVividKit';
import { alpha, baked, clamp, hash, type Baked, type View } from './MiniGameKit';

/**
 * Dessins de « Sabre ninja », communs aux chemins (NinjaStage) et au duel (NinjaDuel).
 * Les décors et les personnages sont peints une seule fois dans des images cachées, puis recopiés : une image coûte
 * ainsi quelques copies au lieu de centaines de tracés.
 */

export const B = 60; // côté d'un bloc
const INK = '#1A1D27', CREAM = '#F0EDE8', NIGHT = '#1F2330';
type Ctx = CanvasRenderingContext2D;

export const isNum = (c: string) => /\d/.test(c);
/** Entre deux morceaux, le signe × ne peut pas disparaître si deux chiffres se collent : 2 × 3, ou 3 × 4a. */
export const canDrop = (left: string, right: string) => !(isNum(left.at(-1)!) && isNum(right[0]!));

// ── Personnages ───────────────────────────────────────────────────────────────

const NINJA = `
<path d="M-18 -52L-44 -64L-36 -50L-45 -40L-17 -44Z" fill="#FB7185"/>
<path d="M-17 -40H17L21 -14H-21Z" fill="#A78BFA"/><path d="M-20 -22H20L21 -14H-21Z" fill="#FB7185"/>
<circle cx="0" cy="-60" r="27" fill="#A78BFA"/><path d="M-24 -48A27 27 0 0 0 24 -48A34 34 0 0 1 -24 -48Z" fill="#1A1D27" opacity=".2"/>
<path d="M-22 -69H27C29 -60 28 -54 25 -51H-20C-24 -56 -25 -62 -22 -69Z" fill="#F0EDE8"/>
<ellipse cx="4" cy="-60" rx="4.500" ry="6" fill="#1A1D27"/><ellipse cx="18" cy="-60" rx="4.500" ry="6" fill="#1A1D27"/>
<path d="M-3 -70L8 -66M25 -70L15 -66" stroke="#1A1D27" stroke-width="3" stroke-linecap="round"/>
<path d="M-26 -74C-14 -82 14 -82 26 -74L27 -68H-27Z" fill="#FB7185"/>`;

/** L'Oni des × : une peau par humeur, calme, fâché, furieux. */
const oni = (skin: string) => `
<path d="M-46 -30H-12V0H-52Z M12 -30H46L52 0H12Z" fill="${skin}"/>
<path d="M-60 -118C-74 -60 -62 -20 0 -20S74 -60 60 -118Z" fill="${skin}"/>
<path d="M-64 -62H64L58 -18L36 -28L18 -14L0 -28L-18 -14L-36 -28L-58 -18Z" fill="#FB923C"/>
<path d="M-50 -52l10 8M-24 -48l10 8M4 -50l10 8M32 -48l10 8" stroke="#1A1D27" stroke-width="6" stroke-linecap="round"/>
<circle cx="0" cy="-82" r="17" fill="#F0EDE8"/><path d="M-7 -89L7 -75M7 -89L-7 -75" stroke="#1A1D27" stroke-width="5" stroke-linecap="round"/>
<path d="M-40 -172L-58 -212L-20 -186Z M40 -172L58 -212L20 -186Z" fill="#F0EDE8"/>
<path d="M-54 -150C-54 -196 54 -196 54 -150C54 -108 -54 -108 -54 -150Z" fill="${skin}"/>
<path d="M-54 -158C-50 -196 50 -196 54 -158C38 -178 24 -170 12 -178C0 -168 -14 -180 -26 -170C-36 -176 -46 -170 -54 -158Z" fill="#1A1D27"/>
<ellipse cx="-24" cy="-146" rx="10" ry="9" fill="#F0EDE8"/><ellipse cx="14" cy="-146" rx="10" ry="9" fill="#F0EDE8"/>
<circle cx="-28" cy="-145" r="4.500" fill="#1A1D27"/><circle cx="10" cy="-145" r="4.500" fill="#1A1D27"/>
<path d="M-40 -162L-14 -153M30 -162L4 -153" stroke="#1A1D27" stroke-width="6" stroke-linecap="round"/>
<path d="M-34 -128C-20 -134 12 -134 26 -128C18 -116 -26 -116 -34 -128Z" fill="#1A1D27"/>
<path d="M-28 -124L-23 -139L-17 -123Z M20 -124L15 -139L9 -123Z" fill="#F0EDE8"/>`;
const CLUB = `<path d="M-6 0H6L15 -84C15 -98 -15 -98 -15 -84Z" fill="#7A7F94"/><path d="M-6 0H6L7 -26H-7Z" fill="#FB923C"/>
<path d="M-13 -78h8M5 -78h8M-11 -60h7M4 -60h7M-9 -42h6M3 -42h6" stroke="#F0EDE8" stroke-width="5" stroke-linecap="round"/>`;

export const ninjaSprite = () => baked(NINJA, [-46, -92, 96, 92]);
export const oniSprites = () => ({
  moods: [C.blue, C.magenta, C.rose].map((skin) => baked(oni(skin), [-78, -216, 156, 218])),
  club: baked(CLUB, [-18, -98, 36, 100]),
});

export interface Pose { x: number; y: number; r: number; t: number; run: boolean; slash: number; up: boolean; down: boolean }
/** Le ninja debout en (x, −y) ; `slash` va de 0 à 1 pendant un coup de sabre, `down` le couche sur le dos. */
export function drawNinja(ctx: Ctx, body: Baked, p: Pose) {
  ctx.save(); ctx.translate(p.x, -p.y);
  if (p.down) { ctx.translate(0, -22 * clamp(-p.r)); ctx.rotate(p.r); ctx.translate(0, p.r < -1 ? 26 : 0); } else { ctx.translate(0, -42); ctx.rotate(p.r); ctx.translate(0, 42); }
  ctx.strokeStyle = C.violet; ctx.lineWidth = 9; ctx.lineCap = 'round';
  const swing = p.run ? Math.sin(p.t * 26) * 15 : 7;
  ctx.beginPath(); ctx.moveTo(-6, -16); ctx.lineTo(-6 - swing, -4); ctx.moveTo(6, -16); ctx.lineTo(6 + swing, -4); ctx.stroke();
  ctx.save(); ctx.translate(18, -34); ctx.rotate(p.slash ? -1.9 + p.slash * 2.7 : p.up ? -1.5 : -0.75);
  ctx.fillStyle = CREAM; ctx.beginPath(); ctx.moveTo(8, -4); ctx.lineTo(58, -3); ctx.lineTo(66, 4); ctx.lineTo(8, 4); ctx.fill();
  ctx.strokeStyle = alpha(INK, 0.45); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = C.orange; ctx.fillRect(4, -9, 5, 18); ctx.fillStyle = INK; ctx.fillRect(-10, -4, 14, 8); ctx.restore();
  if (p.run) ctx.rotate(0.12);
  body.draw(ctx);
  ctx.lineCap = 'butt';
  ctx.restore();
}
/** Traînée : `trail` garde les dernières positions, de la plus ancienne à la plus récente. */
export function drawTrail(ctx: Ctx, body: Baked, trail: { x: number; y: number }[]) {
  trail.forEach((p, i) => { ctx.save(); ctx.globalAlpha = 0.07 + i * 0.05; ctx.translate(p.x, -p.y); body.draw(ctx); ctx.restore(); });
}
/** Éclair du sabre, `u` de 0 à 1. */
export function drawFlash(ctx: Ctx, x: number, y: number, u: number) {
  if (u >= 1) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.4); ctx.fillStyle = alpha(CREAM, 1 - u);
  ctx.beginPath(); ctx.arc(0, 0, 74, -1.5, 1.2); ctx.arc(-22, 0, 74, 1, -1.3, true); ctx.fill(); ctx.restore();
}
// ── Blocs, bambous, parchemin ─────────────────────────────────────────────────

export const blockWidth = (text: string) => Math.max(B, text.length * 22 + 20);
export const blockColor = (text: string) => (/^\d+$/.test(text) ? C.blue : /^[a-z]$/.test(text) ? C.orange : /\d/.test(text) && /^\w+$/.test(text) ? C.violet : CREAM);

export function drawBlock(ctx: Ctx, x: number, text: string, tint: string, w = blockWidth(text)) {
  ctx.fillStyle = tint; ctx.beginPath(); ctx.roundRect(x, -B, w, B, 9); ctx.fill();
  ctx.fillStyle = alpha(INK, 0.18); ctx.beginPath(); ctx.roundRect(x, -13, w, 13, [0, 0, 9, 9]); ctx.fill();
  ctx.fillStyle = alpha(CREAM, 0.5); ctx.fillRect(x + 9, -B + 5, w - 18, 4);
  ctx.fillStyle = '#0F1117'; ctx.font = "500 36px 'DM Mono', monospace"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + w / 2, -B / 2 - 1);
}
/** Deux nombres collés à tort : le bloc gonfle avant d'exploser (`heat` de 0 à 1), centré en x. */
export function drawFused(ctx: Ctx, x: number, text: string, heat: number, t: number) {
  const w = blockWidth(text) + 40, big = 1 + heat * 0.18 + Math.sin(t * 40) * 0.04 * heat;
  ctx.save(); ctx.translate(x, -B / 2); ctx.scale(big, big); ctx.translate(0, B / 2); drawBlock(ctx, -w / 2, text, C.rose, w); ctx.restore();
}
export function drawPole(ctx: Ctx, from: number, to: number) {
  ctx.fillStyle = C.green; ctx.fillRect(-9, -to, 18, to - from);
  ctx.fillStyle = alpha(INK, 0.2); ctx.fillRect(2, -to, 7, to - from);
  ctx.fillStyle = C.mint; for (let y = Math.ceil(from / 34) * 34; y < to; y += 34) ctx.fillRect(-11, -y - 3, 22, 5);
}
export function drawSign(ctx: Ctx, marked: boolean, y = -126) {
  ctx.fillStyle = marked ? C.pink : CREAM; ctx.beginPath(); ctx.arc(0, y, 25, 0, 7); ctx.fill();
  ctx.strokeStyle = C.green; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = '#0F1117'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-9, y - 9); ctx.lineTo(9, y + 9); ctx.moveTo(9, y - 9); ctx.lineTo(-9, y + 9); ctx.stroke(); ctx.lineCap = 'butt';
}
export function drawScroll(ctx: Ctx, x: number, y: number, t: number) {
  ctx.save(); ctx.translate(x, y + Math.sin(t * 3) * 5); ctx.rotate(-0.25);
  ctx.fillStyle = alpha(C.orange, 0.22 + Math.sin(t * 5) * 0.08); ctx.beginPath(); ctx.arc(0, 0, 36, 0, 7); ctx.fill();
  ctx.fillStyle = CREAM; ctx.fillRect(-20, -11, 40, 22);
  ctx.fillStyle = C.rose; ctx.fillRect(-4, -11, 8, 22);
  ctx.fillStyle = C.orange; ctx.fillRect(-25, -14, 7, 28); ctx.fillRect(18, -14, 7, 28); ctx.restore();
}

// ── Décors ────────────────────────────────────────────────────────────────────

export type Place = 'village' | 'bambous' | 'neige' | 'chateau';
const PLACES: Record<Place, { night: string; day: string; grass: string; weather: string; fall: number; wind: number }> = {
  village: { night: C.violet, day: C.pink, grass: C.green, weather: C.pink, fall: 24, wind: 40 },
  bambous: { night: C.green, day: C.mint, grass: C.mint, weather: C.green, fall: 34, wind: 26 },
  neige: { night: C.blue, day: C.sky, grass: CREAM, weather: CREAM, fall: 52, wind: 16 },
  chateau: { night: C.rose, day: C.orange, grass: C.orange, weather: C.orange, fall: -44, wind: 18 },
};
const PAD = 90; // marge du plan rapproché, pour le décaler avec la caméra

function pagoda(ctx: Ctx, x: number, size: number, floors = 4) {
  for (let f = 0; f < floors; f++) {
    const w = (74 - f * 13) * size, y = -f * 46 * size;
    ctx.fillRect(x - w * 0.55, y - 46 * size, w * 1.1, 47 * size);
    ctx.beginPath(); ctx.moveTo(x - w * 1.15, y - 38 * size); ctx.quadraticCurveTo(x - w * 0.6, y - 44 * size, x - w * 0.4, y - 60 * size); ctx.lineTo(x + w * 0.4, y - 60 * size); ctx.quadraticCurveTo(x + w * 0.6, y - 44 * size, x + w * 1.15, y - 38 * size); ctx.fill();
  }
  ctx.fillRect(x - 2.5 * size, (-floors * 46 - 42) * size, 5 * size, 50 * size);
}
function peak(ctx: Ctx, x: number, h: number, tint: string, cap: string) {
  ctx.fillStyle = tint; ctx.beginPath(); ctx.moveTo(x - h * 1.05, 10); ctx.lineTo(x, -h); ctx.lineTo(x + h * 1.05, 10); ctx.fill();
  ctx.fillStyle = cap; ctx.beginPath(); ctx.moveTo(x, -h); ctx.lineTo(x + h * 0.32, -h * 0.69); ctx.lineTo(x + h * 0.13, -h * 0.75); ctx.lineTo(x, -h * 0.62); ctx.lineTo(x - h * 0.13, -h * 0.75); ctx.lineTo(x - h * 0.32, -h * 0.69); ctx.fill();
}

/** Peint un lieu et renvoie de quoi le recopier : ciel fixe, plan rapproché décalé, sol et météo. */
export function makeScenery(place: Place, view: View, dpr: number, lane: number, col: { bg: string; night: boolean }) {
  const p = PLACES[place], { night } = col, base = clamp(view.w / 1080, 0.6, 1.1), res = Math.min(dpr, 1.5);
  const plane = (pad: number) => {
    const canvas = document.createElement('canvas'), h = Math.min(view.h, lane + 12);
    canvas.width = Math.ceil((view.w + pad * 2) * res); canvas.height = Math.ceil(h * res);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(res, res);
    return { canvas, ctx, w: view.w + pad * 2, h };
  };
  const half = view.w / base / 2 + PAD / base + 10, dim = night ? NIGHT : alpha(C.violet, 0.55);

  const sky = plane(0);
  sky.ctx.fillStyle = col.bg; sky.ctx.fillRect(0, 0, sky.w, sky.h);
  sky.ctx.fillStyle = alpha(night ? p.night : p.day, night ? 0.15 : 0.18); sky.ctx.fillRect(0, 0, sky.w, sky.h);
  const s = sky.ctx;
  s.translate(view.w / 2, lane); s.scale(base, base);
  if (night) for (let i = 0; i < 70; i++) { s.fillStyle = alpha(CREAM, 0.2 + hash(i) * 0.5); s.fillRect((hash(i + 1) - 0.5) * half * 2, -90 - hash(i + 2) * 330, 2, 2); }
  s.globalAlpha = 0.9; s.fillStyle = place === 'chateau' ? C.orange : night ? CREAM : C.rose;
  s.beginPath(); s.arc(half * (place === 'chateau' ? 0.05 : 0.38), -205, place === 'chateau' ? 64 : 50, 0, 7); s.fill(); s.globalAlpha = 1;

  const near = plane(PAD), n = near.ctx;
  n.translate(near.w / 2, lane); n.scale(base, base);
  if (place !== 'neige') {
    n.fillStyle = alpha(place === 'bambous' ? C.green : place === 'chateau' ? C.rose : C.violet, night ? 0.26 : 0.24); n.beginPath(); n.moveTo(-half, 60);
    for (let x = -half; x <= half + 24; x += 24) n.lineTo(x, -76 - Math.sin(x / 150) * 38 - Math.sin(x / 61) * 12);
    n.lineTo(half + 24, 60); n.fill();
  }
  if (place === 'village') { n.fillStyle = dim; for (const [x, size] of [[-0.62, 0.95], [0.2, 0.68], [0.72, 1.05]] as const) pagoda(n, half * x, size); }
  if (place === 'bambous') for (let i = 0; i < 26; i++) {
    const x = (i / 25 - 0.5) * half * 2 + hash(i) * 40, w = 8 + hash(i + 5) * 13, lean = (hash(i + 9) - 0.5) * 26;
    n.fillStyle = night ? alpha(i % 3 ? NIGHT : C.green, i % 3 ? 1 : 0.3) : alpha(C.green, i % 3 ? 0.3 : 0.5);
    n.beginPath(); n.moveTo(x, 10); n.lineTo(x + lean, -520); n.lineTo(x + lean + w, -520); n.lineTo(x + w, 10); n.fill();
    for (let y = 70 + hash(i) * 50; y < 480; y += 92) {
      const k = x + (lean * y) / 520;
      n.fillRect(k - 3, -y, w + 6, 4);
      const side = hash(i * 7 + y) > 0.5 ? 1 : -1;
      n.beginPath(); n.ellipse(k + w / 2 + side * 26, -y - 12, 22, 5, side * -0.45, 0, 7); n.fill();
    }
  }
  if (place === 'neige') {
    const cap = alpha(CREAM, night ? 0.75 : 0.95);
    for (const [x, h] of [[-0.8, 210], [-0.3, 262], [0.35, 190], [0.8, 250]] as const) peak(n, half * x, h, alpha(C.blue, night ? 0.3 : 0.4), cap);
    for (let i = 0; i < 16; i++) {
      const x = (i / 15 - 0.5) * half * 2 + hash(i) * 46, h = 60 + hash(i + 4) * 66;
      for (let f = 0; f < 3; f++) { n.fillStyle = night ? NIGHT : alpha(C.violet, 0.6); const y = -h * f * 0.27, w = h * (0.34 - f * 0.08); n.beginPath(); n.moveTo(x - w, y); n.lineTo(x, y - h * 0.46); n.lineTo(x + w, y); n.fill(); }
      n.fillStyle = cap; n.beginPath(); n.moveTo(x - h * 0.08, -h * 0.82); n.lineTo(x, -h); n.lineTo(x + h * 0.08, -h * 0.82); n.fill();
    }
  }
  if (place === 'chateau') {
    n.fillStyle = dim;
    n.beginPath(); n.moveTo(-half * 0.5, 10); n.lineTo(-half * 0.38, -70); n.lineTo(half * 0.38, -70); n.lineTo(half * 0.5, 10); n.fill();
    n.save(); n.translate(0, -66); pagoda(n, 0, 1.25, 3); pagoda(n, -150, 0.7, 2); pagoda(n, 150, 0.7, 2); n.restore();
    n.fillStyle = alpha(C.orange, 0.85);
    for (const [x, y] of [[-14, -96], [8, -96], [-14, -152], [8, -152], [-154, -88], [146, -88]] as const) n.fillRect(x, y, 7, 13);
    for (let i = 0; i < 8; i++) { // lanternes
      const x = (i / 7 - 0.5) * half * 1.9;
      n.fillStyle = dim; n.fillRect(x - 2, -92, 4, 100);
      n.fillStyle = alpha(C.rose, 0.8); n.beginPath(); n.ellipse(x, -96, 12, 15, 0, 0, 7); n.fill();
      n.fillStyle = alpha(CREAM, 0.7); n.fillRect(x - 3, -101, 6, 10);
    }
  }

  return {
    place,
    /** En pixels d'écran ; `shift` décale le plan rapproché. */
    back(ctx: Ctx, shift: number) {
      ctx.fillStyle = col.bg; ctx.fillRect(0, 0, view.w, view.h);
      ctx.drawImage(sky.canvas, 0, 0, sky.w, sky.h);
      ctx.drawImage(near.canvas, clamp(shift, -PAD, PAD) - PAD, 0, near.w, near.h);
    },
    /** Dans le repère du monde, de x0 à x1. */
    ground(ctx: Ctx, x0: number, x1: number) {
      ctx.fillStyle = night ? NIGHT : '#7A7F94'; ctx.fillRect(x0, 0, x1 - x0, view.h * 3);
      ctx.fillStyle = p.grass; ctx.fillRect(x0, 0, x1 - x0, 7);
    },
    weather(ctx: Ctx, x0: number, x1: number, high: number, t: number) {
      const w = x1 - x0, count = view.w < 720 ? 12 : 20, flat = place === 'neige' || place === 'chateau';
      ctx.fillStyle = alpha(p.weather, 0.75);
      for (let i = 0; i < count; i++) {
        const x = x0 + ((hash(i) * w + t * p.wind * (0.6 + hash(i + 3) * 0.8)) % w), d = (hash(i + 1) * high + t * Math.abs(p.fall) * (0.7 + hash(i + 2) * 0.7)) % high;
        const y = p.fall > 0 ? d - high : -d;
        ctx.beginPath();
        if (flat) ctx.arc(x + Math.sin(t * 2 + i) * 8, y, 2 + hash(i + 6) * 2, 0, 7); else ctx.ellipse(x, y, 6, 3.5, t * 1.5 + i, 0, 7);
        ctx.fill();
      }
    },
  };
}
export type Scenery = ReturnType<typeof makeScenery>;
