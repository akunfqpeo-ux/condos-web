const CLIENT_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;

const AUTHORIZE_ENDPOINT = 'https://apis.roblox.com/oauth/v1/authorize';
const SCOPES = 'openid profile';
const STORAGE_KEY = 'condos.roblox.oauth.v1';

let memoryState: string | null = null;

function readClientId(): string | null {
  const raw = import.meta.env.VITE_ROBLOX_CLIENT_ID;
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  return CLIENT_ID_PATTERN.test(value) ? value : null;
}

export function isRobloxConfigured(): boolean {
  return readClientId() !== null;
}

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function randomToken(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

async function sha256Base64Url(input: string): Promise<string | null> {
  if (!crypto.subtle) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return base64Url(new Uint8Array(digest));
}

function remember(value: string): void {
  memoryState = value;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, value);
  } catch {
  }
}

export async function beginRobloxLogin(): Promise<{ started: true } | { started: false; reason: string }> {
  const clientId = readClientId();
  if (!clientId) {
    return { started: false, reason: 'Roblox sign-in is not configured in this build.' };
  }

  const state = randomToken(16);
  const verifier = randomToken(32);
  const challenge = await sha256Base64Url(verifier);

  remember(JSON.stringify({ state, verifier }));

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${window.location.origin}${import.meta.env.BASE_URL}`,
    response_type: 'code',
    scope: SCOPES,
    state,
  });
  if (challenge) {
    params.set('code_challenge', challenge);
    params.set('code_challenge_method', 'S256');
  }

  window.location.assign(`${AUTHORIZE_ENDPOINT}?${params.toString()}`);
  return { started: true };
}

export function pendingOAuthState(): string | null {
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY);
    if (stored) return stored;
  } catch {
  }
  return memoryState;
}
