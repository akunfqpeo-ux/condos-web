import { useEffect, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  showTitle?: boolean;
  children: ReactNode;
}

export function Modal({ open, onClose, title, showTitle = true, children }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const headerVisible = showTitle !== false && Boolean(title);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#0b0c10] p-0 text-text shadow-none"
        role="dialog"
        aria-modal="true"
      >
        {headerVisible ? (
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <h2 className="text-[15px] font-semibold text-text">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              className="text-white/70 hover:text-white"
              aria-label="Close"
            >
              ×
            </button>
          </div>
        ) : null}
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}