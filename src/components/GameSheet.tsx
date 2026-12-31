import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { Game } from '../data/content';
import { cn } from '../lib/cn';
import { SERVER_CAPACITY, serverSeats } from '../lib/stats';
import { useLiveStats } from '../lib/useLiveStats';
import { GameArt } from './GameArt';
import { LiveNumber } from './LiveNumber';
import { Modal } from './Modal';
import { ArrowLeftIcon, ArrowRightIcon, ServerIcon, UsersIcon } from './icons';

interface GameSheetProps {
  game: Game | null;
  member: string | null;
  onClose: () => void;
  onRequireLogin: () => void;
}

type Phase = 'idle' | 'loading' | 'ready';
type Tab = 'servers' | 'friends';

const JOIN_MS = 900;

const TABS: readonly { id: Tab; label: string; Icon: typeof ServerIcon }[] = [
  { id: 'servers', label: 'Servers', Icon: ServerIcon },
  { id: 'friends', label: 'Friends here', Icon: UsersIcon },
];

/** `Dahood Server #1` for games with a server label, plain `#1` otherwise. */
function serverTag(game: Game, n: number): string {
  const label = game.serverLabel?.trim();
  return label ? `${label} #${n}` : `#${n}`;
}

function fillPercent(seat: number): number {
  const ratio = seat / SERVER_CAPACITY;
  return Math.min(100, Math.max(0, Math.round(ratio * 100)));
}

export function GameSheet({ game, member, onClose, onRequireLogin }: GameSheetProps) {
  const stats = useLiveStats();
  const [phase, setPhase] = useState<Phase>('idle');
  const [target, setTarget] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>('servers');
  const timer = useRef<number | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseId = useId();

  const live = game ? stats.rooms[game.id] : undefined;
  const players = live?.players ?? game?.players ?? 0;
  const serverCount = live?.servers ?? game?.servers ?? 0;
  const seats = live?.seats ?? serverSeats(players, serverCount);

  useEffect(() => {
    setPhase('idle');
    setTarget(null);
    setTab('servers');
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  }, [game?.id]);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (target !== null && target >= seats.length) {
      setTarget(null);
      setPhase('idle');
    }
  }, [target, seats.length]);

  function joinServer(index: number) {
    if (phase === 'loading' || index < 0) return;
    if (!member) {
      onRequireLogin();
      return;
    }
    if (timer.current !== null) window.clearTimeout(timer.current);
    setPhase('loading');
    setTarget(index);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setPhase('ready');
    }, JOIN_MS);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const current = TABS.findIndex((entry) => entry.id === tab);
    if (current < 0) return;
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (current + step + TABS.length) % TABS.length;
    const next = TABS[nextIndex];
    if (!next) return;
    setTab(next.id);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <Modal open={game !== null} onClose={onClose} title={game ? game.title : 'Game'} showTitle={false}>
      {game ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={onClose}
            className="-mt-1 flex items-center gap-2 text-[16px] font-semibold text-muted transition-colors hover:text-text"
          >
            <ArrowLeftIcon className="h-[18px] w-[18px]" />
            Condo Games
          </button>

          <div className="edge isolate relative overflow-hidden rounded-3xl border-2 border-line bg-text/[0.03] p-5 sm:p-6">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-16 -z-10 h-44 w-44 rounded-full bg-accent/[0.14] blur-3xl"
            />
            <div className="flex items-center gap-3.5 sm:gap-4">
              <GameArt art={game.art} className="h-[74px] w-[74px] flex-none sm:h-24 sm:w-24" />
              <div className="min-w-0 flex-1">
                <h3 className="text-gradient text-[22px] font-extrabold leading-[1.1] tracking-tight [overflow-wrap:anywhere] sm:text-[30px]">
                  {game.title}
                </h3>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] leading-snug text-muted sm:mt-2 sm:text-[14px]">
                  <span
                    className="dot-live anim-pulse-soft h-2 w-2 flex-none rounded-full"
                    aria-hidden="true"
                  />
                  <LiveNumber value={players} className="font-semibold text-text" /> playing now ·{' '}
                  <LiveNumber value={serverCount} className="font-semibold text-text" />{' '}
                  {serverCount === 1 ? 'server' : 'servers'}
                </p>
              </div>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Room details"
            className="flex items-center gap-1 rounded-2xl border border-line bg-text/[0.02] p-1"
            onKeyDown={onTabKeyDown}
          >
            {TABS.map(({ id, label, Icon }, index) => {
              const selected = tab === id;
              return (
                <button
                  key={id}
                  ref={(node) => {
                    tabRefs.current[index] = node;
                  }}
                  type="button"
                  role="tab"
                  id={`${baseId}-tab-${id}`}
                  aria-selected={selected}
                  aria-controls={`${baseId}-panel-${id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setTab(id)}
                  className={cn(
                    'flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-[13px] font-semibold transition-colors sm:gap-2 sm:px-3 sm:text-[14px]',
                    selected
                      ? 'border-accent/40 bg-accent/[0.12] text-text'
                      : 'border-transparent text-muted hover:bg-text/[0.04] hover:text-text',
                  )}
                >
                  <Icon className="h-[18px] w-[18px] flex-none" />
                  <span className="truncate">{label}</span>
                  {id === 'servers' ? (
                    <span className="flex-none text-[13px] font-semibold text-muted">{serverCount}</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {tab === 'servers' ? (
            <div
              role="tabpanel"
              id={`${baseId}-panel-servers`}
              aria-labelledby={`${baseId}-tab-servers`}
              className="space-y-3"
            >
              {phase === 'ready' && target !== null ? (
                <p role="status" className="text-[13px] leading-relaxed text-muted">
                  {serverTag(game, target + 1)} ready as{' '}
                  <span className="font-semibold text-text [overflow-wrap:anywhere]">
                    {member ?? 'guest'}
                  </span>
                </p>
              ) : null}

              <ul className="space-y-3">
                {seats.map((seat, index) => {
                  const full = seat >= SERVER_CAPACITY;
                  const joining = phase === 'loading' && target === index;
                  const joinedHere = phase === 'ready' && target === index;

                  return (
                    <li
                      key={index}
                      className={cn(
                        'rounded-3xl border-2 p-5 transition-colors',
                        joinedHere ? 'border-accent/55 bg-accent/[0.08]' : 'border-line bg-text/[0.035]',
                      )}
                    >
                      <div className="flex items-start gap-2.5">
                        <ServerIcon className="mt-0.5 h-5 w-5 flex-none text-muted" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[17px] font-extrabold tracking-tight text-text">
                            {serverTag(game, index + 1)}
                          </p>
                          <p className="text-[13px] text-muted">{full ? 'Full' : 'Online'}</p>
                        </div>
                      </div>

                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-text/[0.09]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-accent to-accent-soft transition-[width] duration-700 ease-out"
                          style={{ width: `${fillPercent(seat)}%` }}
                        />
                      </div>

                      <p className="mt-2.5 flex items-center gap-1.5 text-[13px] text-muted">
                        <UsersIcon className="h-4 w-4 flex-none" />
                        <LiveNumber value={seat} className="font-semibold text-text" /> / {SERVER_CAPACITY}
                      </p>

                      <button
                        type="button"
                        onClick={() => joinServer(index)}
                        disabled={full || phase === 'loading'}
                        aria-busy={joining}
                        aria-label={`Play on ${serverTag(game, index + 1)}`}
                        className="btn btn-lg btn-accent mt-3.5 w-full disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {joinedHere ? 'Joined' : joining ? 'Joining…' : full ? 'Server full' : 'Play'}
                        {!full && !joinedHere && !joining ? <ArrowRightIcon className="h-4 w-4" /> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div
              role="tabpanel"
              id={`${baseId}-panel-friends`}
              aria-labelledby={`${baseId}-tab-friends`}
              className="rounded-2xl border border-line bg-text/[0.03] p-5 text-center text-[13px] leading-relaxed text-muted"
            >
              No friends are in this room right now.
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
