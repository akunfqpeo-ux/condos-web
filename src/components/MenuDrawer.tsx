import { useEffect, useRef, type CSSProperties } from 'react';
import { cn } from '../lib/cn';
import { hrefFor, type Route } from '../lib/router';
import { CatMark } from './CatMark';
import {
  ArcadeIcon,
  ChatIcon,
  ClapperIcon,
  CloseIcon,
  CompassIcon,
  CondoIcon,
  GiftIcon,
  HomeIcon,
  MailIcon,
  SearchIcon,
  SparkIcon,
  SwordsIcon,
  TicketIcon,
  UsersIcon,
  VolumeIcon,
  VolumeOffIcon,
} from './icons';

interface Entry {
  label: string;
  Icon: typeof HomeIcon;
  route?: Route;
  /** Chip text for locked entries. Defaults to "Soon". */
  hint?: string;
}

interface Group {
  title: string | null;
  entries: readonly Entry[];
}

const GROUPS: readonly Group[] = [
  {
    title: 'Play',
    entries: [
      { label: 'Condo Games', Icon: CondoIcon, route: 'games' },
      { label: '2Player · Matchmaking', Icon: SwordsIcon },
      { label: 'Home', Icon: HomeIcon, route: 'home' },
      { label: 'Arcade', Icon: ArcadeIcon },
    ],
  },
  {
    title: 'People',
    entries: [
      { label: 'Chat', Icon: ChatIcon, route: 'chat' },
      { label: 'Messages', Icon: MailIcon, route: 'messages' },
      { label: 'Discover', Icon: CompassIcon },
      { label: 'Friends', Icon: UsersIcon, hint: 'Log in first' },
    ],
  },
  {
    title: null,
    entries: [
      { label: 'Clips', Icon: ClapperIcon },
      { label: 'Fits', Icon: SparkIcon },
    ],
  },
  {
    title: 'Progress',
    entries: [
      { label: 'Rewards', Icon: GiftIcon },
      { label: 'Season pass', Icon: TicketIcon },
    ],
  },
];

function trapTab(event: KeyboardEvent, panel: HTMLElement) {
  const focusable = panel.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
  );
  const first = focusable.item(0);
  const last = focusable.item(focusable.length - 1);
  if (!first || !last) return;

  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === panel)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

interface MenuDrawerProps {
  open: boolean;
  route: Route;
  onClose: () => void;
  onOpenSearch?: () => void;
  sound?: boolean;
  onToggleSound?: () => void;
}

export function MenuDrawer({
  open,
  route,
  onClose,
  onOpenSearch,
  sound,
  onToggleSound,
}: MenuDrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus({ preventScroll: true });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'Tab' && panelRef.current) trapTab(event, panelRef.current);
    }

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  let rowIndex = 0;

  return (
    <div className="fixed inset-0 z-50 flex">
      <button
        type="button"
        aria-label="Close menu"
        tabIndex={-1}
        onClick={onClose}
        className="gate-scrim absolute inset-0 cursor-default"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        tabIndex={-1}
        className="panel glass anim-drawer relative flex h-full w-[86vw] max-w-[336px] flex-col overflow-y-auto rounded-none rounded-r-3xl p-4 outline-none"
      >
        <div className="flex items-center gap-3">
          <span className="edge flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-text/[0.05]">
            <CatMark size={30} orbits={false} />
          </span>
          <p className="text-[20px] font-extrabold tracking-tight text-text">Condos</p>
          <span className="chip border-line px-2 py-0.5 text-[11px]">Beta</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="icon-btn ml-auto h-10 w-10 flex-none"
          >
            <CloseIcon className="h-[18px] w-[18px]" />
          </button>
        </div>

        <nav aria-label="Menu" className="mt-4 space-y-4">
          {GROUPS.map((group, groupIndex) => (
            <div key={group.title ?? `group-${groupIndex}`}>
              {groupIndex > 0 ? (
                <div
                  aria-hidden="true"
                  className="mb-2 h-px bg-gradient-to-r from-transparent via-line to-transparent"
                />
              ) : null}
              {group.title ? (
                <p className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                  {group.title}
                </p>
              ) : null}

              <ul className="space-y-0.5">
                {group.entries.map(({ label, Icon, route: target, hint }) => {
                  const active = target !== undefined && target === route;
                  const delay = Math.min(rowIndex, 12) * 22;
                  rowIndex += 1;

                  const row = cn(
                    'anim-rise relative flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-[15px] font-medium',
                    'transition-[background-color,color,transform] duration-200 ease-out',
                    active
                      ? 'bg-text/[0.07] text-text'
                      : 'text-muted hover:translate-x-0.5 hover:bg-text/[0.05] hover:text-text',
                  );

                  const inner = (
                    <>
                      {active ? (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-accent"
                        />
                      ) : null}
                      <Icon
                        className={cn(
                          'h-[19px] w-[19px] flex-none transition-colors',
                          active ? 'text-accent' : 'text-current',
                        )}
                      />
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      {!target ? (
                        <span className="chip flex-none px-2 py-0.5 text-[11px]">
                          {hint ?? 'Soon'}
                        </span>
                      ) : null}
                    </>
                  );

                  return (
                    <li key={label} style={{ animationDelay: `${delay}ms` } as CSSProperties}>
                      {target ? (
                        <a
                          href={hrefFor(target)}
                          onClick={onClose}
                          aria-current={active ? 'page' : undefined}
                          className={row}
                        >
                          {inner}
                        </a>
                      ) : (
                        <span className={cn(row, 'opacity-70')} aria-disabled="true">
                          {inner}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-auto space-y-2 pt-4">
          <div aria-hidden="true" className="h-px bg-gradient-to-r from-transparent via-line to-transparent" />
          <div className="flex gap-2">
            {onOpenSearch ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSearch();
                }}
                className="btn btn-quiet h-11 flex-1 justify-start gap-2.5 px-3 text-[14px]"
              >
                <SearchIcon className="h-[17px] w-[17px] flex-none text-muted" />
                Search rooms
              </button>
            ) : null}
            {onToggleSound ? (
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={sound ? 'Mute activity sounds' : 'Unmute activity sounds'}
                aria-pressed={Boolean(sound)}
                className="icon-btn h-11 w-11 flex-none"
              >
                {sound ? <VolumeIcon className="h-[18px] w-[18px]" /> : <VolumeOffIcon className="h-[18px] w-[18px]" />}
              </button>
            ) : null}
          </div>
          <p className="px-1 text-[11px] text-muted">Free · no download · in your browser</p>
        </div>
      </div>
    </div>
  );
}
