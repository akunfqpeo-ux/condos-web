import { useState } from 'react';
import { CONVERSATIONS, type ChatMessage } from '../data/content';
import { Composer } from '../components/Composer';
import { MembersOnly } from '../components/MembersOnly';
import { ArrowLeftIcon } from '../components/icons';
import { cn } from '../lib/cn';

interface MessagesPageProps {
  member: string | null;
  onRequireLogin: () => void;
}

function stamp(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function MessagesPage({ member, onRequireLogin }: MessagesPageProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [threads, setThreads] = useState<Record<string, ChatMessage[]>>({});

  if (!member) {
    return (
      <MembersOnly
        title="Log in to see your messages"
        body="Direct messages need a Roblox account. A username on its own does not unlock this page."
        onLogin={onRequireLogin}
      />
    );
  }

  const open = CONVERSATIONS.find((entry) => entry.id === openId) ?? null;
  const thread = openId ? (threads[openId] ?? []) : [];

  function send(text: string) {
    if (!openId) return;
    setThreads((current) => {
      const previous = current[openId] ?? [];
      return {
        ...current,
        [openId]: [
          ...previous,
          { id: `local-${previous.length + 1}`, author: member ?? 'You', text, time: stamp(), self: true },
        ],
      };
    });
  }

  if (open) {
    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setOpenId(null)}
          className="flex items-center gap-2 text-[15px] font-medium text-muted transition-colors hover:text-text"
        >
          <ArrowLeftIcon className="h-[18px] w-[18px]" />
          Messages
        </button>

        <header>
          <h1 className="text-[24px] font-extrabold tracking-tight text-text [overflow-wrap:anywhere]">
            {open.name}
          </h1>
          <p className="mt-1 text-[14px] text-muted">{open.preview}</p>
        </header>

        <section aria-label={`Conversation with ${open.name}`} className="panel glass edge overflow-hidden">
          <div className="max-h-[420px] space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
            {thread.length === 0 ? (
              <p className="text-[14px] text-muted">
                No replies yet in this tab. Anything you send stays here.
              </p>
            ) : (
              thread.map((message) => (
                <article
                  key={message.id}
                  className={cn(
                    'ml-auto max-w-[85%] rounded-2xl border border-accent/45 bg-accent/[0.12] px-3.5 py-2.5',
                  )}
                >
                  <p className="flex items-baseline gap-2 text-[13px]">
                    <span className="font-semibold text-text [overflow-wrap:anywhere]">
                      {message.author}
                    </span>
                    <span className="text-muted">{message.time}</span>
                  </p>
                  <p className="mt-1 text-[14px] leading-relaxed text-text [overflow-wrap:anywhere]">
                    {message.text}
                  </p>
                </article>
              ))
            )}
          </div>

          <div className="border-t border-line px-4 py-3.5 sm:px-5">
            <Composer onSend={send} placeholder={`Message ${open.name}`} />
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="anim-rise">
        <h1 className="text-[26px] font-extrabold tracking-tight text-text">Messages</h1>
        <p className="mt-1.5 text-[14px] text-muted">Signed in as {member}.</p>
      </header>

      <ul className="panel glass edge divide-y divide-line overflow-hidden">
        {CONVERSATIONS.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              onClick={() => setOpenId(entry.id)}
              className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-text/[0.04] sm:px-5"
            >
              <span
                aria-hidden="true"
                className="flex h-10 w-10 flex-none items-center justify-center rounded-full border border-line bg-text/[0.05] text-[14px] font-bold text-text"
              >
                {entry.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-[15px] font-semibold text-text">{entry.name}</span>
                  <span className="flex-none text-[12px] text-muted">{entry.time}</span>
                </span>
                <span className="mt-0.5 block truncate text-[13px] text-muted">{entry.preview}</span>
              </span>
              {entry.unread > 0 ? (
                <span className="mt-1 flex-none rounded-full bg-gradient-to-r from-accent to-accent-soft px-2 py-0.5 text-[11px] font-bold text-accent-ink">
                  {entry.unread}
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
