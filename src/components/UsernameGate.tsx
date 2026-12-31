import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Avatar } from './Avatar';
import { CatMark } from './CatMark';
import { ArrowRightIcon, RobloxIcon } from './icons';
import { lookupRobloxUser, type Identity, type LookupResult } from '../lib/identity';
import { cn } from '../lib/cn';
import { validateUsername } from '../lib/validate';

type Phase = 'idle' | 'checking' | 'found' | 'not-found' | 'invalid' | 'unavailable' | 'leaving';

interface UsernameGateProps {
  onEnter: (identity: Identity) => void;
  onSkip: (username: string) => void;
}

const EXIT_MS = 380;
const AUTO_CHECK_MS = 550;
const MIN_AUTO_LENGTH = 3;
const HARD_DEADLINE_MS = 9000;
const SLOW_MS = 1200;
const INPUT_MAX_LENGTH = 24;

function prefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(query).matches;
}

function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, ms);
    const finish = (value: T | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(value);
    };
    promise.then(finish).catch(() => finish(null));
  });
}

function unavailableMessage(result: LookupResult | null): string {
  if (result && result.status === 'unavailable') {
    if (result.reason === 'timeout') {
      return 'Roblox did not answer in time. Try again, or continue without the avatar check.';
    }
    if (result.reason === 'rate-limited') {
      return 'The username check is rate limited right now. Wait a few seconds, then try again.';
    }
  }
  return 'The username check service is not answering right now. Try again in a moment, or continue without the avatar check.';
}

export function UsernameGate({ onEnter, onSkip }: UsernameGateProps) {
  const [name, setName] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [shaking, setShaking] = useState(false);
  const [slow, setSlow] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const continueRef = useRef<HTMLButtonElement>(null);
  const requestId = useRef(0);
  const checkedRef = useRef('');
  const slowTimer = useRef<number | null>(null);
  const exitTimer = useRef<number | null>(null);
  const phaseRef = useRef<Phase>('idle');

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
    return () => {
      if (slowTimer.current !== null) window.clearTimeout(slowTimer.current);
      if (exitTimer.current !== null) window.clearTimeout(exitTimer.current);
    };
  }, []);

  const runCheck = useCallback(async (raw: string) => {
    const local = validateUsername(raw);
    if (!local.ok) {
      requestId.current += 1;
      setPhase('invalid');
      setMessage(local.error);
      setSlow(false);
      setShaking(true);
      return;
    }

    checkedRef.current = local.value.toLowerCase();
    const id = requestId.current + 1;
    requestId.current = id;

    setPhase('checking');
    setMessage(null);
    setSlow(false);

    if (slowTimer.current !== null) window.clearTimeout(slowTimer.current);
    slowTimer.current = window.setTimeout(() => {
      if (requestId.current === id) setSlow(true);
    }, SLOW_MS);

    const result = await withDeadline(lookupRobloxUser(local.value), HARD_DEADLINE_MS);

    if (requestId.current !== id) return;
    if (slowTimer.current !== null) window.clearTimeout(slowTimer.current);
    setSlow(false);

    if (result === null || result.status === 'unavailable') {
      setPhase('unavailable');
      setMessage(unavailableMessage(result));
      return;
    }

    if (result.status === 'found') {
      setIdentity(result.identity);
      setPhase('found');
      return;
    }

    if (result.status === 'not-found') {
      setPhase('not-found');
      setMessage('Username wrong. That name does not exist on Roblox. Check the spelling.');
      setShaking(true);
      return;
    }

    setPhase('invalid');
    setMessage(result.message);
    setShaking(true);
  }, []);

  useEffect(() => {
    if (phaseRef.current === 'leaving') return;

    const trimmed = name.trim().replace(/^@+/, '');
    if (trimmed.length < MIN_AUTO_LENGTH) {
      requestId.current += 1;
      checkedRef.current = '';
      setPhase('idle');
      setMessage(null);
      setSlow(false);
      return;
    }
    if (trimmed.toLowerCase() === checkedRef.current) return;

    const timer = window.setTimeout(() => {
      void runCheck(trimmed);
    }, AUTO_CHECK_MS);
    return () => window.clearTimeout(timer);
  }, [name, runCheck]);

  useEffect(() => {
    if (phase !== 'found') return;
    cardRef.current?.scrollIntoView({ block: 'nearest' });
    /* The username form disappears once the name resolves, so the keyboard
       focus has to move to the only action left: Continue. */
    continueRef.current?.focus({ preventScroll: true });
  }, [phase]);

  function enter() {
    if (!identity || phaseRef.current === 'leaving') return;
    setPhase('leaving');
    const wait = prefersReducedMotion() ? 0 : EXIT_MS;
    exitTimer.current = window.setTimeout(() => onEnter(identity), wait);
  }

  function skip() {
    const local = validateUsername(name);
    if (!local.ok) {
      setPhase('invalid');
      setMessage(local.error);
      setShaking(true);
      return;
    }
    setPhase('leaving');
    const wait = prefersReducedMotion() ? 0 : EXIT_MS;
    exitTimer.current = window.setTimeout(() => onSkip(local.value), wait);
  }

  function reset() {
    requestId.current += 1;
    checkedRef.current = '';
    setPhase('idle');
    setMessage(null);
    setSlow(false);
    setIdentity(null);
    inputRef.current?.focus({ preventScroll: true });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase === 'checking' || phase === 'leaving') return;
    if (phase === 'found' && identity) {
      enter();
      return;
    }
    void runCheck(name);
  }

  const busy = phase === 'checking';
  const wrong = phase === 'not-found' || phase === 'invalid';
  /* Once the name resolves the form is done: the input and the "Check username"
     button go away and only the avatar card plus Continue stay on screen. */
  const found = phase === 'found' && identity !== null;

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 overflow-y-auto overscroll-contain px-4 py-8',
        phase === 'leaving' && 'anim-gate-out',
      )}
    >
      <div aria-hidden="true" className="gate-scrim fixed inset-0" />

      <div className="relative flex min-h-full items-center justify-center">
        <div
          ref={cardRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="gate-title"
          className={cn('anim-gate relative w-full max-w-[420px]', shaking && 'anim-shake')}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setShaking(false);
          }}
        >
          <div className="panel edge aurora px-5 py-7 sm:px-7 sm:py-8">
            <div className="flex flex-col items-center text-center">
              <div
                className="anim-pop edge flex h-[92px] w-[92px] items-center justify-center rounded-[30px] bg-text/[0.05]"
                style={{ animationDelay: '60ms' }}
              >
                {/* Same mark and same size as the original site, orbits included. */}
                <CatMark size={72} />
              </div>
              <p className="eyebrow anim-rise mt-4">Welcome to Condos</p>
              <h1
                id="gate-title"
                className="anim-rise text-gradient mt-2 text-[27px] font-extrabold leading-[1.1] tracking-tight sm:text-[31px]"
              >
                Enter your username
              </h1>
            </div>

            {phase === 'found' && identity ? (
              <div className="anim-pop mt-5 flex flex-col items-center">
                <div className="gate-ring anim-ring">
                  <Avatar
                    name={identity.displayName}
                    src={identity.avatarUrl}
                    size={120}
                    className="gate-avatar rounded-[30px]"
                    textClassName="text-[34px]"
                  />
                </div>

                <p className="mt-3.5 max-w-full truncate text-[19px] font-extrabold tracking-tight text-text [overflow-wrap:anywhere]">
                  {identity.displayName}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[13px] text-muted">
                  <span>@{identity.username}</span>
                  {identity.verifiedBadge ? (
                    <span className="rounded-full border border-line px-1.5 py-px text-[11px] font-semibold">
                      Verified
                    </span>
                  ) : null}
                </p>
              </div>
            ) : null}
            {!found ? (
              <form onSubmit={onSubmit} noValidate className="mt-6">
                <div
                  className="edge-live rounded-[1.15rem]"
                  data-live={busy ? 'true' : 'false'}
                >
                  <div className="relative">
                    <RobloxIcon className="pointer-events-none absolute left-4 top-1/2 h-[19px] w-[19px] -translate-y-1/2 text-muted" />
                    <input
                      ref={inputRef}
                      id="gate-username"
                      name="username"
                      type="text"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="go"
                      maxLength={INPUT_MAX_LENGTH}
                      aria-label="Roblox username"
                      aria-invalid={wrong ? 'true' : undefined}
                      aria-describedby={message ? 'gate-message' : undefined}
                      placeholder="Roblox username or @name"
                      className="field field-lg field-icon"
                    />
                  </div>
                </div>

                {busy ? (
                  <div
                    aria-hidden="true"
                    data-testid="gate-progress"
                    className="live-bar mt-3 h-1 w-full rounded-full bg-text/[0.08]"
                  />
                ) : null}

                <button
                  type="submit"
                  disabled={busy || phase === 'leaving'}
                  aria-busy={busy}
                  className="btn btn-accent btn-lg sheen mt-3.5 w-full disabled:opacity-70"
                >
                  {busy ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="anim-spin h-4 w-4 flex-none rounded-full border-2 border-current border-t-transparent"
                      />
                      Checking username…
                    </>
                  ) : (
                    <>
                      Check username
                      <ArrowRightIcon className="h-[18px] w-[18px]" />
                    </>
                  )}
                </button>
              </form>
            ) : null}

            {busy && slow ? (
              <p role="status" className="mt-3 text-center text-[13px] text-muted">
                Roblox is slow to answer. This usually clears in a few seconds.
              </p>
            ) : null}

            {message ? (
              <div
                id="gate-message"
                role={wrong ? 'alert' : 'status'}
                className={cn(
                  'mt-3 rounded-2xl border p-3 text-[13px] leading-relaxed',
                  wrong
                    ? 'border-danger/40 bg-danger/10 text-danger'
                    : 'border-line bg-text/[0.04] text-muted',
                )}
              >
                <p className={wrong ? 'font-semibold' : undefined}>{message}</p>
              </div>
            ) : null}

            {phase === 'found' && identity ? (
              <div className="anim-pop mt-5 flex flex-col items-center">
                <button
                  ref={continueRef}
                  type="button"
                  onClick={enter}
                  className="btn btn-accent btn-lg sheen mt-1 w-full"
                >
                  Continue
                  <ArrowRightIcon className="h-[18px] w-[18px]" />
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="mt-2.5 text-[13px] font-medium text-muted transition-colors hover:text-text"
                >
                  Use a different username
                </button>
              </div>
            ) : null}

            {phase === 'unavailable' ? (
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void runCheck(name)}
                  className="btn btn-quiet w-full py-3"
                >
                  Try again
                </button>
                <button
                  type="button"
                  onClick={skip}
                  className="text-[13px] font-medium text-muted transition-colors hover:text-text"
                >
                  Continue anyway
                </button>
              </div>
            ) : null}

          </div>
        </div>
      </div>
    </div>
  );
}
