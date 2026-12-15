import assert from 'node:assert/strict';
import {
  generateDeductive,
  stage,
  shapes,
  solve,
} from '../src/features/game-arena/games/Deductive/generator';
import { DIFFICULTIES } from '../src/features/game-arena/types';

// Independently check that only one choice admits any full Latin square.
function completable(grid: string[], n: number): boolean {
  const i = grid.indexOf('.');
  if (i < 0) return true;
  return shapes.slice(0, n).some((s) => {
    if (grid.some((v, j) => v === s && (i % n === j % n || Math.floor(i / n) === Math.floor(j / n))))
      return false;
    const copy = grid.slice();
    copy[i] = s;
    return completable(copy, n);
  });
}
for (const [index, d] of DIFFICULTIES.entries()) {
  for (let i = 0; i < 200; i++) {
    const q = generateDeductive(d, String(i));
    const { size, cells, depth } = q.metadata;
    assert.equal(depth, [1, 2, 1, 2, 3][index]);
    assert.equal(cells.filter((c) => c === '?').length, 1);
    const answers = q.options!.filter(({ value }) => {
      const board = cells.map((c) => (c === '?' ? value : c));
      for (let j = 0; j < size; j++) {
        for (const line of [board.slice(j * size, (j + 1) * size), board.filter((_, k) => k % size === j)]) {
          const visible = line.filter((c) => c !== '.');
          if (visible.length !== new Set(visible).size) return false;
        }
      }
      return completable(board, size);
    });
    assert.deepEqual(
      answers.map((o) => o.value),
      [q.correctAnswer],
    );
  }
}
assert.equal(stage('beginner', 6), 'medium');
assert.equal(stage('beginner', 12), 'expert');
assert.equal(solve(['.', '.', 'circle', '.', 'triangle', '?', 'square', '.', '.'], 3).answer, 'square');
console.log('1000 forced answers verified');
