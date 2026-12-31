export interface Identity {
  id: number;
  username: string;
  displayName: string;
  avatarUrl: string;
  verifiedBadge: boolean;
  /** Roblox "About me", cleaned by the server. Empty when the account has none. */
  bio: string;
  /** Roblox account creation date (ISO-8601, UTC). Empty when it could not be read. */
  created: string;
}

export type LookupResult =
  | { status: 'found'; identity: Identity }
  | { status: 'not-found' }
  | { status: 'invalid'; message: string }
  | {
      status: 'unavailable';
      reason: 'rate-limited' | 'offline' | 'timeout';
      detail: string;
    };

const STORAGE_KEY = 'condos-identity-v1';
const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
const AVATAR_PATH_PATTERN = /^\/api\/roblox\/avatar\/([0-9]{1,12})(?:\.png)?$/;
const LOOKUP_URL = '/api/roblox/lookup';
const LOOKUP_TIMEOUT_MS = 4000;
const RETRY_DELAY_MS = 500;
const MAX_RETRY_AFTER_MS = 5000;
/* Same cap as the server side, so a tampered payload cannot store a wall of text. */
const MAX_BIO_LENGTH = 280;
const MAX_CREATED_LENGTH = 40;

/**
 * Normalises the Roblox creation date. Anything that is not a plausible ISO
 * date becomes an empty string, so a tampered payload cannot inject text.
 */
function normaliseCreated(value: unknown): string {
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  if (raw === '' || raw.length > MAX_CREATED_LENGTH) return '';
  const time = Date.parse(raw);
  if (!Number.isFinite(time)) return '';
  const date = new Date(time);
  const year = date.getUTCFullYear();
  if (year < 2004 || year > 2100) return '';
  return date.toISOString();
}

/**
 * Canonical avatar URL. Only an id is accepted, and the `.png` headshot path is
 * always rebuilt from it: a session stored before the fix still carries the
 * bare `/api/roblox/avatar/<id>` path, which browsers were holding a full-body
 * render under, so it has to be rewritten to the headshot URL right away.
 */
function normaliseAvatarUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = AVATAR_PATH_PATTERN.exec(value);
  const id = match?.[1];
  return id ? `/api/roblox/avatar/${id}.png` : null;
}

let memory: Identity | null = null;

/**
 * Validates anything that claims to be an identity (a lookup reply, the stored
 * copy, a refreshed copy) and returns a clean object, or null. `bio` stays
 * optional on the way in so people who signed in before it existed keep their
 * session instead of being logged out.
 */
function normaliseIdentity(value: unknown): Identity | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Record<string, unknown>;
  const { id, username, displayName, avatarUrl, verifiedBadge, bio, created } = source;

  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0) return null;
  if (typeof username !== 'string' || !USERNAME_PATTERN.test(username)) return null;
  if (typeof displayName !== 'string' || displayName.length === 0 || displayName.length > 64) return null;
  if (typeof avatarUrl !== 'string' || !AVATAR_PATH_PATTERN.test(avatarUrl)) return null;
  const avatar = normaliseAvatarUrl(avatarUrl);
  if (avatar === null) return null;
  if (typeof verifiedBadge !== 'boolean') return null;

  return {
    id,
    username,
    displayName,
    avatarUrl: avatar,
    verifiedBadge,
    /* Anything that is not a string simply means "no bio yet"; it must never be
       a reason to drop a session. */
    bio: typeof bio === 'string' ? bio.slice(0, MAX_BIO_LENGTH) : '',
    created: normaliseCreated(created),
  };
}

export function loadIdentity(): Identity | null {
  if (memory) return memory;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = normaliseIdentity(JSON.parse(raw) as unknown);
    if (parsed) {
      memory = parsed;
      return parsed;
    }
  } catch {
  }
  return null;
}

export function saveIdentity(identity: Identity): void {
  const clean = normaliseIdentity(identity);
  if (!clean) return;
  memory = clean;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
  }
}

export function clearIdentity(): void {
  memory = null;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
  }
}

function readLookupPayload(payload: unknown): LookupResult {
  const malformed: LookupResult = {
    status: 'unavailable',
    reason: 'offline',
    detail: 'unexpected reply from the check service',
  };
  if (!payload || typeof payload !== 'object') return malformed;
  const source = payload as Record<string, unknown>;

  if (source.found === false) return { status: 'not-found' };

  if (source.found === true) {
    const candidate: unknown = {
      id: source.id,
      username: source.name,
      displayName: source.displayName,
      avatarUrl: source.avatarUrl,
      verifiedBadge: source.verifiedBadge === true,
      bio: source.bio,
      created: source.created,
    };
    const identity = normaliseIdentity(candidate);
    return identity ? { status: 'found', identity } : malformed;
  }

  if (source.error === 'invalid_username') {
    return { status: 'invalid', message: 'That is not a valid Roblox username.' };
  }
  if (source.error === 'rate_limited') {
    return { status: 'unavailable', reason: 'rate-limited', detail: 'the server is rate limiting lookups' };
  }
  return malformed;
}

function timeoutSignal(ms: number): { signal: AbortSignal; done: () => void } {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, done: () => window.clearTimeout(timer) };
}

type Attempt =
  | { kind: 'response'; response: Response }
  | { kind: 'retry'; reason: 'rate-limited' | 'offline'; detail: string; delayMs: number }
  | { kind: 'give-up'; reason: 'timeout' | 'offline'; detail: string };

async function attemptLookup(username: string): Promise<Attempt> {
  const { signal, done } = timeoutSignal(LOOKUP_TIMEOUT_MS);
  try {
    const response = await fetch(LOOKUP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ username }),
      signal,
    });

    const header = response.headers.get('content-type') ?? '';
    const type = header.split(';')[0]?.trim() ?? '';
    if (type !== 'application/json') {
      return {
        kind: 'give-up',
        reason: 'offline',
        detail: 'the check service is not answering on this deployment',
      };
    }

    if (response.status === 429) {
      const raw = Number.parseInt(response.headers.get('retry-after') ?? '', 10);
      const wait = Number.isFinite(raw) && raw > 0 ? Math.min(raw * 1000, MAX_RETRY_AFTER_MS) : RETRY_DELAY_MS;
      return { kind: 'retry', reason: 'rate-limited', detail: 'HTTP 429 from the check service', delayMs: wait };
    }
    if (response.status >= 500) {
      return { kind: 'retry', reason: 'offline', detail: `HTTP ${response.status} from the check service`, delayMs: RETRY_DELAY_MS };
    }
    return { kind: 'response', response };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { kind: 'give-up', reason: 'timeout', detail: 'Roblox did not answer in time' };
    }
    return { kind: 'retry', reason: 'offline', detail: 'the network request failed', delayMs: RETRY_DELAY_MS };
  } finally {
    done();
  }
}

export async function lookupRobloxUser(username: string): Promise<LookupResult> {
  let attempt = await attemptLookup(username);

  if (attempt.kind === 'retry') {
    await new Promise((resolve) => window.setTimeout(resolve, attempt.kind === 'retry' ? attempt.delayMs : 0));
    attempt = await attemptLookup(username);
  }

  if (attempt.kind === 'retry' || attempt.kind === 'give-up') {
    return { status: 'unavailable', reason: attempt.reason, detail: attempt.detail };
  }

  try {
    const payload: unknown = await attempt.response.json();
    return readLookupPayload(payload);
  } catch {
    return {
      status: 'unavailable',
      reason: 'offline',
      detail: 'the check service sent a reply that could not be read',
    };
  }
}
