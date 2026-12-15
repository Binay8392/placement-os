import assert from 'node:assert/strict';
import { boards } from '../src/features/game-arena/games/MotionPlanning/boards';
import {
  levelBoard,
  shift,
  position,
  pickBoard,
  type Board,
  directions,
} from '../src/features/game-arena/games/MotionPlanning/puzzle';

function shortest(start: Board) {
  const queue = [{ board: start, d: 0 }];
  const seen = new Set<string>();
  for (const { board, d } of queue) {
    if (position(board) === board.goal) return d;
    for (const [dx, dy] of directions)
      for (let id = 0; id < board.pieces.length; id++) {
        let last = board;
        for (;;) {
          const next = shift(last, { id, dx, dy });
          if (next === last) break;
          const key = next.pieces.map((p) => p.x + p.y * next.width).join(',');
          if (!seen.has(key)) {
            queue.push({ board: next, d: d + 1 });
            seen.add(key);
          }
          last = next;
        }
      }
  }
  return Infinity;
}
for (const tier of boards)
  for (const [rows, path] of tier) {
    const b = levelBoard(rows, false, false);
    assert.equal(shortest(b), path.length);
    assert.equal(shift(b, { id: 0, dx: 1, dy: 1 }), b);
    for (const vertical of [true, false])
      for (const flip of [true, false]) {
        let board = levelBoard(rows, vertical, flip);
        for (const [id, dx, dy] of path) {
          const next = shift(board, { id, dx: flip ? -dx : dx, dy: vertical ? -dy : dy });
          assert.notEqual(next, board);
          board = next;
        }
        assert.equal(position(board), board.goal);
      }
  }
for (let level = 1; level <= 500; level++) {
  const { board, solution } = pickBoard(level, 0, 'sample', boards);
  assert.equal(position(solution.reduce(shift, board)), board.goal);
}
console.log(boards.flat().length, 'shortest routes and mirrors passed, 500 levels passed');
