import type { AnswerRecord, GameQuestion } from '../../types';
import type { Deduction } from './generator';
import './grid.css';

function Shape({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {name === 'circle' && <circle cx="50" cy="50" r="45" fill="#6c8e10" />}
      {name === 'triangle' && <path d="M50 5 99 91H1Z" fill="#003b9e" />}
      {name === 'square' && <rect x="10" y="10" width="80" height="80" fill="#eb1010" />}
      {name === 'plus' && <path d="M32 5H68V32H95V68H68V95H32V68H5V32H32Z" fill="#3272dd" />}
    </svg>
  );
}

export function DeductiveGrid({
  question,
  feedback,
  locked,
  select,
}: {
  question: GameQuestion;
  feedback: AnswerRecord | null;
  locked: boolean;
  select: (value: string) => void;
}) {
  const { size, cells } = question.metadata as Deduction;
  const highlight = feedback?.correctAnswer;
  return (
    <div className="ded-field">
      <h2>Choose the missing shape</h2>
      <div
        className="ded-grid"
        style={{ gridTemplateColumns: 'repeat(' + size + ',1fr)' }}
        role="group"
        aria-label={size + ' by ' + size + ' puzzle'}
      >
        {cells.map((cell, i) => (
          <div
            key={i}
            role="img"
            aria-label={
              'Row ' +
              (Math.floor(i / size) + 1) +
              ', column ' +
              ((i % size) + 1) +
              ', ' +
              (cell === '.' ? 'blank' : cell === '?' ? 'missing' : cell)
            }
          >
            {cell === '?' && !highlight ? '?' : <Shape name={cell === '?' ? String(highlight) : cell} />}
          </div>
        ))}
      </div>
      <div className="ded-options" role="group" aria-label="Choose a shape">
        {question.options?.map(({ value }) => (
          <button
            key={value}
            disabled={locked}
            aria-label={value}
            className={highlight === value ? 'ded-good' : feedback?.answer === value ? 'ded-bad' : ''}
            onClick={() => select(value)}
          >
            <Shape name={value} />
          </button>
        ))}
      </div>
      <p role="status">
        {feedback
          ? (feedback.isCorrect ? 'Correct' : feedback.skipped ? 'Time up' : 'Incorrect') + ' · ' + highlight
          : 'Use each shape once per row and column.'}
      </p>
    </div>
  );
}
