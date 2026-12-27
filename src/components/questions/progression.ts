/**
 * Progression gardée dans le navigateur de l'élève (ni compte ni serveur) : les notions ratées, que le défi du jour
 * ressort en priorité, et la série de jours joués.
 */

const MISSES = 'sitemath-notions';
const DAY = 'sitemath-defi-';

/** Le stockage peut être absent (navigation privée) : on joue alors sans mémoire. */
function read<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback; } catch { return fallback; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sans mémoire */ }
}

export const missedNotions = () => read<Record<string, number>>(MISSES, {});

/** Une notion ratée du premier coup monte (5 au plus), une notion réussie du premier coup redescend. */
export function recordNotion(notion: string, firstTry: boolean) {
  const all = missedNotions();
  all[notion] = Math.max(0, Math.min(5, (all[notion] ?? 0) + (firstTry ? -1 : 1)));
  write(MISSES, all);
}

export interface DayRecord { date: string; score: number; streak: number }

const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };

/** Série encore en cours (défi fait aujourd'hui ou hier) et semaine du lundi au dimanche, jours joués allumés. */
export function streakOf(record: DayRecord | null) {
  const first = record?.date === today() ? 0 : record?.date === dayKey(daysAgo(1)) ? 1 : -1;
  const streak = record && first >= 0 ? record.streak : 0;
  const weekday = (new Date().getDay() + 6) % 7;
  const week = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((label, i) => {
    const ago = weekday - i;
    return { label, today: ago === 0, lit: streak > 0 && ago >= first && ago < first + streak };
  });
  return { streak, week };
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export const today = () => dayKey(new Date());

export const lastDay = (level: string) => read<DayRecord | null>(DAY + level, null);

/** Seul le premier défi de la journée compte pour le score du jour et la série. */
export function recordDay(level: string, score: number): DayRecord {
  const last = lastDay(level);
  if (last?.date === today()) return last;
  const record = { date: today(), score, streak: last?.date === dayKey(daysAgo(1)) ? last.streak + 1 : 1 };
  write(DAY + level, record);
  return record;
}

/** Plus haut rang gagné à un mini-jeu à final, de 1 à 6 (0 : aucun). */
export const gameRank = (game: string) => read<number>(`sitemath-${game}`, 0);
/** Garde le rang s'il est plus haut, et renvoie le meilleur. */
export function recordRank(game: string, rank: number) {
  const best = Math.max(rank, gameRank(game));
  write(`sitemath-${game}`, best);
  return best;
}
