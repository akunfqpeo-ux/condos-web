import { useEffect, useRef, useState } from 'react';
import { cn } from '../lib/cn';

interface AvatarProps {
  name: string;
  src: string | null;
  size: number;
  className?: string;
  textClassName?: string;
}

const WITH_EXTENSION = /^\/api\/roblox\/avatar\/([0-9]{1,12})\.png$/;
const WITHOUT_EXTENSION = /^\/api\/roblox\/avatar\/([0-9]{1,12})$/;

function candidates(src: string | null): string[] {
  if (src === null) return [];
  const withExtension = WITH_EXTENSION.exec(src);
  if (withExtension) return [src, `/api/roblox/avatar/${withExtension[1] ?? ''}`];
  const bare = WITHOUT_EXTENSION.exec(src);
  if (bare) return [src, `/api/roblox/avatar/${bare[1] ?? ''}.png`];
  return [src];
}

function Silhouette() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" fill="currentColor" className="h-full w-full">
      <circle cx="24" cy="18.5" r="8.5" />
      <path d="M7.5 44c0-8.8 7.4-15.5 16.5-15.5S40.5 35.2 40.5 44v1.5h-33V44Z" />
    </svg>
  );
}

const RETRY_DELAYS_MS = [1200, 3000, 6000] as const;

const watchers = new Set<(src: string) => void>();
const announced = new Set<string>();

function announce(src: string) {
  if (announced.has(src)) return;
  announced.add(src);
  for (const watcher of watchers) watcher(src);
}

export function Avatar({ name, src, size, className, textClassName }: AvatarProps) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [pass, setPass] = useState(0);
  const retryTimer = useRef<number | null>(null);
  const seenMount = useRef(false);
  const loadedRef = useRef(false);

  useEffect(() => {
    loadedRef.current = loaded;
  }, [loaded]);

  useEffect(() => {
    return () => {
      if (retryTimer.current !== null) {
        window.clearTimeout(retryTimer.current);
        retryTimer.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!seenMount.current) {
      seenMount.current = true;
      return;
    }
    setAttempt(0);
    setLoaded(false);
    setStopped(false);
    setPass(0);
  }, [src]);

  useEffect(() => {
    if (!src) return;
    const watch = (other: string) => {
      if (other !== src || loadedRef.current) return;
      if (retryTimer.current !== null) {
        window.clearTimeout(retryTimer.current);
        retryTimer.current = null;
      }
      setLoaded(false);
      setAttempt(0);
      setStopped(false);
      setPass(0);
    };
    watchers.add(watch);
    return () => {
      watchers.delete(watch);
    };
  }, [src]);

  const urls = candidates(src);
  const current = stopped ? null : (urls[attempt] ?? null);
  const initial = name.trim().slice(0, 1).toUpperCase() || '?';
  const useSilhouette = size >= 24;

  /*
   * The avatar is painted as a CSS background instead of an <img>. A real
   * image element lets Chrome Android offer "Download image" on a long press
   * (and desktop Chrome offer "Save image as"), which exposes the picture URL
   * and the file itself. Without an <img> in the DOM there is nothing to save;
   * the artwork is still fetched through an Image() probe below, so loading,
   * the retry ladder and the shared announce() behave exactly as before.
   */
  useEffect(() => {
    if (current === null) return;
    let alive = true;
    const probe = new Image();
    probe.decoding = 'async';

    const ok = () => {
      if (!alive) return;
      loadedRef.current = true;
      setLoaded(true);
      announce(current);
    };

    const fail = () => {
      if (!alive) return;
      if (attempt + 1 < urls.length) {
        setLoaded(false);
        setAttempt(attempt + 1);
        return;
      }
      const delay = RETRY_DELAYS_MS[pass];
      if (delay === undefined) {
        setStopped(true);
        return;
      }
      setPass(pass + 1);
      setLoaded(false);
      setStopped(true);
      retryTimer.current = window.setTimeout(() => {
        retryTimer.current = null;
        setAttempt(0);
        setStopped(false);
      }, delay);
    };

    probe.addEventListener('load', ok);
    probe.addEventListener('error', fail);
    probe.src = current;
    if (probe.complete && probe.naturalWidth > 0) ok();

    return () => {
      alive = false;
      probe.removeEventListener('load', ok);
      probe.removeEventListener('error', fail);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, attempt, pass, urls.length]);

  return (
    <span
      className={cn(
        'no-save relative inline-flex flex-none select-none items-center justify-center overflow-hidden bg-text/[0.08]',
        className,
      )}
      style={{ width: size, height: size }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {useSilhouette ? (
        <span aria-hidden="true" className="absolute inset-0 text-text/35">
          <Silhouette />
        </span>
      ) : (
        <span aria-hidden="true" className={cn('font-bold leading-none text-text', textClassName)}>
          {initial}
        </span>
      )}
      {current !== null ? (
        <span
          key={current}
          aria-hidden="true"
          className={cn(
            'no-save absolute inset-0 bg-cover bg-center bg-no-repeat transition-opacity duration-200',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
          style={{ backgroundImage: `url("${current}")` }}
        />
      ) : null}
    </span>
  );
}
