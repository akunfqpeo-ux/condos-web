import type { CSSProperties } from 'react';
import { useEffect, useRef } from 'react';
import { cn } from '../lib/cn';
import { hrefFor, type Route } from '../lib/router';
import { ChatIcon, CondoIcon, HomeIcon, MailIcon, MoreIcon } from './icons';

const ITEMS: readonly { route: Route; label: string; Icon: typeof HomeIcon }[] = [
  { route: 'home', label: 'Home', Icon: HomeIcon },
  { route: 'chat', label: 'Chat', Icon: ChatIcon },
  { route: 'games', label: 'Games', Icon: CondoIcon },
  { route: 'messages', label: 'Messages', Icon: MailIcon },
  { route: 'more', label: 'More', Icon: MoreIcon },
];

const NAV_HEIGHT_VAR = '--nav-h';

interface BottomNavProps {
  route: Route;
}

export function BottomNav({ route }: BottomNavProps) {
  const activeIndex = ITEMS.findIndex((item) => item.route === route);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const root = document.documentElement;

    const publish = () => {
      const height = Math.ceil(nav.getBoundingClientRect().height);
      root.style.setProperty(NAV_HEIGHT_VAR, `${height}px`);
    };

    publish();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', publish);
      return () => {
        window.removeEventListener('resize', publish);
        root.style.removeProperty(NAV_HEIGHT_VAR);
      };
    }

    const observer = new ResizeObserver(publish);
    observer.observe(nav);
    return () => {
      observer.disconnect();
      root.style.removeProperty(NAV_HEIGHT_VAR);
    };
  }, []);

  return (
    <nav
      ref={navRef}
      aria-label="Main"
      className="chrome-strong fixed inset-x-0 bottom-0 z-40 border-t border-line pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="relative mx-auto max-w-lg">
        {activeIndex >= 0 ? (
          <span
            aria-hidden="true"
            className="nav-ind"
            style={{ '--nav-i': activeIndex } as CSSProperties}
          />
        ) : null}

        <ul className="relative flex items-stretch justify-between px-2 py-2">
          {ITEMS.map(({ route: target, label, Icon }) => {
            const active = route === target;
            return (
              <li key={target} className="flex-1">
                <a
                  href={hrefFor(target)}
                  aria-current={active ? 'page' : undefined}
                  className="group flex flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[11px] font-medium"
                >
                  <span
                    className={cn(
                      'flex h-10 w-12 items-center justify-center rounded-2xl transition-[color,transform] duration-300 ease-out',
                      active
                        ? 'text-accent'
                        : 'text-muted group-hover:-translate-y-px group-hover:text-text',
                    )}
                  >
                    <Icon className="h-[21px] w-[21px]" />
                  </span>
                  <span className={cn('transition-colors', active ? 'text-text' : 'text-muted')}>
                    {label}
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
