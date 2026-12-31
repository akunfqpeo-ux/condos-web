import { cn } from '../lib/cn';
import { hrefFor, type Route } from '../lib/router';
import { CatMark } from './CatMark';
import {
  ArcadeIcon,
  ChatIcon,
  ClapperIcon,
  CompassIcon,
  CondoIcon,
  GiftIcon,
  HomeIcon,
  MailIcon,
  MenuIcon,
  SparkIcon,
  SwordsIcon,
  TicketIcon,
  UsersIcon,
} from './icons';

interface RailItem {
  label: string;
  Icon: typeof HomeIcon;
  route?: Route;
  /** Shown instead of the default "(soon)" hint for locked items. */
  hint?: string;
}

const ITEMS: readonly RailItem[] = [
  { label: 'Condo Games', Icon: CondoIcon, route: 'games' },
  { label: '2Player · Matchmaking', Icon: SwordsIcon },
  { label: 'Home', Icon: HomeIcon, route: 'home' },
  { label: 'Arcade', Icon: ArcadeIcon },
  { label: 'Chat', Icon: ChatIcon, route: 'chat' },
  { label: 'Messages', Icon: MailIcon, route: 'messages' },
  { label: 'Discover', Icon: CompassIcon },
  { label: 'Friends', Icon: UsersIcon, hint: 'log in first' },
  { label: 'Clips', Icon: ClapperIcon },
  { label: 'Fits', Icon: SparkIcon },
  { label: 'Rewards', Icon: GiftIcon },
  { label: 'Season pass', Icon: TicketIcon },
];

interface LeftRailProps {
  route: Route;
  onOpenMenu: () => void;
}

export function LeftRail({ route, onOpenMenu }: LeftRailProps) {
  return (
    <aside
      aria-label="Sections"
      className="glass fixed inset-y-0 left-0 z-30 hidden w-[62px] flex-col items-center gap-1 border-r border-line py-3 lg:flex"
    >
      <a href={hrefFor('home')} aria-label="Condos home" className="mb-2 flex h-10 w-10 items-center justify-center">
        <CatMark size={34} orbits={false} />
      </a>

      <ul className="flex w-full flex-col items-center gap-1">
        {ITEMS.map(({ label, Icon, route: target, hint }) => {
          const active = target !== undefined && target === route;
          const body = (
            <>
              {active ? (
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-accent"
                />
              ) : null}
              <Icon
                className={cn(
                  'h-[19px] w-[19px] transition-colors',
                  active ? 'text-text' : 'text-muted',
                )}
              />
              <span aria-hidden="true" className="rail-tip">
                {target ? label : (hint ?? `${label} (soon)`)}
              </span>
            </>
          );

          const shared = cn(
            'rail-item relative flex h-10 w-10 items-center justify-center rounded-xl',
            'transition-[background-color,transform,box-shadow] duration-300 ease-out',
            active
              ? 'bg-text/[0.09] shadow-[0_10px_24px_-18px_var(--c-shadow)]'
              : 'hover:-translate-y-px hover:bg-text/[0.06]',
          );

          return (
            <li key={label}>
              {target ? (
                <a
                  href={hrefFor(target)}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  className={shared}
                >
                  {body}
                </a>
              ) : (
                <span aria-label={label} className={cn(shared, 'opacity-60')}>
                  {body}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open menu"
        aria-haspopup="dialog"
        className="rail-item relative mt-auto flex h-10 w-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-text/[0.06] hover:text-text"
      >
        <MenuIcon className="h-[19px] w-[19px]" />
        <span aria-hidden="true" className="rail-tip">
          Menu
        </span>
      </button>
    </aside>
  );
}
