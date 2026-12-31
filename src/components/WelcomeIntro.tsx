import { useEffect, useRef, useState } from 'react';
import { cn } from '../lib/cn';
import { CatMark } from './CatMark';
import { ArrowRightIcon } from './icons';

interface WelcomeIntroProps {
  name: string;
  onDone: () => void;
}

const WELCOME_LINES: readonly string[] = ['~nyaw', '~welcome home', '~purr', '~humph huh?'];

const AUTO_MS = 3600;
const AUTO_REDUCED_MS = 1200;
const EXIT_MS = 380;

function prefersReducedMotion(): boolean {
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function WelcomeIntro({ name, onDone }: WelcomeIntroProps) {
  const [leaving, setLeaving] = useState(false);
  const finished = useRef(false);
  const exitTimer = useRef<number | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
    return () => {
      if (exitTimer.current !== null) window.clearTimeout(exitTimer.current);
    };
  }, []);

  useEffect(() => {
    const wait = prefersReducedMotion() ? AUTO_REDUCED_MS : AUTO_MS;
    const timer = window.setTimeout(() => {
      if (finished.current) return;
      finished.current = true;
      setLeaving(true);
      exitTimer.current = window.setTimeout(() => {
        exitTimer.current = null;
        onDone();
      }, prefersReducedMotion() ? 0 : EXIT_MS);
    }, wait);
    return () => window.clearTimeout(timer);
  }, []);

  function finish() {
    if (finished.current) return;
    finished.current = true;
    setLeaving(true);
    const wait = prefersReducedMotion() ? 0 : EXIT_MS;
    exitTimer.current = window.setTimeout(() => {
      exitTimer.current = null;
      onDone();
    }, wait);
  }

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center overflow-y-auto px-4 py-10',
        leaving && 'anim-gate-out',
      )}
    >
      <div aria-hidden="true" className="gate-scrim absolute inset-0" />

      <section
        aria-labelledby="welcome-title"
        className="anim-gate relative flex w-full max-w-[420px] flex-col items-center text-center"
      >
        <div className="anim-pop">
          <CatMark
            size={190}
            speech
            lines={WELCOME_LINES}
            greetOnMount
            className="h-auto w-[170px] sm:w-[190px]"
          />
        </div>

        <h1
          id="welcome-title"
          className="anim-rise mt-5 text-[27px] font-extrabold leading-[1.12] tracking-tight text-text [overflow-wrap:anywhere] sm:text-[30px]"
        >
          Welcome, {name}
        </h1>

        <p
          className="anim-rise mt-2.5 max-w-[330px] text-[14px] leading-relaxed text-muted"
          style={{ animationDelay: '120ms' }}
        >
          The lights are on. Pick a server, hang out with everyone and say hi.
        </p>

        <button
          ref={buttonRef}
          type="button"
          onClick={finish}
          className="btn btn-accent anim-rise mt-7 w-full py-3.5"
          style={{ animationDelay: '180ms' }}
        >
          Let&apos;s go
          <ArrowRightIcon className="h-4 w-4" />
        </button>

        <p
          className="anim-rise mt-3 text-[12px] text-muted"
          style={{ animationDelay: '220ms' }}
        >
          Tap the cat while you wait.
        </p>
      </section>
    </div>
  );
}
