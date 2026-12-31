import { useEffect, useMemo, useRef, useState } from 'react';
import { GAMES, type Game } from '../data/content';
import { sanitizeQuery } from '../lib/validate';
import { GameArt } from './GameArt';
import { CloseIcon, SearchIcon } from './icons';

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
  onPick: (game: Game) => void;
}

export function SearchOverlay({ open, onClose, onPick }: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    inputRef.current?.focus({ preventScroll: true });

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo(() => {
    const needle = sanitizeQuery(query).toLowerCase();
    if (needle.length === 0) return GAMES;
    return GAMES.filter(
      (game) =>
        game.title.toLowerCase().includes(needle) || game.category.toLowerCase().includes(needle),
    );
  }, [query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 py-10 sm:py-16">
      <button
        type="button"
        aria-label="Close search"
        tabIndex={-1}
        onClick={onClose}
        className="gate-scrim anim-fade fixed inset-0 cursor-default"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="panel glass edge anim-rise relative w-full max-w-[520px] overflow-x-hidden p-4"
      >
        <div className="flex items-center gap-2.5">
          <SearchIcon className="h-[18px] w-[18px] flex-none text-muted" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search rooms"
            maxLength={64}
            autoComplete="off"
            spellCheck={false}
            aria-label="Search rooms"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-text outline-none placeholder:text-muted"
          />
          <button type="button" onClick={onClose} aria-label="Close search" className="icon-btn h-9 w-9">
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 h-px bg-line" />

        {results.length === 0 ? (
          <p className="mt-4 text-[13px] text-muted">No rooms match that search.</p>
        ) : (
          <ul className="mt-2 max-h-[46vh] space-y-1 overflow-y-auto overscroll-contain">
            {results.map((game) => (
              <li key={game.id}>
                <button
                  type="button"
                  onClick={() => onPick(game)}
                  className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-text/[0.06] active:scale-[0.995]"
                >
                  <GameArt
                    art={game.art}
                    className="h-9 w-9 flex-none transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-text">
                    {game.title}
                  </span>
                  <span className="chip flex-none border-transparent bg-transparent px-0 text-[12px]">
                    {game.category}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
