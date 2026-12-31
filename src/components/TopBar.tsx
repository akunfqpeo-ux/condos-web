import { useEffect, useState } from 'react';
import { ACTIVITY, type ActivityItem } from '../data/content';
import { MenuIcon, SearchIcon, VolumeIcon, VolumeOffIcon } from './icons';
import { ProfileMenu } from './ProfileMenu';

const RANK_TEXT: Record<ActivityItem['rank'], string> = {
  Gold: 'text-accent',
  Silver: 'text-text',
  Bronze: 'text-muted',
};

interface TopBarProps {
  user: string | null;
  avatarUrl: string | null;
  verified: boolean;
  handle: string | null;
  sound: boolean;
  onToggleSound: () => void;
  onOpenSearch: () => void;
  onOpenLogin: () => void;
  onOpenMenu: () => void;
  onLogout: () => void;
}

function Ticker() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % ACTIVITY.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, []);

  const item = ACTIVITY[index] ?? ACTIVITY[0];
  if (!item) return null;

  return (
    <p
      key={item.id}
      className="anim-fade hidden max-w-[260px] items-center gap-2 rounded-xl border border-line bg-panel/80 px-3 py-2 text-[13px] sm:flex"
    >
      <span className="h-2.5 w-2.5 flex-none rounded-full bg-accent" aria-hidden="true" />
      <span className="truncate">
        <span className="font-semibold text-text">{item.name}</span>{' '}
        <span className="text-muted">{item.verb}</span>{' '}
        <span className={`font-semibold ${RANK_TEXT[item.rank]}`}>{item.detail}</span>
      </span>
    </p>
  );
}

export function TopBar({
  user,
  avatarUrl,
  verified,
  handle,
  sound,
  onToggleSound,
  onOpenSearch,
  onOpenLogin,
  onOpenMenu,
  onLogout,
}: TopBarProps) {
  return (
    <header className="chrome fixed inset-x-0 top-0 z-40 border-b border-line lg:pl-[62px]">
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-4">
        <button
          type="button"
          className="icon-btn lg:hidden"
          onClick={onOpenMenu}
          aria-label="Open menu"
          aria-haspopup="dialog"
        >
          <MenuIcon className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          className="edge glass group flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-3 text-left transition-colors hover:border-line-strong sm:max-w-[400px]"
        >
          <SearchIcon className="h-[18px] w-[18px] flex-none text-muted transition-colors group-hover:text-text" />
          <span className="min-w-0 flex-1 truncate text-[14px] text-muted">
            Find people, clips, events...
          </span>
          <kbd className="hidden flex-none rounded-md border border-line px-1.5 py-0.5 text-[11px] font-semibold text-muted sm:block">
            Ctrl K
          </kbd>
        </button>

        <div className="ml-auto flex flex-none items-center gap-2">
          <Ticker />

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={sound ? 'Mute activity sounds' : 'Unmute activity sounds'}
            aria-pressed={sound}
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-muted transition-colors hover:bg-text/[0.06] hover:text-text"
          >
            {sound ? <VolumeIcon className="h-5 w-5" /> : <VolumeOffIcon className="h-5 w-5" />}
          </button>

          {user ? (
            <ProfileMenu
              name={user}
              avatarUrl={avatarUrl}
              verified={verified}
              handle={handle}
              onLogout={onLogout}
            />
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="btn btn-accent h-11 flex-none gap-2 px-3 text-sm sm:px-4"
            >
              Log in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
