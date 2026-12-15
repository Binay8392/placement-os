import { createRng, shuffle } from '../../rng';

export type Piece = { x: number; y: number; w: number; h: number };
export type Board = { width: number; height: number; walls: number[]; pieces: Piece[]; goal: number };
export type Move = { id: number; dx: number; dy: number };
export const directions = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

export function shift(board: Board, { id, dx, dy }: Move): Board {
  if (!board.pieces[id] || (dx && dy) || !Number.isInteger(dx) || !Number.isInteger(dy)) return board;
  const pieces = board.pieces.slice();
  let moved = false;
  for (let step = 0; step < Math.abs(dx + dy); step++) {
    const p = pieces[id];
    const x = p.x + Math.sign(dx),
      y = p.y + Math.sign(dy);
    if (x < 0 || y < 0 || x + p.w > board.width || y + p.h > board.height) break;
    if (pieces.some((q, j) => j !== id && x < q.x + q.w && x + p.w > q.x && y < q.y + q.h && y + p.h > q.y))
      break;
    if (
      board.walls.some(
        (i) =>
          i % board.width >= x &&
          i % board.width < x + p.w &&
          Math.floor(i / board.width) >= y &&
          Math.floor(i / board.width) < y + p.h,
      )
    )
      break;
    pieces[id] = { ...p, x, y };
    moved = true;
    if (id === 0 && y * board.width + x === board.goal) break;
  }
  return moved ? { ...board, pieces } : board;
}
export const position = (b: Board) => b.pieces[0].x + b.width * b.pieces[0].y;
export function levelBoard(rows: string[], vertical: boolean, flip: boolean): Board {
  const width = rows[0].length,
    height = rows.length;
  const layout = vertical ? [...rows].reverse() : rows;

  const cells = layout.map((row) => (flip ? [...row].reverse().join('') : row)).join('');
  const pieces: Piece[] = [],
    walls: number[] = [];
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    if (c === '#') walls.push(i);
    if (!/[A-Z]/.test(c) || cells.indexOf(c) !== i) continue;
    const end = cells.lastIndexOf(c);
    const x = i % width,
      y = Math.floor(i / width);
    pieces[c === 'R' ? 0 : c.charCodeAt(0) - 64] = {
      x,
      y,
      w: (end % width) - x + 1,
      h: Math.floor(end / width) - y + 1,
    };
  }
  return { width, height, pieces, walls, goal: cells.indexOf('o') };
}

export function pickBoard(level: number, variant: number, seed: string, bank: [string[], number[][]][][]) {
  const tier = Math.min(bank.length - 1, Math.floor((level - 1) / 3));
  const pool = bank[tier];
  const i = (tier === bank.length - 1 ? level - 1 - tier * 3 : (level - 1) % 3) + variant * 3;
  const order = shuffle(createRng(seed + '-' + tier + '-' + Math.floor(i / pool.length)), pool);
  const [rows, path] = order[i % pool.length];
  const rng = createRng(seed + '-' + level + '-' + variant);
  const vertical = rng() < 0.5,
    flip = rng() < 0.5;
  const board = levelBoard(rows, vertical, flip);
  const solution = path.map(([id, dx, dy]) => ({ id, dx: flip ? -dx : dx, dy: vertical ? -dy : dy }));
  return { board, solution };
}
