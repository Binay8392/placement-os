import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lightbulb, Play, Pause, RotateCcw, ArrowRight, type LucideIcon } from 'lucide-react';
import { boards } from '@/features/game-arena/games/MotionPlanning/boards';
import { levelBoard, shift } from '@/features/game-arena/games/MotionPlanning/puzzle';
import { PuzzleBoard } from '@/features/game-arena/games/MotionPlanning/Board';
import '@/features/game-arena/games/MotionPlanning/motion.css';
import './guide.css';

const intros = [
  'Number the top shapes from 1, starting on the left. Each digit tells you which position to copy into the next slot. A printed code above the choices creates a new starting row. Choose the code that turns that row into the target.',
  'Every row and column contains each shape once. Find the shape behind the question mark. Empty cells are clues you can solve along the way. R2C3 means row 2, column 3, counting from the top left.',
  'Drag the red ball onto the dark goal. Slide a colored block or the ball horizontally or vertically through open cells. Crossed tiles stay fixed. You have nine minutes for the whole run. Undo reverses a move and Skip replaces the board at the same level.',
  'Two example grids share a rule. Pick exactly two of A–D that obey it, then confirm. A shape can change between grids. Look at which positions match inside each grid.',
];
const switches = [
  [
    '0312',
    '',
    '3412',
    'Start with the target triangle. It sits third in the source, so the answer starts with 3. Check the last shape to eliminate codes ending in anything except 2.',
  ],
  [
    '1023',
    '',
    '3142',
    'If two choices start with 3, compare only the first digit where they disagree. Here the second target is a triangle, which comes from slot 1.',
  ],
  [
    '01324',
    '31524',
    '52413',
    'Cover the original row once you have applied 31524. Count again from 1. The square is now fifth, even though it began in fourth place.',
  ],
];
const deductions = [
  {
    grid: '..0.1?2..',
    fills: [[5, 2]],
    notes: ['Row 2 already has a triangle. Column 3 has a circle. Only a square fits both constraints.'],
    tip: 'Cross out the shapes in the target row and column together. A blank elsewhere does not need a guess.',
  },
  {
    grid: '..2.123..3?..0..',
    fills: [
      [14, 1],
      [10, 0],
    ],
    notes: [
      'R4C3 sees a circle in its row and a square and plus in its column. Fill it with a triangle.',
      'Column 3 now has square, plus and triangle. The question mark must be a circle.',
    ],
    tip: 'When two candidates remain, inspect the other blank in the same column. A single forced move can remove one candidate.',
  },
  {
    grid: '.1?....023...0.2',
    fills: [
      [3, 3],
      [0, 0],
      [2, 2],
    ],
    notes: [
      'Start at R1C4. The row rules out triangle. Column 4 already holds circle and square. Add a plus.',
      'R1C1 cannot be a triangle or plus. Column 1 contains a square, so place a circle.',
      'The top row now contains circle, triangle and plus. Fill the target with a square.',
    ],
    tip: 'Work sideways from a crowded crossing. Here you can finish the entire top row without touching the other three rows.',
  },
];
const pairs = [
  {
    grids: ['000000000', '222222222', '111111111', '333333303', '444444444', '220222222'],
    answers: 'AC',
    notes: [
      'Each example repeats one symbol in all nine cells. The two examples use different symbols.',
      'B hides a circle in the last row. D has one in the top right. Both break the rule.',
      'A is all triangles and C is all crosses. Select A and C.',
    ],
    tip: 'Scan the four corners first, then the edge middles and center. One exception is enough to reject a grid.',
  },
  {
    grids: ['010101010', '232323232', '020202022', '343434343', '101111101', '131313131'],
    answers: 'BD',
    notes: [
      'In both examples the four corners and center agree. The other four cells share a second symbol.',
      'A breaks the pattern in the bottom right. C repeats the center symbol on both sides of it.',
      'B and D alternate in both directions. Select B and D.',
    ],
    tip: 'Group the five cells of the X first. Then check the four remaining cells as a separate group.',
  },
  {
    grids: ['012120201', '230302023', '123231312', '012201120', '321132213', '402024240'],
    answers: 'AD',
    notes: [
      'Read the top row of each example. Move the first symbol to the end to get row 2, then do it again for row 3.',
      'B and C shift right. They use the right counts, but the direction is wrong.',
      'In A and D the top-left symbol lands at middle-right and then bottom-center. Both shift left.',
    ],
    tip: 'Track a single symbol down the rows to identify direction. Verify the other two symbols before confirming.',
  },
];
const motionTips = [
  'The goal is above the right lane. Move the ball into that lane before sliding the orange block into the space beside it.',
  'The two crossed cells rule out the right edge. Create a vertical corridor one column to the left by parking the orange and purple blocks in column 2.',
  'Sometimes the ball must move away from the goal. Park it above its starting cell so the cyan block can move left. Shift the blue bar to open space below the cyan block.',
];
const glyphs = ['●', '▲', '■', '✚', '✖'];
function Tiles({ cells, n, mark = [] }: { cells: string; n: number; mark?: number[] }) {
  return (
    <div className="gg-grid" style={{ gridTemplateColumns: 'repeat(' + n + ',1fr)' }}>
      {[...cells].map((c, i) => (
        <span
          key={i}
          className={mark.includes(i) ? 'gg-lit' : ''}
          style={{ color: ['#6940be', '#1467aa', '#b13253', '#16816d', '#a9530b'][+c] }}
        >
          {glyphs[+c] ?? (c === '?' ? '?' : '')}
        </span>
      ))}
    </div>
  );
}
function lesson(game: number, tier: number, step: number) {
  if (game === 0) {
    const [original, first, answer, tip] = switches[tier];
    const reorder = (row: string, code: string) => [...code].map((c) => row[+c - 1]).join('');
    const row = first ? reorder(original, first) : original;
    const target = reorder(row, answer);
    const notes = [
      ...(first ? ['Apply ' + first + ' to the top row and renumber the result.'] : []),
      ...[...answer].map(
        (d, i) =>
          'Target ' +
          (i + 1) +
          ' is ' +
          glyphs[+target[i]] +
          '. Copy position ' +
          d +
          '. The code so far is ' +
          answer.slice(0, i + 1) +
          '.',
      ),
    ];
    const count = Math.max(0, step - Number(Boolean(first)));
    return {
      title: 'Which code produces the target?',
      notes,
      tip,
      answer,
      view: (
        <div className="gg-switch">
          {first && (
            <>
              <Tiles cells={original} n={row.length} />
              <b>↓ Apply {first}</b>
            </>
          )}
          {(!first || step > 0) && <Tiles cells={row} n={row.length} mark={[+answer[count - 1] - 1]} />}
          <strong>{answer.slice(0, count).padEnd(row.length, '_')}</strong>
          Target
          <Tiles cells={target} n={row.length} mark={[count - 1]} />
        </div>
      ),
    };
  }
  if (game === 1) {
    const { grid, fills, notes, tip } = deductions[tier],
      cells = [...grid];
    fills.slice(0, step).forEach(([i, v]) => (cells[i] = String(v)));
    return {
      title: 'What belongs at the question mark?',
      notes,
      tip,
      answer: ['Square', 'Circle', 'Square'][tier],
      view: (
        <Tiles
          cells={cells.join('')}
          n={Math.sqrt(grid.length)}
          mark={step ? [fills[step - 1][0]] : [grid.indexOf('?')]}
        />
      ),
    };
  }
  if (game === 2) {
    const [layout, path] = boards[tier][tier === 0 ? 1 : 0];
    const notes = path.map(
      ([id, x, y]) =>
        'Slide the ' +
        ['red ball', 'blue block', 'orange block', 'green block', 'purple block', 'cyan block'][id] +
        ' ' +
        (x ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up') +
        ' by ' +
        Math.abs(x + y) +
        (Math.abs(x + y) === 1 ? ' cell.' : ' cells.'),
    );
    const board = path
      .slice(0, step)
      .reduce((b, [id, dx, dy]) => shift(b, { id, dx, dy }), levelBoard(layout, false, false));
    return {
      title: 'How can the ball reach the goal?',
      notes,
      tip: motionTips[tier],
      answer: path.length + ' moves',
      view: (
        <div className="mp-stage">
          <PuzzleBoard board={board} />
        </div>
      ),
    };
  }
  const { grids, answers, notes, tip } = pairs[tier];
  return {
    title: 'Which two grids share the rule?',
    notes,
    tip,
    answer: answers.split('').join(' + '),
    view: (
      <div className="gg-pairs">
        {grids.map((cells, i) => {
          const label = 'ABCD'[i - 2],
            correct = answers.includes(label);
          return (
            <div
              key={i}
              className={
                i < 2 ? 'gg-ex' : step === 3 && correct ? 'gg-yes' : step >= 2 && !correct ? 'gg-no' : ''
              }
            >
              {label || 'Example ' + (i + 1)}
              <Tiles
                cells={cells}
                n={3}
                mark={
                  step === 1 && i < 2
                    ? [
                        [0, 1, 2, 3, 4, 5, 6, 7, 8],
                        [0, 2, 4, 6, 8],
                        [0, 5, 7],
                      ][tier]
                    : []
                }
              />
            </div>
          );
        })}
      </div>
    ),
  };
}
type Props = { games: readonly (readonly [string, string, string, LucideIcon, string])[] };
export function GameGuide({ games }: Props) {
  const [game, setGame] = useState(0),
    [tier, setTier] = useState(0);
  const [step, setStep] = useState(0),
    [playing, setPlaying] = useState(false);
  const { title, notes, tip, answer, view } = lesson(game, tier, step);
  const done = step === notes.length;
  useEffect(() => {
    if (!playing) return;
    if (done) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setStep((s) => s + 1), 2600);
    return () => clearTimeout(timer);
  }, [playing, step, done]);
  useEffect(() => {
    if (location.hash === '#guide') document.getElementById('guide')?.scrollIntoView();
  }, []);
  function seek(n: number) {
    setPlaying(false);
    setStep(n);
  }
  return (
    <article id="guide" className="gg">
      <header>
        <span>COGNIZANT GAMES / PRACTICE GUIDE</span>
        <h2>HOW TO PLAY AND SHORTCUT TRICKS</h2>
        <p>
          Try each puzzle before playing the solution. In practice, only a correct answer unlocks the next
          level. A wrong answer or timeout gives you a different puzzle at the same difficulty. Motion
          Challenge uses one nine-minute clock.
        </p>
      </header>
      <nav aria-label="Game tutorials">
        {games.map(([, name, , Icon], i) => (
          <button
            key={name}
            aria-pressed={game === i}
            onClick={() => {
              setGame(i);
              setTier(0);
              seek(0);
            }}
          >
            <Icon size={17} />
            {name}
          </button>
        ))}
      </nav>
      <h3>{games[game][1]}</h3>
      <p>{intros[game]}</p>
      <nav aria-label="Example difficulty">
        {['Basic', 'Medium', 'Hard'].map((name, i) => (
          <button
            key={name}
            aria-pressed={tier === i}
            onClick={() => {
              setTier(i);
              seek(0);
            }}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="gg-layout">
        <div className="gg-demo">
          <h4>{title}</h4>
          <div className="gg-stage">{view}</div>
          <div className="gg-controls">
            <button disabled={!step} onClick={() => seek(step - 1)}>
              Back
            </button>
            <button
              onClick={() => {
                if (done) setStep(0);
                setPlaying(!playing);
              }}
            >
              {done ? <RotateCcw size={16} /> : playing ? <Pause size={16} /> : <Play size={16} />}
              {done ? 'Replay' : playing ? 'Pause' : 'Play solution'}
            </button>
            <button disabled={done} onClick={() => seek(step + 1)}>
              Next
            </button>
          </div>
          <div aria-live="polite">{done ? 'Answer · ' + answer : 'Step ' + step + ' of ' + notes.length}</div>
        </div>
        <div>
          <h4>How to solve it</h4>
          <ol>
            {notes.map((note, i) => (
              <li key={i}>
                <button aria-current={step === i + 1 ? 'step' : undefined} onClick={() => seek(i + 1)}>
                  <b>{i + 1}</b>
                  {note}
                </button>
              </li>
            ))}
          </ol>
          <aside>
            <strong>
              <Lightbulb size={19} /> Shortcut trick
            </strong>
            {tip}
          </aside>
          <Link to={'/game-arena/' + games[game][0]}>
            Practice {games[game][1]} <ArrowRight size={17} />
          </Link>
        </div>
      </div>
    </article>
  );
}
