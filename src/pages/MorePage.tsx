import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { ANNOUNCEMENT } from '../data/content';
import { Modal } from '../components/Modal';
import { ArrowRightIcon, CondoIcon, DiscordIcon, HomeIcon, SparkIcon } from '../components/icons';
import { DISCORD_INVITE_URL, goToExternal } from '../lib/links';
import { hrefFor } from '../lib/router';

const HINT_MS = 6000;

export function MorePage() {
  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const [inviteHint, setInviteHint] = useState(false);
  const hintTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (hintTimer.current !== null) window.clearTimeout(hintTimer.current);
    };
  }, []);

  function openInvite(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();

    goToExternal(DISCORD_INVITE_URL, 'new');
    setInviteHint(true);
    if (hintTimer.current !== null) window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => {
      hintTimer.current = null;
      setInviteHint(false);
    }, HINT_MS);
  }

  const rowClass =
    'group flex w-full items-center gap-3 px-4 py-4 text-left text-[15px] font-semibold text-text transition-colors hover:bg-text/[0.04] sm:px-5';

  return (
    <div className="space-y-5">
      <header className="anim-rise">
        <h1 className="text-[26px] font-extrabold tracking-tight text-text">More</h1>
      </header>

      <ul className="panel glass edge divide-y divide-line overflow-hidden">
        <li>
          <button
            type="button"
            onClick={() => setAnnouncementOpen(true)}
            aria-haspopup="dialog"
            className={rowClass}
          >
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-line bg-text/[0.03] text-muted transition-colors group-hover:text-text">
              <SparkIcon className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1">Announcement</span>
            <ArrowRightIcon className="h-4 w-4 flex-none text-muted" />
          </button>
        </li>
        <li>
          <a href={hrefFor('home')} className={rowClass}>
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-line text-muted">
              <HomeIcon className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1">Home</span>
            <ArrowRightIcon className="h-4 w-4 flex-none text-muted" />
          </a>
        </li>
        <li>
          <a href={hrefFor('games')} className={rowClass}>
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-line text-muted">
              <CondoIcon className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1">Condo Games</span>
            <ArrowRightIcon className="h-4 w-4 flex-none text-muted" />
          </a>
        </li>
        <li>
          <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            onClick={openInvite}
            className={rowClass}
          >
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-line text-[#8b95ff]">
              <DiscordIcon className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              Discord Community
              <span className="sr-only"> (opens in a new tab)</span>
            </span>
            <ArrowRightIcon className="h-4 w-4 flex-none text-muted" />
          </a>

          {inviteHint ? (
            <p
              role="status"
              className="px-4 pb-4 text-[12px] leading-relaxed text-muted sm:px-5"
            >
              Opening Discord… If no tab opens, long-press this link to copy it:{' '}
              <span className="select-all text-text">{DISCORD_INVITE_URL}</span>
            </p>
          ) : null}
        </li>
      </ul>

      <Modal
        open={announcementOpen}
        onClose={() => setAnnouncementOpen(false)}
        title={ANNOUNCEMENT.title}
      >
        <p className="text-[13px] text-muted">
          Version {ANNOUNCEMENT.version} · {ANNOUNCEMENT.date}
        </p>
        <ul className="mt-4 space-y-3">
          {ANNOUNCEMENT.lines.map((line) => (
            <li key={line} className="text-[14px] leading-relaxed text-text">
              {line}
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  );
}
