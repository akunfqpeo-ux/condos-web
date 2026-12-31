import { RobloxIcon } from './icons';

interface MembersOnlyProps {
  title: string;
  body: string;
  onLogin: () => void;
}

export function MembersOnly({ title, body, onLogin }: MembersOnlyProps) {
  return (
    <section className="panel glass edge mx-auto max-w-[460px] px-5 py-8 text-center sm:px-6">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-line bg-text/[0.05] text-muted">
        <RobloxIcon className="h-6 w-6" />
      </span>
      <h1 className="mt-4 text-[24px] font-extrabold leading-tight tracking-tight text-text">
        {title}
      </h1>
      <p className="mx-auto mt-2 max-w-[360px] text-[14px] leading-relaxed text-muted">{body}</p>
      <button type="button" onClick={onLogin} className="btn btn-accent mt-5 w-full py-3">
        <RobloxIcon className="h-5 w-5 flex-none" />
        Log in with Roblox
      </button>
      <p className="mt-3 text-[12px] leading-relaxed text-muted">
        Only a Roblox sign-in opens this page. A username typed on the front page is a name check,
        not a login. The button explains what is needed, then asks before opening the sign-in page
        in this tab.
      </p>
    </section>
  );
}
