import { useEffect, useState } from 'react';
import { GlobeIcon } from './icons';

export function Footer() {
  const [ping, setPing] = useState(297);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPing(268 + Math.floor(Math.random() * 58));
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <footer className="relative mt-6 px-4 pb-[calc(var(--nav-h,5.5rem)_+_1.25rem)] pt-7 text-muted sm:mt-12 sm:px-6 lg:pb-10">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-strong to-transparent"
      />
      <div className="mx-auto max-w-5xl">
        <p className="text-[15px]">© 2027 Condos</p>

        <span className="mt-3 inline-flex items-center rounded-full border border-line-strong px-2.5 py-0.5 text-xs font-semibold text-muted">
          Beta
        </span>

        <p className="mt-3 max-w-md text-[15px] leading-relaxed">
          An independent community. Not connected to, endorsed by or sponsored by any other company.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-[15px]">
          <span className="inline-flex items-center gap-1.5">
            <GlobeIcon className="h-[18px] w-[18px]" />
            English
          </span>
          <a className="transition-colors hover:text-text" href="#/more">
            Policy
          </a>
          <a className="transition-colors hover:text-text" href="#/more">
            Updates
          </a>
          <a
            className="transition-colors hover:text-text"
            href="/api/report/avatar"
            download="laporan-perbaikan-avatar.txt"
          >
            Avatar report
          </a>
          <a
            className="transition-colors hover:text-text"
            href="/condos-web-lengkap.zip"
            download="condos-web-lengkap.zip"
          >
            Project zip
          </a>
          <span className="inline-flex items-center gap-1.5">
            <span className="dot-live anim-pulse-soft h-2 w-2 rounded-full" aria-hidden="true" />
            Live · {ping} ms
          </span>
        </div>
      </div>
    </footer>
  );
}
