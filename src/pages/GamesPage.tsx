import { useState } from 'react';
import { CATEGORIES, GAMES, type Category, type Game } from '../data/content';
import { GameCard } from '../components/GameCard';
import { SearchIcon } from '../components/icons';
import { sanitizeQuery } from '../lib/validate';

interface GamesPageProps {
  onPlay: (game: Game) => void;
}

type Filter = 'All' | Category;

export function GamesPage({ onPlay }: GamesPageProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('All');

  const needle = sanitizeQuery(query, 64).toLowerCase();
  const visible = GAMES.filter((game) => {
    if (filter !== 'All' && game.category !== filter) return false;
    if (needle.length === 0) return true;
    return game.title.toLowerCase().includes(needle) || game.blurb.toLowerCase().includes(needle);
  });

  return (
    <div className="space-y-6">
      <header className="anim-rise">
        <span className="chip mb-3 w-fit border-accent/30 bg-accent/10 text-[12px] text-text">
          {GAMES.length} rooms · always live
        </span>
        <h1 className="text-gradient text-[30px] font-extrabold leading-tight tracking-tight sm:text-[36px]">
          Condo Games
        </h1>
        <p className="mt-2 max-w-lg text-[15px] leading-relaxed text-muted">
          Every room is live. Pick one and you are in, right in your browser.
        </p>
      </header>

      <div className="glass edge anim-rise rounded-2xl p-3 [animation-delay:60ms]">
        <label htmlFor="games-search" className="sr-only">
          Search rooms
        </label>
        <div className="group flex items-center gap-2.5 rounded-xl border border-line bg-text/[0.03] px-3 transition-colors focus-within:border-accent/50 focus-within:bg-text/[0.05]">
          <SearchIcon className="h-[18px] w-[18px] flex-none text-muted transition-colors group-focus-within:text-text" />
          <input
            id="games-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={64}
            autoComplete="off"
            spellCheck={false}
            placeholder="Search rooms"
            className="h-11 min-w-0 flex-1 bg-transparent text-[14px] text-text outline-none placeholder:text-muted"
          />
          {query.length > 0 ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="flex-none rounded-lg px-2 py-1 text-[12px] font-semibold text-muted transition-colors hover:bg-text/[0.07] hover:text-text"
            >
              Clear
            </button>
          ) : null}
        </div>

        <ul className="mt-3 flex flex-wrap gap-2">
          {CATEGORIES.map((category) => {
            const active = filter === category;
            return (
              <li key={category}>
                <button
                  type="button"
                  onClick={() => setFilter(category)}
                  aria-pressed={active}
                  className={
                    active
                      ? 'chip border-accent/45 bg-accent/[0.14] text-text transition-colors'
                      : 'chip transition-colors hover:border-line-strong hover:text-text'
                  }
                >
                  {category}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {visible.length > 0 ? (
        <>
          <p className="anim-fade text-[13px] text-muted [animation-delay:120ms]" aria-live="polite">
            Showing <span className="tabular font-semibold text-text">{visible.length}</span> of{' '}
            <span className="tabular font-semibold text-text">{GAMES.length}</span> rooms
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            {visible.map((game, index) => (
              <div
                key={game.id}
                className="anim-rise w-full sm:w-[calc(50%-0.5rem)] lg:w-[calc(33.333%-0.667rem)]"
                style={{ animationDelay: `${Math.min(index, 8) * 40 + 80}ms` }}
              >
                <GameCard game={game} onPlay={onPlay} />
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="glass edge anim-pop rounded-2xl px-5 py-10 text-center">
          <p className="text-[15px] font-semibold text-text">No rooms match that search.</p>
          <p className="mt-1.5 text-[13px] text-muted">
            Try a different name or switch the category filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFilter('All');
            }}
            className="btn btn-quiet sheen mt-5"
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
