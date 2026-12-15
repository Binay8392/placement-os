import { Trophy } from 'lucide-react';
import './level-up.css';

export function LevelUp({ level, detail }: { level: number; detail: string }) {
  return (
    <div className="arena-rise" role="status">
      <div>
        <Trophy aria-hidden size={52} />
        <strong>Level {level}</strong>
        <span>{detail}</span>
      </div>
    </div>
  );
}
