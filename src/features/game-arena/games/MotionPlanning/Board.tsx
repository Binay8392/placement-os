import { useRef, useState, type PointerEvent } from 'react';
import { shift, type Board, type Move } from './puzzle';

const colors = ['#ef3456', '#1675d2', '#ffa11e', '#16a275', '#713cb9', '#02aacb', '#ec628f', '#263986'];
export function PuzzleBoard({ board, play }: { board: Board; play?: (next: Board) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointer: number; id: number; x: number; y: number } | null>(null);
  const [preview, setPreview] = useState<Board>();
  const { width, height, goal } = board;
  const box = (x: number, y: number, w = 1, h = 1) => ({
    left: (x * 100) / width + '%',
    top: (y * 100) / height + '%',
    width: (w * 100) / width + '%',
    height: (h * 100) / height + '%',
  });
  function slide(event: PointerEvent) {
    const start = drag.current;
    if (!start || start.pointer !== event.pointerId) return;
    const cell = root.current!.getBoundingClientRect().width / width;
    const x = event.clientX - start.x,
      y = event.clientY - start.y;
    return shift(board, {
      id: start.id,
      dx: Math.abs(x) > Math.abs(y) ? Math.round(x / cell) : 0,
      dy: Math.abs(x) > Math.abs(y) ? 0 : Math.round(y / cell),
    });
  }
  return (
    <div
      className="mp-board"
      ref={root}
      style={{
        aspectRatio: width + '/' + height,
        width: 'min(88%, ' + (width * 100) / height + 'cqh)',
        backgroundSize: 100 / width + '% ' + 100 / height + '%',
      }}
    >
      {board.walls.map((i) => (
        <div key={i} className="mp-wall" style={box(i % width, Math.floor(i / width))}>
          <span />
        </div>
      ))}
      <div
        className="mp-goal"
        role="img"
        aria-label={'Goal at row ' + (Math.floor(goal / width) + 1) + ', column ' + ((goal % width) + 1)}
        style={box(goal % width, Math.floor(goal / width))}
      >
        <span />
      </div>
      {(preview ?? board).pieces.map(({ x, y, w, h }, id) => (
        <button
          disabled={!play}
          key={id}
          className={'mp-piece ' + (id === 0 ? 'mp-ball' : '')}
          style={box(x, y, w, h)}
          aria-label={(id === 0 ? 'Red ball' : 'Block ' + id) + ', row ' + (y + 1) + ', column ' + (x + 1)}
          onPointerDown={(e) => {
            if (drag.current || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { pointer: e.pointerId, id, x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            const next = slide(e);
            if (next) setPreview(next);
          }}
          onPointerCancel={() => {
            drag.current = null;
            setPreview(undefined);
          }}
          onPointerUp={(e) => {
            const next = slide(e);
            if (!next) return;
            drag.current = null;
            setPreview(undefined);
            if (next !== board) play?.(next);
          }}
          onKeyDown={(e) => {
            const keys: Record<string, number[]> = {
              ArrowLeft: [-1, 0],
              ArrowRight: [1, 0],
              ArrowUp: [0, -1],
              ArrowDown: [0, 1],
            };
            if (!keys[e.key] || drag.current) return;
            e.preventDefault();
            const [dx, dy] = keys[e.key],
              move: Move = { id, dx, dy };
            const next = shift(board, move);
            if (next !== board) play?.(next);
          }}
        >
          <span style={{ backgroundColor: colors[id] }} />
        </button>
      ))}
    </div>
  );
}
