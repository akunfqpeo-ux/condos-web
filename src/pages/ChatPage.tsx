import { useEffect, useRef, useState } from 'react';
import { CHAT_ROOMS, SEED_CHAT, type ChatMessage, type ChatRoom } from '../data/content';
import { Composer } from '../components/Composer';
import { MembersOnly } from '../components/MembersOnly';
import { cn } from '../lib/cn';

interface ChatPageProps {
  member: string | null;
  onRequireLogin: () => void;
}

function stamp(): string {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function ChatPage({ member, onRequireLogin }: ChatPageProps) {
  const [room, setRoom] = useState<ChatRoom>(CHAT_ROOMS[0] ?? 'Lobby');
  const [log, setLog] = useState<Record<ChatRoom, ChatMessage[]>>(() => ({ ...SEED_CHAT }));
  const listRef = useRef<HTMLDivElement>(null);

  const messages = log[room] ?? [];

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages.length, room]);

  if (!member) {
    return (
      <MembersOnly
        title="Chat is for members"
        body="Log in with Roblox to open the chat. A username on its own does not unlock this page."
        onLogin={onRequireLogin}
      />
    );
  }

  function send(text: string) {
    setLog((current) => {
      const previous = current[room] ?? [];
      const next: ChatMessage = {
        id: `local-${previous.length + 1}`,
        author: member ?? 'You',
        text,
        time: stamp(),
        self: true,
      };
      return { ...current, [room]: [...previous, next] };
    });
  }

  return (
    <div className="space-y-5">
      <header className="anim-rise">
        <h1 className="text-[26px] font-extrabold tracking-tight text-text">Chat</h1>
        <p className="mt-1.5 text-[14px] text-muted">
          Public rooms. Messages stay in this tab; nothing is uploaded.
        </p>
      </header>

      <ul className="flex flex-wrap gap-2">
        {CHAT_ROOMS.map((name) => {
          const active = name === room;
          return (
            <li key={name}>
              <button
                type="button"
                onClick={() => setRoom(name)}
                aria-pressed={active}
                className={
                  active
                    ? 'chip max-w-full border-accent/45 bg-accent/[0.14] text-text transition-colors'
                    : 'chip max-w-full transition-colors hover:border-line-strong hover:text-text'
                }
              >
                <span className="truncate">{name}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <section aria-label={`Messages in ${room}`} className="panel glass edge overflow-hidden">
        <div ref={listRef} className="max-h-[420px] space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
          {messages.map((message) => (
            <article
              key={message.id}
              className={cn(
                'anim-fade rounded-2xl border px-3.5 py-2.5',
                message.self
                  ? 'ml-auto max-w-[85%] border-accent/45 bg-gradient-to-br from-accent/[0.18] to-accent/[0.07]'
                  : 'mr-auto max-w-[85%] border-line bg-text/[0.04]',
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
          ))}
        </div>

        <div className="border-t border-line px-4 py-3.5 sm:px-5">
          <Composer onSend={send} placeholder={`Message ${room}`} />
        </div>
      </section>
    </div>
  );
}
