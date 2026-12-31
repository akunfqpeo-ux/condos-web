import { useState, type FormEvent } from 'react';
import { validateMessage } from '../lib/validate';

interface ComposerProps {
  onSend: (text: string) => void;
  placeholder: string;
  disabled?: boolean;
}

export function Composer({ onSend, placeholder, disabled = false }: ComposerProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateMessage(text);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSend(result.value);
    setText('');
    setError(null);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <div className="flex items-end gap-2">
        <input
          type="text"
          name="message"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            if (error) setError(null);
          }}
          maxLength={280}
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={placeholder}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? 'composer-error' : undefined}
          className="field min-w-0 flex-1 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={disabled || text.trim().length === 0}
          className="btn btn-accent flex-none px-4 py-3 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Send
        </button>
      </div>

      {error ? (
        <p id="composer-error" role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}
