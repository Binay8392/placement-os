import { createRng, pick, shuffle, uniqueId } from '../../rng';
import type { Difficulty, GameQuestion } from '../../types';

export const shapes = ['circle', 'triangle', 'square', 'plus'] as const;
export type SymbolName = (typeof shapes)[number];
export type Deduction = { size: number; cells: string[]; depth: number };

// Partial Latin squares. The target requires 1, 2, 1, 2 and 3
// successive rounds of row/column elimination respectively.
const patterns: Record<Difficulty, string[]> = {
  beginner: ['..0.1?2..', '0..1..?0.', '0.2?2....', '.1..?0.0.', '0.....20?'],
  easy: ['..?1.02..', '.1..20..?', '...12..0?', '01.?....1'],
  medium: ['...3123.2.?...1.', '.1...?30.30...1.', '0?.3.23......01.', '.1..1...?30..0.2'],
  hard: ['..2.123..3?..0..', '..23.2?0....3..2', '..231?.0..0..0..', '..231..0..0?..1.'],
  expert: ['0..?.2.02..1..1.', '...3.230..0..0?.', '.1?....023...0.2', '..2...302..1.?.2'],
};
export function stage(start: Difficulty, level: number): Difficulty {
  const levels: Difficulty[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];
  const offset = level < 4 ? 0 : level < 6 ? 1 : level < 9 ? 2 : level < 12 ? 3 : 4;
  return levels[Math.min(4, levels.indexOf(start) + offset)];
}

export function solve(cells: string[], size: number) {
  const values = cells.slice();
  const trace: string[] = [];
  for (let depth = 1; depth <= cells.length; depth++) {
    const forced = new Map<number, string>();
    values.forEach((value, i) => {
      if (value !== '.' && value !== '?') return;
      const row = Math.floor(i / size),
        col = i % size;
      const candidates = shapes
        .slice(0, size)
        .filter(
          (shape) =>
            !values.some((v, j) => v === shape && (Math.floor(j / size) === row || j % size === col)),
        );
      if (candidates.length === 1) forced.set(i, candidates[0]);
    });
    if (!forced.size) break;
    for (const [i, shape] of forced) {
      trace.push('R' + (Math.floor(i / size) + 1) + 'C' + ((i % size) + 1) + ' = ' + shape);
      if (values[i] === '?') return { answer: shape, depth, trace };
      values[i] = shape;
    }
  }
  throw new Error('Deductive target is not forced');
}
export function generateDeductive(difficulty: Difficulty, seed: string): GameQuestion<Deduction> {
  const rng = createRng(seed);
  const pattern = pick(rng, patterns[difficulty]);
  const size = Math.sqrt(pattern.length);
  const order = Array.from({ length: size }, (_, i) => i);
  const rows = shuffle(rng, order),
    cols = shuffle(rng, order);
  const symbols = shuffle(rng, shapes.slice(0, size));
  const transpose = rng() < 0.5;
  const cells = rows.flatMap((r) =>
    cols.map((c) => {
      const digit = pattern[transpose ? c * size + r : r * size + c];
      return symbols[Number(digit)] ?? digit;
    }),
  );
  const { answer, depth, trace } = solve(cells, size);
  return {
    id: uniqueId('deductive', seed),
    gameId: 'deductive',
    difficulty,
    kind: 'multiple-choice',
    type: 'latin-square',
    prompt: 'Choose the missing shape',
    instruction: 'Each shape appears once in each row and column.',
    options: shapes.slice(0, size).map((value) => ({ id: value, label: value, value })),
    correctAnswer: answer,
    explanation: trace.join(' · '),
    timeLimit: 16,
    metadata: { size, cells, depth },
  };
}
