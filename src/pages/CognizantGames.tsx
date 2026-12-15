import { GameGuide } from './GameGuide';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Shuffle, Grid3X3, Blocks, Shapes } from 'lucide-react';

const games = [
  ['switch2', 'Switch 2', 'Reorder shapes using position codes.', Shuffle, 'bg-cyan-200'],
  ['deductive', 'Deductive Reasoning', 'Find the missing shape in a logic grid.', Grid3X3, 'bg-lime-200'],
  ['motion-planning', 'Motion Challenge', 'Complex Planning Capability · 9 minutes', Blocks, 'bg-amber-200'],
  [
    'inductive-reasoning',
    'Inductive Reasoning',
    'Choose two grids that share a rule.',
    Shapes,
    'bg-fuchsia-200',
  ],
] as const;

export default function CognizantGames({ compact = false } = {}) {
  return (
    <>
      <section
        aria-label="Cognizant Games"
        className="rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 p-5 text-white sm:p-7"
      >
        <h2 className="text-2xl font-bold tracking-tight">Cognizant Games</h2>
        <p className="mb-5 mt-1 text-sm text-indigo-100">
          Independent practice simulations. These are not official Cognizant assessments.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {games.map(([route, name, description, Icon, color]) => (
            <Link
              key={route}
              to={'/game-arena/' + route}
              className="group rounded-2xl border border-white/20 bg-white/10 p-4 transition-colors hover:bg-white/20 focus-visible:outline-white"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className={'rounded-xl p-2 text-slate-900 ' + color}>
                  <Icon size={22} />
                </span>
                <ArrowUpRight aria-hidden size={20} />
              </div>
              <h3 className="font-semibold">{name}</h3>
              <p className="mt-1 text-sm text-indigo-100">{description}</p>
            </Link>
          ))}
        </div>
        {compact && (
          <Link
            className="mt-5 inline-flex items-center gap-2 font-bold text-cyan-200 underline underline-offset-4"
            to="/game-arena/cognizant#guide"
          >
            How to play and shortcut tricks <ArrowUpRight size={16} />
          </Link>
        )}
      </section>
      {!compact && <GameGuide games={games} />}
    </>
  );
}
