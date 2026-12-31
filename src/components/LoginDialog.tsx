import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { RobloxIcon } from './icons';
import { SIGN_IN_URL } from '../lib/links';

export type LoginReason = 'play' | 'chat' | 'messages' | 'account';

interface LoginDialogProps {
  open: boolean;
  onClose: () => void;
  reason?: LoginReason;
}

const EXPLANATION: Record<LoginReason, string> = {
  play: 'You must log in with Roblox for playing on a Condo Games server.',
  chat: 'You must log in with Roblox to open the chat.',
  messages: 'You must log in with Roblox to read your messages.',
  account: 'You must log in with Roblox to use a Condo account.',
};

const MINI_URL = `/api/proxy?url=${encodeURIComponent(SIGN_IN_URL)}`;

function RobloxRealLogo({ size = 18 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="flex-none"
    >
      <path
        d="M5.6 3.2 20.8 7.3c.5.1.8.6.7 1.1L18.3 20.4c-.1.5-.6.8-1.1.7L2 17c-.5-.1-.8-.6-.7-1.1L4.5 3.9c.1-.5.6-.8 1.1-.7Z"
        fill="#ffffff"
      />
      <path d="m9.3 9.2 5.6 1.5-1.5 5.6-5.6-1.5 1.5-5.6Z" fill="#0b0c10" />
    </svg>
  );
}

type Step = 'info' | 'confirm' | 'mini';

export function LoginDialog({ open, onClose, reason = 'account' }: LoginDialogProps) {
  const [step, setStep] = useState<Step>('info');

  const safeReason: LoginReason =
    reason === 'play' || reason === 'chat' || reason === 'messages' || reason === 'account'
      ? reason
      : 'account';

  useEffect(() => {
    if (open) setStep('info');
  }, [open]);

  function close() {
    setStep('info');
    onClose();
  }

  function goToSignIn() {
    setStep('mini');
  }

  if (open && step === 'mini') {
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center px-2 pt-2">
        <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#0d0e12] shadow-none">
          <div className="flex select-none items-stretch border-b border-white/10 bg-[#1b1c20]">
            <div className="flex items-center gap-2 bg-[#0d0e12] px-3 py-2">
              <RobloxRealLogo size={18} />
              <span className="text-[12px] font-semibold text-white">Roblox</span>
            </div>
            <div className="ml-auto flex items-center gap-3 px-3 text-white/80">
              <button
                type="button"
                onClick={close}
                className="text-[15px] leading-none hover:text-white"
                aria-label="Minimize"
              >
                —
              </button>
              <span className="text-[15px] leading-none">□</span>
              <button
                type="button"
                onClick={close}
                className="text-[17px] leading-none hover:text-white"
                aria-label="Close"
              >
                ×
              </button>
            </div>
          </div>

          <div className="pointer-events-none flex select-none items-center gap-2 border-b border-white/10 bg-[#15161b] px-3 py-2">
            <RobloxRealLogo size={18} />
            <span className="text-[12px] font-semibold text-white/90">Roblox</span>
            <div className="ml-2 flex-1 truncate rounded-full border border-white/10 bg-[#0b0c10] px-3 py-1.5 text-[11px] text-white/80">
              roblox.com/login
            </div>
          </div>

          <iframe
            title="Roblox"
            src={MINI_URL}
            className="block h-[85vh] w-full bg-black"
            allow="clipboard-read; clipboard-write; fullscreen"
            sandbox="allow-scripts allow-same-origin allow-forms"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    );
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={
        step === 'info'
          ? 'Log in with Roblox'
          : step === 'confirm'
            ? 'Are you sure?'
            : 'Roblox'
      }
    >
      {step === 'info' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-text/[0.04] p-4">
            <p className="text-[15px] font-semibold text-text">Roblox account needed</p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted">
              {EXPLANATION[safeReason]}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setStep('confirm')}
            className="btn btn-accent sheen w-full py-3.5"
          >
            <RobloxIcon className="h-5 w-5 flex-none" />
            Log in
          </button>

          <button type="button" onClick={close} className="btn btn-quiet w-full py-3.5">
            No, thanks
          </button>
        </div>
      )}

      {step === 'confirm' && (
        <div className="space-y-4">
          <p className="text-[13px] leading-relaxed text-muted">
            By clicking OK, you agree to our Privacy Policy and Terms of Service.
          </p>
          <p className="text-[12px] leading-relaxed text-muted">
            OK opens the Roblox in this window.
          </p>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStep('info')}
              className="btn btn-quiet flex-1 py-3.5"
            >
              No
            </button>
            <button
              type="button"
              onClick={goToSignIn}
              className="btn btn-accent sheen flex-1 py-3.5"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}