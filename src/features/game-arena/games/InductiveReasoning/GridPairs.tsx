import { useState } from 'react';
import type { AnswerRecord, GameQuestion } from '../../types';
import { glyphs, type GridPuzzle } from './generator';
import './pairs.css';

function Grid({ cells }: { cells: number[] }) {
  return (
    <span className="pair-grid" role="img" aria-label={cells.map((v) => glyphs[v]).join(', ')}>
      {cells.map((value, i) => (
        <span key={i}>
          <svg
            viewBox="0 0 32 32"
            aria-hidden="true"
            fill={['#584294', '#42804c', '#182f53', '#a32c55', '#087b99', '#b66509'][value]}
          >
            {value === 0 ? (
              <circle cx="16" cy="16" r="12" />
            ) : value === 1 ? (
              <rect x="5" y="5" width="22" height="22" />
            ) : (
              <path
                d={
                  [
                    '',
                    '',
                    'M16 3 30 28H2Z',
                    'M11 3H21V11H29V21H21V29H11V21H3V11H11Z',
                    'M16 2 30 16 16 30 2 16Z',
                    'M16 1 20 11 31 12 23 19 26 30 16 24 6 30 9 19 1 12 12 11Z',
                  ][value]
                }
              />
            )}
          </svg>
        </span>
      ))}
    </span>
  );
}

export function GridPairs({
  question,
  locked,
  feedback,
  select,
}: {
  question: GameQuestion;
  locked: boolean;
  feedback: AnswerRecord | null;
  select: (s: string) => void;
}) {
  const { examples, choices, rule } = question.metadata as GridPuzzle;
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <div className="pair-field">
      <div className="pair-examples">
        <h2>These grids share a rule</h2>
        <div>
          {examples.map((cells, i) => (
            <Grid key={i} cells={cells} />
          ))}
        </div>
      </div>
      <div className="pair-choices">
        <h2>Which two follow it?</h2>
        <div>
          {choices.map((cells, i) => {
            const id = 'ABCD'[i],
              active = selected.includes(id);
            return (
              <button
                key={id}
                disabled={locked}
                aria-pressed={active}
                className={
                  feedback
                    ? String(feedback.correctAnswer).includes(id)
                      ? 'pair-hit'
                      : active
                        ? 'pair-miss'
                        : ''
                    : ''
                }
                onClick={() =>
                  setSelected(active ? selected.filter((x) => x !== id) : [...selected.slice(-1), id])
                }
              >
                <b>{id}</b>
                <Grid cells={cells} />
              </button>
            );
          })}
        </div>
      </div>
      <footer>
        {feedback ? (
          <p role="status">
            {feedback.isCorrect ? 'Correct!' : feedback.skipped ? 'Time up.' : 'Incorrect.'}{' '}
            {String(feedback.correctAnswer).replace('|', ' + ')} · {rule}
          </p>
        ) : (
          <button
            disabled={locked || selected.length !== 2}
            onClick={() => select([...selected].sort().join('|'))}
          >
            Confirm pair · {selected.length}/2
          </button>
        )}
      </footer>
    </div>
  );
}
