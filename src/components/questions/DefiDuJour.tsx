import { useEffect, useRef, useState } from 'react';
import { dirPt } from './anglesData';
import { Hat } from './AnglesFigures';
import { DefiFigure } from './DefiFigure';
import { drawDefi, THEMES, type DefiLevel, type DefiQuestion } from './defiData';
import { reducedMotion } from './MiniGameKit';
import { lastDay, missedNotions, recordDay, recordNotion, streakOf, today, type DayRecord } from './progression';

const COUNT = 5;
const SECONDS = 60;
const TILE_COLORS = ['#60A5FA', '#FB923C', '#F472B6', '#6EE7C0'];
const LETTERS = ['A', 'B', 'C', 'D'];

/** « Tirage » : la roue tourne et distribue les thèmes. « Réponse » : le chronomètre s'arrête le temps de voir la correction. */
type Phase = 'accueil' | 'tirage' | 'question' | 'reponse' | 'bilan';

const css = (vars: Record<string, string>) => vars as React.CSSProperties;

/** Affiche {3/4} en fraction et ^ABC^ avec son chapeau. */
function Rich({ text }: { text: string }) {
  return <>{text.split(/(\{[^{}]+\/[^{}]+\}|\^[A-Z]+\^)/).map((part, i) => {
    const frac = part.match(/^\{(.+)\/(.+)\}$/);
    if (frac) return <span key={i} className="dj-frac"><span>{frac[1]}</span><span>{frac[2]}</span></span>;
    return part.startsWith('^') ? <Hat key={i}>{part.slice(1, -1)}</Hat> : part;
  })}</>;
}

/** Roue des thèmes du niveau. */
function Wheel({ level, spin }: { level: DefiLevel; spin: boolean }) {
  const themes = THEMES[level], step = 360 / themes.length, o = { x: 200, y: 200 };
  return (
    <div className="dj-wheel" data-spin={spin}>
      <svg viewBox="0 0 400 400" aria-hidden="true">
        <g className="dj-wheel-spin">
          {themes.map((t, i) => {
            const a = dirPt(o, i * step, 194), b = dirPt(o, (i + 1) * step, 194), mid = (i + 0.5) * step, p = dirPt(o, mid, 138);
            return (
              <g key={t.id}>
                <path d={`M 200 200 L ${a.x.toFixed(1)} ${a.y.toFixed(1)} A 194 194 0 0 0 ${b.x.toFixed(1)} ${b.y.toFixed(1)} Z`} fill={t.color} stroke="var(--surface)" strokeWidth={5} />
                <text x={p.x.toFixed(1)} y={p.y.toFixed(1)} dy="0.35em" textAnchor="middle" fontSize={t.icon.length > 1 ? 32 : 46} fontFamily="'DM Serif Display', serif" fill="#0F1117" transform={`rotate(${(90 - mid).toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>{t.icon}</text>
              </g>
            );
          })}
        </g>
      </svg>
      <div className="dj-wheel-hub"><span><strong>{SECONDS}</strong>secondes</span></div>
    </div>
  );
}

function Week({ record }: { record: DayRecord | null }) {
  const { streak, week } = streakOf(record);
  return (
    <div className="dj-week">
      <span className="dj-days" aria-hidden="true">{week.map((d, i) => <span key={i} className="dj-day" data-lit={d.lit} data-today={d.today}>{d.label}</span>)}</span>
      <span>{streak > 0 ? `🔥 ${streak} jour${streak > 1 ? 's' : ''} de suite` : 'Joue aujourd’hui pour lancer ta série'}</span>
    </div>
  );
}

const CONFETTI = Array.from({ length: 46 }, (_, i) => css({
  left: `${(i * 37) % 100}%`, background: TILE_COLORS[i % 4]!, animationDuration: `${1.8 + ((i * 13) % 17) / 10}s`, animationDelay: `${((i * 7) % 12) / 10}s`,
  '--dx': `${((i * 29) % 120) - 60}px`, '--r': `${((i * 53) % 900) - 450}deg`,
}));

const VERDICTS = ['Ça va venir !', 'C’est un début !', 'Tu progresses !', 'Bien joué !', 'Très fort !', 'Sans faute !'];

export function DefiDuJour({ level, accent }: { level: DefiLevel; accent: string }) {
  const [phase, setPhase] = useState<Phase>('accueil');
  const [questions, setQuestions] = useState<DefiQuestion[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [left, setLeft] = useState(SECONDS);
  const [record, setRecord] = useState<DayRecord | null>(null);
  const rootRef = useRef<HTMLElement>(null);
  /** Temps restant exact, en millisecondes. */
  const clock = useRef(SECONDS * 1000);

  useEffect(() => setRecord(lastDay(level)), [level]);

  const current = phase === 'reponse' ? answers.length - 1 : answers.length;
  const q = questions[current];
  const oks = questions.map((x, i) => answers[i] === x.answer);
  const score = oks.filter(Boolean).length;

  const start = () => {
    setQuestions(drawDefi(level, COUNT, missedNotions()));
    setAnswers([]);
    clock.current = SECONDS * 1000;
    setLeft(SECONDS);
    setPhase('tirage');
    rootRef.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
  };

  const finish = () => {
    // une question jamais affichée (temps écoulé avant) ne compte pas comme une notion ratée
    questions.slice(0, answers.length + (answers.length < COUNT ? 1 : 0)).forEach((x, i) => recordNotion(x.notion, oks[i]!));
    setRecord(recordDay(level, score));
    setPhase('bilan');
    rootRef.current?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  };

  const answer = (value: string) => {
    if (phase !== 'question') return;
    setAnswers([...answers, value]);
    setPhase('reponse');
  };

  useEffect(() => {
    if (phase === 'tirage') {
      const id = setTimeout(() => setPhase('question'), 3600);
      return () => clearTimeout(id);
    }
    if (phase === 'reponse') {
      const id = setTimeout(() => (answers.length === COUNT ? finish() : setPhase('question')), oks[current] ? 900 : 2000);
      return () => clearTimeout(id);
    }
    if (phase === 'question') {
      const end = performance.now() + clock.current;
      const id = setInterval(() => setLeft(Math.max(0, (end - performance.now()) / 1000)), 100);
      return () => { clearInterval(id); clock.current = Math.max(0, end - performance.now()); };
    }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (phase === 'question' && left === 0) finish(); }, [left, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (phase !== 'question' || !q) return;
    const onKey = (e: KeyboardEvent) => {
      const i = /^[1-4]$/.test(e.key) ? Number(e.key) - 1 : LETTERS.indexOf(e.key.toUpperCase());
      if (!e.ctrlKey && !e.metaKey && !e.altKey && q.options[i] !== undefined) answer(q.options[i]!);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, q]); // eslint-disable-line react-hooks/exhaustive-deps

  const shell = (color: string, children: React.ReactNode) => <section ref={rootRef} className="dj" data-phase={phase} style={css({ '--q': color })}>{children}</section>;

  if (phase === 'accueil' || phase === 'tirage') {
    const played = record?.date === today();
    return shell(accent, (
      <div className="dj-home">
        <Wheel level={level} spin={phase === 'tirage'} />
        <div className="dj-side">
          {phase === 'accueil' ? <>
            <h2>{played ? `Défi du jour : ${record.score}/${COUNT}` : 'Une minute pour cinq questions'}</h2>
            <p>{played ? 'Tu peux rejouer pour t’entraîner : la roue choisira d’autres questions.' : 'La roue choisit cinq thèmes de l’année. Ceux que tu rates reviennent plus souvent.'}</p>
            <button type="button" className="dj-go" onClick={start}>{played ? 'Relancer la roue' : 'Lancer la roue'}</button>
            <Week record={record} />
          </> : <>
            <h2>Tes cinq thèmes</h2>
            <ol className="dj-tickets">
              {questions.map((x, i) => <li key={x.notion} className="dj-ticket" style={css({ '--t': x.theme.color, animationDelay: `${0.5 + i * 0.42}s` })}><span aria-hidden="true">{x.theme.icon}</span>{x.theme.label}</li>)}
            </ol>
          </>}
        </div>
      </div>
    ));
  }

  if (phase === 'bilan') {
    const used = Math.round(SECONDS - clock.current / 1000);
    return shell(accent, <>
      {score >= 3 && <div className="dj-confetti" aria-hidden="true">{CONFETTI.map((s, i) => <i key={i} style={s} />)}</div>}
      <div className="dj-end">
        <div className="dj-stars" role="img" aria-label={`${score} étoiles sur ${COUNT}`}>
          {Array.from({ length: COUNT }, (_, i) => <span key={i} data-on={i < score} style={{ animationDelay: `${0.2 + i * 0.18}s` }}>★</span>)}
        </div>
        <h2>{VERDICTS[score]}</h2>
        <p>{answers.length < COUNT ? `Temps écoulé : ${score} bonne${score > 1 ? 's' : ''} réponse${score > 1 ? 's' : ''} sur ${COUNT}.` : `${score} bonne${score > 1 ? 's' : ''} réponse${score > 1 ? 's' : ''} sur ${COUNT} en ${used} secondes.`}</p>
        <Week record={record} />
        <button type="button" className="dj-go" onClick={start}>Relancer la roue</button>
        <ol className="dj-review">
          {questions.map((x, i) => (
            <li key={x.notion} className="dj-line" style={css({ '--t': x.theme.color, '--q': x.theme.color })}>
              <span className="dj-line-icon" aria-hidden="true">{x.theme.icon}</span>
              <div className="dj-line-body">
                <span><Rich text={x.ask} />{x.big && <> <b><Rich text={x.big} /></b></>}</span>
                {x.figure && <DefiFigure figure={x.figure} />}
                <span>Bonne réponse : <b><Rich text={x.answer} /></b>{!oks[i] && answers[i] !== undefined && <> (tu as répondu <Rich text={answers[i]!} />)</>}</span>
                {!oks[i] && <>
                  <span><Rich text={x.explain} /></span>
                  <span><a href={`/${level}/${x.theme.href}`}>Réviser : {x.theme.label}</a></span>
                </>}
              </div>
              <span className="dj-line-mark" data-ok={oks[i]}>{oks[i] ? '✓ Juste' : answers[i] === undefined ? 'Sans réponse' : '✗ À revoir'}</span>
            </li>
          ))}
        </ol>
      </div>
    </>);
  }

  if (!q) return null;
  const shown = phase === 'reponse', low = left <= 10;
  const long = q.options.some((o) => !o.includes('{') && o.length > 11);
  return shell(q.theme.color, <>
    <div className="dj-top">
      <ol className="dj-steps" aria-label={`Question ${current + 1} sur ${COUNT}`}>
        {questions.map((x, i) => (
          <li key={x.notion} className="dj-step" style={css({ '--t': x.theme.color })} data-state={i < answers.length ? (oks[i] ? 'ok' : 'ko') : i === current ? 'now' : undefined}>
            {i < answers.length ? (oks[i] ? '✓' : '✗') : x.theme.icon}
          </li>
        ))}
      </ol>
      <div className="dj-clock" data-low={low && !shown} role="timer" aria-label={`${Math.ceil(left)} secondes restantes`}>
        <svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35" /><circle cx="40" cy="40" r="35" pathLength={100} strokeDasharray={`${(left / SECONDS) * 100} 200`} /></svg>
        <strong>{Math.ceil(left)}</strong>
      </div>
    </div>
    <div key={current} className="dj-q">
      <span className="dj-theme">{q.theme.label}</span>
      <p className="dj-ask"><Rich text={q.ask} /></p>
      {q.big && <p className="dj-big"><Rich text={q.big} /></p>}
      {q.figure && <DefiFigure figure={q.figure} />}
    </div>
    <div key={`t${current}`} className="dj-tiles" data-n={q.options.length}>
      {q.options.map((o, i) => (
        <button
          key={o} type="button" className={`dj-tile${long ? ' dj-long' : ''}`} disabled={shown} onClick={() => answer(o)}
          style={css({ ...(shown && (o === q.answer || o === answers[current]) ? {} : { '--t': TILE_COLORS[i]! }), animationDelay: shown ? '0s' : `${0.05 + i * 0.05}s` })}
          data-state={!shown ? undefined : o === q.answer ? 'ok' : o === answers[current] ? 'ko' : 'off'}
        >
          <span aria-hidden="true">{!shown ? LETTERS[i] : o === q.answer ? '✓' : o === answers[current] ? '✗' : LETTERS[i]}</span>
          <span><Rich text={o} /></span>
        </button>
      ))}
    </div>
    <p className="dj-say" role="status">{shown && (oks[current] ? 'Bravo !' : <>La bonne réponse : <Rich text={q.answer} /></>)}</p>
  </>);
}
