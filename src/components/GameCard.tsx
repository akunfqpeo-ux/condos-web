import type { Game } from '../data/content';
import { useLiveStats } from '../lib/useLiveStats';
import { GameArt } from './GameArt';
import { LiveNumber } from './LiveNumber';
import { ArrowRightIcon } from './icons';

interface GameCardProps {
  game: Game;
  onPlay: (game: Game) => void;
}

export function GameCard({ game, onPlay }: GameCardProps) {
  const stats = useLiveStats();
  const live = stats.rooms[game.id];
  const players = live?.players ?? game.players;
  const servers = live?.servers ?? game.servers;

  return (
    <button
      type="button"
      onClick={() => onPlay(game)}
      className="card card-lift edge sheen group flex h-full w-full flex-col p-3.5 text-left active:scale-[0.99]"
    >
      <span className="chip w-fit gap-1.5 border-accent/35 bg-accent/10 px-2.5 py-1 text-[12px] text-text">
        <span className="dot-live anim-pulse-soft h-2 w-2 rounded-full" aria-hidden="true" />
        Live
      </span>

      <span className="relative mt-2 flex h-[100px] items-center justify-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-1/2 h-14 -translate-y-1/2 rounded-full bg-accent/10 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
        />
        <GameArt
          art={game.art}
          className="h-[88px] w-[88px] transition-transform duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
        />
      </span>

      <span className="mt-2 flex items-center gap-2 border-t border-line pt-3">
        <span className="min-w-0 flex-1 truncate text-[15px] font-bold text-text">{game.title}</span>
        <ArrowRightIcon className="h-4 w-4 flex-none text-muted transition-[color,translate] duration-300 group-hover:translate-x-0.5 group-hover:text-text" />
      </span>

      <span className="mt-1 text-[13px] text-muted">
        <LiveNumber value={players} className="font-semibold text-text" /> playing ·{' '}
        <LiveNumber value={servers} className="font-semibold text-text" />{' '}
        {servers === 1 ? 'server' : 'servers'}
      </span>
    </button>
  );
}
