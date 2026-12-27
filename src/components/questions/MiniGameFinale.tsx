import { useEffect, useRef, useState } from 'react';
import { C } from './ProportionnaliteVividKit';
import { GameResult, reducedMotion, stepParticles, type Particle, type Stage } from './MiniGameKit';
import { gameRank, recordRank } from './progression';

/**
 * Règles communes aux mini-jeux en deux temps (calcul littéral 5ᵉ, calculs 6ᵉ) : trois épreuves, puis un final.
 * Une épreuve réussie du premier coup donne un bonus. Le final enchaîne des questions en temps limité : une bonne réponse
 * rapproche du but, une erreur coûte une vie et met le jeu en pause avec la correction. Les bonus et les vies gardées
 * décident du rang, conservé dans le navigateur.
 *
 * Styles : préfixe `gf-` dans global.css.
 */

/** Dans l'ordre des épreuves : une vie de plus, plus de temps, un coup double plus fréquent. */
export interface Bonus { icon: string; name: string; power: string }
export interface GameProps { onBack: () => void; onStart: () => void }
export interface OpeningProps extends GameProps { best: number; onFinale: (bonuses: boolean[]) => void }
export interface FinaleProps extends GameProps { bonuses: boolean[]; onWin: (mistakes: number) => number; onReplay: () => void }

const TOP_RANK = 6;

export function Adventure({ game, Opening, Finale, ...props }: GameProps & { game: string; Opening: React.ComponentType<OpeningProps>; Finale: React.ComponentType<FinaleProps> }) {
  const [bonuses, setBonuses] = useState<boolean[] | null>(null);
  const [best, setBest] = useState(0);
  useEffect(() => setBest(gameRank(game)), [game]);
  if (!bonuses) return <Opening best={best} onFinale={setBonuses} {...props} />;
  const win = (mistakes: number) => {
    const rank = TOP_RANK - bonuses.filter((got) => !got).length - mistakes;
    setBest(recordRank(game, rank));
    return rank;
  };
  return <Finale bonuses={bonuses} onWin={win} onReplay={() => setBonuses(null)} {...props} />;
}

// ── Pendant les épreuves ──────────────────────────────────────────────────────

/** Meilleur rang et bonus déjà gagnés ; `fallen` : épreuves ratées au moins une fois. */
export function Loot({ bonuses, fallen, done, ranks, best }: { bonuses: readonly Bonus[]; fallen: boolean[]; done: number; ranks: readonly string[]; best: number }) {
  return (
    <div className="gf-loot">
      {best > 0 && <span className="gf-rank" data-rank={best}><i aria-hidden="true" /><span>{ranks[best]}</span></span>}
      <span className="gf-bonuses" role="group" aria-label="Bonus">{bonuses.map((it, i) => {
        const got = i < done && !fallen[i], text = `${it.name} : ${it.power}`;
        return <span key={it.name} role="img" data-on={got} title={text} aria-label={`${text}${got ? ' (gagné)' : ''}`}>{it.icon}</span>;
      })}</span>
    </div>
  );
}
/** Bandeau sous la consigne : avancée (si `step` est donné), rang, bonus et raccourci vers le final. */
export function OpeningBar({ step, total, skip, ...loot }: React.ComponentProps<typeof Loot> & { step?: string; total: number; skip: (() => void) | null }) {
  return (
    <div className="gf-bar">
      {step && <span className="mn-count">{step}<span aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} data-on={i < loot.done} />)}</span></span>}
      <Loot {...loot} />
      {loot.best > 0 && skip && <button type="button" className="btn-secondary" onClick={skip}>Aller droit au final</button>}
    </div>
  );
}
export const BonusWon = ({ bonus }: { bonus: Bonus }) => <> Bonus gagné : {bonus.icon} <strong>{bonus.name}</strong>, {bonus.power}.</>;

// ── Déroulement du final ──────────────────────────────────────────────────────

type Phase = 'intro' | 'play' | 'slip' | 'ko' | 'won';
interface Rules<Q> {
  /** Nombre de réussites pour gagner. */
  goal: number;
  bonuses: boolean[];
  /** Nouvelle question, d'un niveau de 0 à 2. */
  make: (level: number) => Q;
  id: (q: Q) => string;
  /** Une phrase qui donne la bonne réponse. */
  lesson: (q: Q) => string;
  right: (q: Q, move: string) => boolean;
  /** Touche du clavier → réponse. */
  keys: Record<string, (q: Q) => string>;
  /** Texte affiché quand un coup compte double. */
  double: string;
  onWin: (mistakes: number) => number;
  /** Remet la scène en place au début du final et après une erreur ; `reset` : tout recommence. */
  onPlay: (reset: boolean) => void;
}

export function useFinale<Q>(stage: Stage, { goal, bonuses, make, id, lesson, right, keys, double, onWin, onPlay }: Rules<Q>) {
  const maxLives = bonuses[0] ? 4 : 3, every = bonuses[2] ? 3 : 5, still = reducedMotion();
  const [phase, setPhase] = useState<Phase>('intro');
  const [left, setLeft] = useState(goal);
  const [lives, setLives] = useState(maxLives);
  const [streak, setStreak] = useState(0);
  const [shown, setShown] = useState<Q | null>(null);
  const [moved, setMoved] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [rank, setRank] = useState(0);
  /** Question et réponse en cours, lues par la scène sans attendre React. */
  const q = useRef<Q | null>(null), move = useRef<string | null>(null);
  const redo = useRef<{ q: Q; wait: number } | null>(null);
  const levelOf = (n: number) => (n > (goal * 2) / 3 ? 0 : n > goal / 3 ? 1 : 2);

  const next = (n = left) => {
    let fresh: Q;
    if (redo.current && --redo.current.wait <= 0) { fresh = redo.current.q; redo.current = null; } // une question ratée revient deux tours plus tard
    else do fresh = make(levelOf(n)); while (q.current && id(fresh) === id(q.current));
    q.current = fresh; move.current = null;
    setShown(fresh); setMoved(null);
  };
  /** Bonne réponse, au moment où elle fait effet dans la scène. */
  const hit = () => {
    const twin = (streak + 1) % every === 0, n = Math.max(0, left - (twin ? 2 : 1));
    setLeft(n); setStreak(streak + 1); setNote(`${lesson(q.current!)}.${twin ? ` ${double}` : ''}`);
    if (n === 0) { setRank(onWin(maxLives - lives)); setShown(null); }
    return { left: n, twin };
  };
  const slip = () => {
    setLives(lives - 1); setStreak(0);
    redo.current = { q: q.current!, wait: 3 };
    setPhase(lives === 1 ? 'ko' : 'slip');
  };
  const finish = () => setPhase('won');
  const act = (m: string) => {
    if (!m || phase !== 'play' || !shown || moved) return;
    setMoved(m); move.current = m;
    if (!still) return; // sinon, la scène joue le coup puis appelle hit ou slip
    if (!right(shown, m)) { slip(); return; }
    const { left: n } = hit();
    if (n) next(n); else finish();
  };
  const play = (reset = false) => {
    setPhase('play'); setNote('');
    if (reset) { redo.current = null; setLeft(goal); setLives(maxLives); setStreak(0); }
    setShown(null);
    onPlay(reset);
    if (still) next(reset ? goal : left);
    if (stage.view.w < 720) stage.fieldRef.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
  };

  const state = {
    goal, phase, left, lives, maxLives, streak, shown, moved, note, rank, level: levelOf(left), q, move, next, hit, slip, finish, act, play,
    /** Les réponses sont ouvertes. */
    ready: phase === 'play' && !!shown && !moved,
    /** Multiplie le temps de réponse : bonus, et un peu plus de temps après chaque erreur. */
    ease: (bonuses[1] ? 1.35 : 1) * (1 + (maxLives - lives) * 0.15),
  };
  const live = useRef(state);
  live.current = state;
  const keysRef = useRef(keys);
  keysRef.current = keys;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const answer = keysRef.current[e.key], now = live.current;
      // l'onglet « Jouer » reste monté quand on ouvre les autres : les flèches n'agissent que si la scène est affichée
      if (!answer || now.phase !== 'play' || !stage.stageRef.current?.offsetParent) return;
      e.preventDefault();
      if (!e.repeat && now.shown) now.act(answer(now.shown));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage.stageRef]);
  return { ...state, live };
}
export type Finale<Q> = ReturnType<typeof useFinale<Q>>;

// ── Horloge d'une scène de final ──────────────────────────────────────────────

export interface Beat { t: number; m: number; parts: Particle[]; shake: number; slow: number; wait: number }
/** t : temps total ; m : temps passé dans l'étape en cours. */
export const newBeat = (): Beat => ({ t: 0, m: 0, parts: [], shake: 0, slow: 0, wait: 0 });
/** Fait avancer l'horloge et renvoie la durée de l'image, réduite pendant un ralenti. */
export function tick(s: Beat, raw: number) {
  s.slow = Math.max(0, s.slow - raw);
  const dt = s.slow > 0 ? raw * 0.3 : raw;
  s.t += dt; s.m += dt;
  s.shake = Math.max(0, s.shake - raw * 22);
  s.parts = stepParticles(s.parts, dt);
  return dt;
}
/** Rapproche `from` de `to` ; immédiat au premier appel et sans animation. */
export const glide = (from: number, to: number, speed: number, raw: number) => (Number.isNaN(from) || !raw ? to : from + (to - from) * Math.min(1, raw * speed));

// ── Habillage du final ────────────────────────────────────────────────────────

export function FinaleHud<Q>({ run, label, value, max }: { run: Finale<Q>; label: string; value: number; max: number }) {
  return (
    <>
      <div className="mn-count nj-count gf-lives">
        <span role="img" aria-label={`${run.lives} vies sur ${run.maxLives}`}>{Array.from({ length: run.maxLives }, (_, i) => <b key={i} data-on={i < run.lives}>♥</b>)}</span>
        {run.streak > 1 && <em key={run.streak}>Série {run.streak}</em>}
      </div>
      <div className="gf-gauge" data-level={run.level}>
        <span>{label}</span>
        <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}><i style={{ transform: `scaleX(${value / max})` }} /></div>
      </div>
    </>
  );
}

export interface Move { id: string; label: string; key: string; color: string }
/** `prose` : la question est une phrase, pas un calcul. */
export function FinaleDesk<Q>({ run, start, ask, group, moves, prose = false }: { run: Finale<Q>; start: string; ask: string; prose?: boolean; group: string; moves: Move[] }) {
  return (
    <>
      <div className="px-dial gf-note" style={{ '--pc': C.sky } as React.CSSProperties}>
        <span className="px-dial-label">Dernier coup</span>
        <span aria-live="polite">{run.note || 'À toi de jouer'}</span>
      </div>
      {run.phase === 'intro'
        ? <button type="button" className="px-launch gf-acts" onClick={() => run.play()}>{start}</button>
        : (
          <div className="gf-acts" role="group" aria-label={group} style={{ '--n': moves.length } as React.CSSProperties}>
            <span className="gf-ask" data-prose={prose} aria-live="polite">{ask}</span>
            {moves.map((m, i) => (
              <button key={i} type="button" className="px-launch" data-move={m.id} style={{ '--go': m.color } as React.CSSProperties} disabled={!run.ready} onClick={() => run.act(m.id)}>
                {m.label} <kbd aria-hidden="true">{m.key}</kbd>
              </button>
            ))}
          </div>
        )}
    </>
  );
}

/** Message après une erreur (`title`, `text`), au K.-O. et à la victoire. */
export function FinaleResult<Q>({ run, title, text, ranks, onStart, onReplay, final = 'le final', bonus = 'les trois bonus' }: { final?: string; bonus?: string; run: Finale<Q>; title: string; text: React.ReactNode; ranks: readonly string[]; onStart: () => void; onReplay: () => void }) {
  const { phase, rank } = run;
  return (
    <div aria-live="polite">
      {(phase === 'slip' || phase === 'ko') && (
        <GameResult ok={false} title={phase === 'ko' ? 'K.O.' : title} text={text}>
          {phase === 'ko'
            ? <><button type="button" className="px-go" onClick={() => run.play(true)}>Recommencer {final}</button><button type="button" className="btn-secondary" onClick={onStart}>Aller aux exercices ↓</button></>
            : <button type="button" className="px-go" ref={(el) => el?.focus({ preventScroll: true })} onClick={() => run.play()}>Reprendre</button>}
        </GameResult>
      )}
      {phase === 'won' && (
        <GameResult
          ok title="VICTOIRE"
          text={<>Ton rang : <strong>{ranks[rank]}</strong>{run.lives === run.maxLives ? ', sans perdre une seule vie' : ''}. {rank === TOP_RANK
            ? <>C'est le plus haut, bravo !</>
            : <>Pour monter plus haut, gagne {bonus} des épreuves et garde toutes tes vies.</>}</>}
        >
          <button type="button" className="px-go" onClick={onStart}>Passer aux exercices ↓</button>
          <button type="button" className="btn-secondary" onClick={onReplay}>Rejouer</button>
        </GameResult>
      )}
    </div>
  );
}
