import { useEffect, useState } from 'react';
import { RotateCcw, Undo2, SkipForward, Timer, ArrowLeft } from 'lucide-react';
import { PuzzleBoard } from './Board';
import { boards } from './boards';
import { pickBoard, position, shift, type Board } from './puzzle';
import './motion.css';

const duration = 540;
const clock = (t: number) =>
  String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
function round(seed: string, level = 1, variant = 0) {
  const { board, solution } = pickBoard(level, variant, seed, boards);
  return { seed, level, variant, board, solution, history: [] as Board[], moves: 0 };
}
type Round = ReturnType<typeof round>;
function Review({ results }: { results: Round[] }) {
  const [index, setIndex] = useState(results.length - 1);
  const [step, setStep] = useState(0);
  const { board, solution, moves } = results[index];
  const shown = solution.slice(0, step).reduce(shift, board);
  return (
    <>
      <div className="mp-tools">
        <select
          aria-label="Review level"
          value={index}
          onChange={(e) => {
            setIndex(Number(e.target.value));
            setStep(0);
          }}
        >
          {results.map((r, i) => (
            <option value={i} key={i}>
              Level {r.level}
            </option>
          ))}
        </select>
        <span>
          {moves} moves · Minimum {solution.length}
        </span>
      </div>
      <div className="mp-stage">
        <PuzzleBoard board={shown} />
      </div>
      <div className="mp-tools">
        <button disabled={!step} onClick={() => setStep(step - 1)}>
          ← Back
        </button>
        <span>
          Step {step} / {solution.length}
        </span>
        <button disabled={step === solution.length} onClick={() => setStep(step + 1)}>
          Next →
        </button>
      </div>
    </>
  );
}
export default function MotionPlanning({ uid }: { uid: string }) {
  const key = 'motion-best:' + uid;
  const [best, setBest] = useState(() => Number(localStorage.getItem(key) || 0));
  const [puzzle, setPuzzle] = useState(() => round(crypto.randomUUID()));
  const [deadline, setDeadline] = useState(0);
  const [remaining, setRemaining] = useState(duration);
  const [done, setDone] = useState(false);
  const [results, setResults] = useState<Round[]>([]);
  const [unlocked, setUnlocked] = useState(false);
  const [skips, setSkips] = useState(0);
  const { board, history, moves, level, seed, variant } = puzzle;
  useEffect(() => {
    if (!deadline || done) return;
    function tick() {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (!left) setDone(true);
    }
    const timer = setInterval(tick, 150);
    return () => clearInterval(timer);
  }, [deadline, done]);
  useEffect(() => {
    if (!unlocked || done) return;
    const timer = setTimeout(() => {
      setPuzzle(round(seed, level + 1));
      setUnlocked(false);
    }, 950);
    return () => clearTimeout(timer);
  }, [unlocked, done, seed, level]);
  function start() {
    setResults([]);
    setSkips(0);
    setDone(false);
    setUnlocked(false);
    if (deadline) setPuzzle(round(crypto.randomUUID()));
    setRemaining(duration);
    setDeadline(Date.now() + duration * 1000);
  }
  function play(next: Board) {
    if (unlocked || done || Date.now() >= deadline) return;
    const updated = { ...puzzle, moves: moves + 1, history: [...history, board], board: next };
    setPuzzle(updated);
    if (position(next) !== board.goal) return;
    setResults((prev) => [...prev, { ...puzzle, board: updated.history[0], history: [], moves: moves + 1 }]);
    setUnlocked(true);
    if (level > best) {
      setBest(level);
      localStorage.setItem(key, String(level));
    }
  }
  return (
    <section className="mp-shell">
      <header>
        <div>
          <small>Complex planning</small>
          <h1>Motion Planning</h1>
        </div>
        <strong>Level {level + Number(unlocked)}</strong>
        <span role="timer">
          <Timer size={18} />
          {clock(remaining)}
        </span>
      </header>
      <div className="mp-track">
        <div style={{ width: (100 * remaining) / duration + '%' }} />
      </div>
      {done ? (
        <>
          <div className="mp-tools">
            <strong>
              {remaining ? 'Run complete' : 'Time’s up'} · {results.length} solved
            </strong>
            <span>
              Best {best} · Skips {skips}
            </span>
          </div>
          {results.length ? (
            <Review results={results} />
          ) : (
            <div className="mp-stage">Solve a level to review its shortest route.</div>
          )}
          <div className="mp-tools">
            <a href="/game-arena">Game Arena</a>
            <button className="mp-primary" onClick={start}>
              Play again
            </button>
          </div>
        </>
      ) : unlocked ? (
        <div className="mp-unlock" role="status">
          <small>
            {moves} moves · Minimum {puzzle.solution.length}
          </small>
          Level {level + 1} Unlocked
        </div>
      ) : (
        <>
          <div className="mp-tools">
            {deadline ? (
              <>
                <strong>{moves} moves</strong>
                <span>
                  {results.length} solved · Best {best}
                </span>
              </>
            ) : (
              <strong>9 minutes · Unlimited levels · Best {best}</strong>
            )}
          </div>
          <div className="mp-stage">
            <PuzzleBoard
              key={seed + ':' + level + ':' + variant}
              board={board}
              play={deadline ? play : undefined}
            />
          </div>
          <p>
            Drag the red ball to the dark goal. Slide colored blocks out of its way. Gray barriers stay fixed.
          </p>
          {deadline ? (
            <div className="mp-tools">
              <button
                disabled={!history.length}
                onClick={() =>
                  setPuzzle({ ...puzzle, board: history[history.length - 1], history: history.slice(0, -1) })
                }
              >
                <Undo2 />
                Undo
              </button>
              <button
                disabled={!history.length}
                onClick={() => setPuzzle({ ...puzzle, board: history[0], history: [] })}
              >
                <RotateCcw />
                Reset
              </button>
              <button
                onClick={() => {
                  setSkips(skips + 1);
                  setPuzzle(round(seed, level, variant + 1));
                }}
                title="Replace the puzzle without advancing"
              >
                <SkipForward />
                Skip
              </button>
              <button onClick={() => setDone(true)}>End run</button>
            </div>
          ) : (
            <div className="mp-tools">
              <a href="/game-arena">
                <ArrowLeft size={16} /> Arena
              </a>
              <button className="mp-primary" onClick={start}>
                Start 9-minute run
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
