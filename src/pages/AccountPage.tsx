import { useEffect, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { ArrowLeftIcon, LogoutIcon, RobloxIcon } from '../components/icons';
import { cn } from '../lib/cn';
import { levelInfo } from '../lib/level';

/** "27 Feb 2006" from an ISO timestamp, or '' when it cannot be read. */
function formatCreated(iso: string | null): string {
  if (!iso) return '';
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(time));
  } catch {
    return '';
  }
}

interface AccountPageProps {
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  verified: boolean;
  /** Roblox account creation date (ISO-8601), synced at sign-in. */
  created: string | null;
  onBack: () => void;
  onLogout: () => void;
  /** Asks the app to re-sync the identity with Roblox. Already throttled. */
  onSync: (() => Promise<void>) | null;
}

export function AccountPage({
  name,
  handle,
  avatarUrl,
  verified,
  created,
  onBack,
  onLogout,
  onSync,
}: AccountPageProps) {
  const [syncing, setSyncing] = useState(false);

  const cleanHandle = handle ? handle.replace(/^@+/, '').trim() : null;
  const createdText = formatCreated(created);
  const level = levelInfo();
  const levelPct = Math.round(level.progress * 100);

  /* Opening the page refreshes the synced fields once. The app throttles the
     call, so navigating in and out never hammers the lookup endpoint. */
  useEffect(() => {
    if (!onSync) return;
    let alive = true;
    setSyncing(true);
    void Promise.resolve()
      .then(() => onSync())
      .catch(() => {})
      .finally(() => {
        if (alive) setSyncing(false);
      });
    return () => {
      alive = false;
    };
  }, [onSync]);

  const labelClass =
    'text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted';

  return (
    <div className="mx-auto w-full max-w-[560px] space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="anim-rise inline-flex items-center gap-2 rounded-xl px-1.5 py-1.5 text-[14px] font-semibold text-muted transition-colors hover:text-text"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back
      </button>

      <section className="panel glass edge anim-rise overflow-hidden">
        <div className="flex flex-col items-center gap-3 px-5 pb-5 pt-7 text-center">
          {avatarUrl ? (
            <Avatar
              name={name}
              src={avatarUrl}
              size={96}
              className="rounded-3xl shadow-[0_24px_60px_-30px_var(--c-shadow)]"
              textClassName="text-[30px]"
            />
          ) : (
            <span className="flex h-24 w-24 items-center justify-center rounded-3xl border border-line bg-text/[0.04] text-muted">
              <RobloxIcon className="h-10 w-10" />
            </span>
          )}

          <div className="min-w-0">
            <h1 className="truncate text-[22px] font-extrabold leading-tight tracking-tight text-text">
              {name}
            </h1>
            {cleanHandle ? (
              <p className="mt-1 truncate text-[14px] text-muted">@{cleanHandle}</p>
            ) : (
              <p className="mt-1 text-[14px] text-muted">Username not verified</p>
            )}
          </div>

          {verified ? (
            <span className="chip border-line text-[12px]">
              <RobloxIcon className="h-[15px] w-[15px]" />
              Verified Roblox account
            </span>
          ) : null}
        </div>

        <div className="border-t border-line px-5 py-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={labelClass}>Level</p>
              <p className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-[24px] font-extrabold leading-none tracking-tight text-text">
                  {level.level}
                </span>
                <span className="text-[14px] font-semibold text-muted">/ {level.maxLevel}</span>
              </p>
            </div>
            <span className="chip border-line text-[12px]">{level.title}</span>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-muted">
              XP
            </span>
            <span className="text-[12px] font-semibold text-text">
              {level.xp} / {level.maxXp}
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={level.maxXp}
            aria-valuenow={level.xp}
            aria-label="Level progress"
            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-text/[0.08]"
          >
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${levelPct}%` }}
            />
          </div>

          <p className="mt-2 text-[12px] leading-snug text-muted">{level.message}</p>
        </div>

        <div className="border-t border-line px-5 py-5">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-line bg-text/[0.03] p-3.5">
              <dt className={labelClass}>Account created</dt>
              <dd className="mt-1.5 text-[15px] font-semibold text-text">
                {createdText
                  ? createdText
                  : cleanHandle
                    ? syncing
                      ? 'Syncing…'
                      : 'Not available'
                    : 'Not synced yet'}
              </dd>
            </div>
            <div className="rounded-2xl border border-line bg-text/[0.03] p-3.5">
              <dt className={labelClass}>Account</dt>
              <dd className="mt-1.5 text-[15px] font-semibold text-text">
                {cleanHandle ? `@${cleanHandle}` : 'Not linked'}
              </dd>
            </div>
          </dl>
        </div>

        <div className="border-t border-line px-5 py-4">
          <button
            type="button"
            onClick={onLogout}
            className={cn(
              'flex w-full items-center justify-center gap-2.5 rounded-xl border border-danger/30 px-3 py-2.5',
              'text-[14px] font-semibold text-danger transition-colors hover:bg-danger/10',
            )}
          >
            <LogoutIcon className="h-[18px] w-[18px]" />
            Log out
          </button>
        </div>
      </section>
    </div>
  );
}
