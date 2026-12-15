import { createRng, pick, shuffle, uniqueId } from '../../rng';
import type { Difficulty, GameQuestion } from '../../types';

export const glyphs = ['circle', 'square', 'triangle', 'plus', 'diamond', 'star'] as const;
export type GridPuzzle = { examples: number[][]; choices: number[][]; rule: string };

// Each digit identifies an equivalence class of cells. Randomize the
// symbols independently so that players must reason about their positions.
const patterns: Record<Difficulty, [string, string[]][]> = {
  beginner: [
    ['All nine shapes are identical.', ['000000000']],
    ['Only the center differs from the surrounding eight shapes.', ['000010000']],
  ],
  easy: [
    ['Each row repeats one shape. The three rows use different shapes.', ['000111222']],
    ['Each column repeats one shape. The three columns use different shapes.', ['012012012']],
    ['The same shape fills all four corners. The other cells share a second shape.', ['010111010']],
  ],
  medium: [
    ['Three matching shapes form a diagonal. The rest share a second shape.', ['011101110', '110101011']],
    ['Two shapes alternate like a checkerboard.', ['010101010']],
    ['Every row and every column contains the same three shapes, once each.', ['012120201', '012201120']],
  ],
  hard: [
    ['The left and right columns are mirror images.', ['010232454', '020313141']],
    ['The top and bottom rows match in order.', ['012345012', '012230012']],
    ['Rotating the grid halfway around leaves it unchanged.', ['012343210', '012131210']],
  ],
  expert: [
    ['Each row is the previous row shifted one place to the left.', ['012120201']],
    ['Each row is the previous row shifted one place to the right.', ['012201120']],
    [
      'The two diagonals each repeat a shape on opposite sides of the center. The four edge middles are all different.',
      ['012305240'],
    ],
  ],
};

export function generateReasoning(
  difficulty: Difficulty,
  seed: string,
  retryRule?: string,
): GameQuestion<GridPuzzle> {
  const rng = createRng(seed);
  const [rule, layouts] =
    patterns[difficulty].find(([rule]) => rule === retryRule) ??
    (seed.endsWith('-0-beginner') ? patterns.beginner[0] : pick(rng, patterns[difficulty]));
  const used = new Set<string>();
  function draw() {
    const layout = pick(rng, layouts);
    const codes = shuffle(rng, [0, 1, 2, 3, 4, 5]);
    return Array.from(layout, (d) => codes[Number(d)]);
  }
  function fresh(wrong = false) {
    for (let attempt = 0; attempt < 200; attempt++) {
      let grid = draw();
      if (wrong) {
        if (difficulty === 'expert' && ['012201120', '012120201'].includes(layouts[0])) {
          grid = [...grid.slice(0, 3), ...grid.slice(6), ...grid.slice(3, 6)];
        } else {
          const i = pick(
            rng,
            difficulty === 'hard' || difficulty === 'expert' ? [0, 2, 6, 8] : [0, 1, 2, 3, 5, 6, 7, 8],
          );
          grid[i] = pick(
            rng,
            [0, 1, 2, 3, 4, 5].filter((v) => v !== grid[i]),
          );
        }
      }
      const key = grid.join('');
      if (!used.has(key)) {
        used.add(key);
        return grid;
      }
    }
    throw new Error('Could not generate distinct grids');
  }
  const examples = [fresh(), fresh()];
  const candidates = shuffle(
    rng,
    [fresh(), fresh(), fresh(true), fresh(true)].map((grid, i) => ({ grid, valid: i < 2 })),
  );
  const options = candidates.map((_, i) => ({ id: 'ABCD'[i], value: 'ABCD'[i], label: 'ABCD'[i] }));
  return {
    id: uniqueId('reasoning', seed),
    gameId: 'inductive-reasoning',
    difficulty,
    type: 'grid-pairs',
    kind: 'multiple-choice',
    prompt: 'Which two grids follow the same rule?',
    instruction: 'Select two grids and confirm.',
    options,
    correctAnswer: options
      .filter((_, i) => candidates[i].valid)
      .map((o) => o.id)
      .join('|'),
    explanation: rule,
    timeLimit: 25,
    metadata: { examples, choices: candidates.map((c) => c.grid), rule },
  };
}
