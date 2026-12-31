import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '../lib/cn';
import { hrefFor } from '../lib/router';
import { Avatar } from './Avatar';
import { LogoutIcon, RobloxIcon } from './icons';

interface ProfileMenuProps {
  name: string;
  avatarUrl: string | null;
  verified: boolean;
  handle: string | null;
  onLogout: () => void;
}

export function ProfileMenu({
  name,
  avatarUrl,
  verified,
  handle,
  onLogout,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRef = useRef<HTMLAnchorElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    itemRef.current?.focus({ preventScroll: true });

    function onPointerDown(event: PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus({ preventScroll: true });
      }
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const cleanHandle = handle ? handle.replace(/^@+/, '').trim() : null;

  function onButtonKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
    }
  }

  return (
    <div ref={wrapRef} className="relative flex-none">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        onKeyDown={onButtonKeyDown}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        className="btn btn-accent h-11 gap-2 px-2.5 text-sm sm:px-3"
      >
        {avatarUrl ? (
          <Avatar
            name={name}
            src={avatarUrl}
            size={26}
            className="rounded-full bg-accent-ink/15"
            textClassName="text-[13px] text-accent-ink"
          />
        ) : null}
        <span className="max-w-[84px] truncate sm:max-w-[130px]">{name}</span>
        <svg
          viewBox="0 0 24 24"
          className={cn('h-4 w-4 flex-none transition-transform', open && 'rotate-180')}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Account"
          className="panel glass edge anim-rise absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[248px] p-3"
        >
          <div className="flex items-center gap-3">
            <Avatar
              name={name}
              src={avatarUrl}
              size={44}
              className="rounded-2xl"
              textClassName="text-[16px]"
            />
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-text">{name}</p>
              {cleanHandle ? (
                <p className="truncate text-[13px] text-muted">@{cleanHandle}</p>
              ) : (
                <p className="truncate text-[13px] text-muted">Username not verified</p>
              )}
            </div>
          </div>

          {verified ? (
            <span className="chip mt-3 w-full justify-center border-line text-[12px]">
              Verified Roblox account
            </span>
          ) : null}

          <span
            aria-hidden="true"
            className="my-3 block h-px bg-gradient-to-r from-transparent via-line-strong to-transparent"
          />

          {/* A real link: "Manage account" is its own page inside the app
              (#/account), so it can be opened, shared and gone back from. */}
          <a
            ref={itemRef}
            role="menuitem"
            href={hrefFor('account')}
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-[14px] font-semibold text-text transition-colors hover:bg-text/[0.06]"
          >
            <RobloxIcon className="h-[18px] w-[18px]" />
            Manage account
          </a>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-[14px] font-semibold text-danger transition-colors hover:bg-danger/10"
          >
            <LogoutIcon className="h-[18px] w-[18px]" />
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}
