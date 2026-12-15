import { createRng, shuffle, uniqueId } from '../../rng';
import type { Difficulty, GameQuestion } from '../../types';

const shapes = ['circle', 'plus', 'triangle', 'square', 'cross', 'percent'] as const;
export type Shape = (typeof shapes)[number];
export type Puzzle = { source: Shape[]; target: Shape[]; first: string };

export function reorder<T>(row: T[], code: string) {
  return Array.from(code, (digit) => row[Number(digit) - 1]);
}

export function generateSwitch2(difficulty: Difficulty, seed: string): GameQuestion<Puzzle> {
  const rng = createRng(seed);
  const size = { beginner: 4, easy: 4, medium: 4, hard: 5, expert: 6 }[difficulty];
  const source = shuffle(rng, shapes.slice(0, size));
  const positions = source.map((_, i) => i + 1);
  const identity = positions.join('');
  const draw = () => shuffle(rng, positions).join('');
  let first = '';
  if (size > 4) {
    do {
      first = draw();
    } while (first === identity);
  }
  const middle = first ? reorder(source, first) : source;
  const options = new Set<string>();
  while (options.size < 4) {
    const code = draw();
    if (code !== identity && code !== first && reorder(middle, code).some((s, i) => s !== source[i]))
      options.add(code);
  }
  const [correctAnswer] = options;
  const target = reorder(middle, correctAnswer);
  return {
    id: uniqueId('switch2', seed),
    gameId: 'switch2',
    type: 'position-code',
    kind: 'multiple-choice',
    difficulty,
    prompt: 'Which code makes the bottom row?',
    instruction: 'Read positions from left to right, starting at 1.',
    correctAnswer,
    options: shuffle(rng, [...options]).map((code) => ({ id: code, value: code, label: code })),
    explanation:
      (first ? 'First apply ' + first + ' to get ' + middle.join(', ') + '. ' : '') +
      'Pick positions ' +
      correctAnswer.split('').join(', ') +
      '.',
    timeLimit: { beginner: 35, easy: 25, medium: 15, hard: 22, expert: 30 }[difficulty],
    metadata: { source, target, first },
  };
}
