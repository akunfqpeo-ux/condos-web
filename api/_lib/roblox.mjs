import { sanitiseBio, sanitiseCreated } from './bio.mjs';

const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const USER_ID_PATTERN = /^[0-9]{1,12}$/;

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_UPSTREAM_JSON_BYTES = 64 * 1024;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 3500;
const IMAGE_HOST_SUFFIX = '.rbxcdn.com';
const MAX_IMAGE_HOPS = 3;
const USER_AGENT = 'Mozilla/5.0 (compatible; CondosWeb/1.0)';

const LOOKUP_ENDPOINT = 'https://users.roblox.com/v1/usernames/users';
const PROFILE_ENDPOINT = 'https://users.roblox.com/v1/users/';
/**
 * Budget for the bio call. It runs after the username is already resolved, so
 * it gets its own shorter timeout: the login flow must never wait on it.
 */
const BIO_TIMEOUT_MS = 1200;

/**
 * Headshot only. The full-body render (`/v1/users/avatar`) used to sit here as
 * a fallback, and that was the bug: whenever the headshot call was pending,
 * rate limited or moderation-blocked, the endpoint silently answered with a
 * full-body picture and every avatar in the UI (username gate preview, profile
 * menu, top bar) turned into a whole-body shot. A missing headshot must fail
 * (the client then retries and finally shows the silhouette) instead of being
 * replaced by the wrong picture.
 */
const AVATAR_SOURCES = [
  (id) =>
    `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${id}&size=150x150&format=Png&isCircular=false`,
];

/**
 * Canonical avatar URL handed to the client. The `.png` suffix is kept on
 * purpose: it is a different cache key from the bare `/api/roblox/avatar/<id>`
 * path that browsers already hold a stale full-body render under.
 */
export function avatarPath(id) {
  return `/api/roblox/avatar/${id}.png`;
}

export function normaliseUsername(input) {
  if (typeof input !== 'string') return '';
  return input.trim().replace(/^@+/, '').trim();
}

export function isUsername(input) {
  return USERNAME_PATTERN.test(input);
}

function normaliseType(raw) {
  const value = typeof raw === 'string' ? raw : '';
  const first = value.split(';')[0] ?? '';
  return first.trim().toLowerCase();
}

function allowedImageHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  return host === 'rbxcdn.com' || host.endsWith(IMAGE_HOST_SUFFIX);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJson(url, timeoutMs = UPSTREAM_TIMEOUT_MS) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`upstream_${response.status}`);
  const text = await response.text();
  if (text.length > MAX_UPSTREAM_JSON_BYTES) throw new Error('upstream_too_large');
  return JSON.parse(text);
}

/**
 * Roblox profile extras: the bio ("About me") and the account creation date,
 * both read from the same `users.roblox.com/v1/users/<id>` call.
 *
 * Best effort on purpose: if the profile endpoint is slow, rate limited or
 * returns junk, the lookup still succeeds with empty values instead of failing
 * the whole sign-in.
 *
 * Note that Roblox has stopped returning `description` in this endpoint, so the
 * bio is normally empty today; the field is still read (and sanitised) so it
 * starts working again the moment Roblox publishes it.
 */
export async function loadProfile(id) {
  if (!Number.isSafeInteger(id) || id <= 0) return { bio: '', created: '' };
  try {
    const profile = await fetchJson(`${PROFILE_ENDPOINT}${id}`, BIO_TIMEOUT_MS);
    return {
      bio: sanitiseBio(profile?.description),
      created: sanitiseCreated(profile?.created),
    };
  } catch {
    return { bio: '', created: '' };
  }
}

export async function lookupUsername(input) {
  const candidate = normaliseUsername(input);
  if (!USERNAME_PATTERN.test(candidate)) {
    return { ok: false, status: 400, code: 'invalid_username' };
  }

  const response = await fetch(LOOKUP_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': USER_AGENT },
    body: JSON.stringify({ usernames: [candidate], excludeBannedUsers: false }),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (response.status === 429) return { ok: false, status: 429, code: 'rate_limited' };
  if (!response.ok) throw new Error(`upstream_${response.status}`);

  const text = await response.text();
  if (text.length > MAX_UPSTREAM_JSON_BYTES) throw new Error('upstream_too_large');
  const upstream = JSON.parse(text);

  const rows = Array.isArray(upstream?.data) ? upstream.data : [];
  const match = rows.find(
    (row) =>
      row &&
      typeof row.id === 'number' &&
      Number.isSafeInteger(row.id) &&
      row.id > 0 &&
      typeof row.name === 'string' &&
      USERNAME_PATTERN.test(row.name),
  );

  if (!match) return { ok: true, payload: { found: false } };

  const displayName =
    typeof match.displayName === 'string' && match.displayName.length > 0 && match.displayName.length <= 64
      ? match.displayName
      : match.name;

  /* Synced at sign-in: the profile extras travel with the identity, so the
     account panel can show them without another round trip. */
  const profile = await loadProfile(match.id);

  return {
    ok: true,
    payload: {
      found: true,
      id: match.id,
      name: match.name,
      displayName,
      verifiedBadge: match.hasVerifiedBadge === true,
      avatarUrl: avatarPath(match.id),
      bio: profile.bio,
      created: profile.created,
    },
  };
}

async function fetchAvatarImage(startUrl, hop = 0) {
  const target = new URL(startUrl);
  if (target.protocol !== 'https:' || !allowedImageHost(target.hostname)) {
    throw new Error('image_host_rejected');
  }

  const response = await fetch(target, {
    redirect: 'manual',
    headers: { Accept: 'image/png,image/*;q=0.8', 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get('location');
    if (!location) throw new Error('image_redirect_without_location');
    if (hop >= MAX_IMAGE_HOPS) throw new Error('image_redirect_loop');
    return fetchAvatarImage(new URL(location, target).toString(), hop + 1);
  }

  if (!response.ok) throw new Error(`image_${response.status}`);

  const type = normaliseType(response.headers.get('content-type'));
  if (!ALLOWED_IMAGE_TYPES.has(type)) throw new Error('image_type_rejected');

  const buffer = await response.arrayBuffer();
  const bytes = Buffer.from(buffer);
  if (bytes.length === 0) throw new Error('image_empty');
  if (bytes.length > MAX_IMAGE_BYTES) throw new Error('image_too_large');

  return { type, bytes };
}

export async function loadAvatar(id) {
  let lastError = new Error('avatar_unavailable');

  for (const source of AVATAR_SOURCES) {
    try {
      let meta = await fetchJson(source(id));
      let first = Array.isArray(meta?.data) ? meta.data[0] : null;

      for (let attempt = 0; attempt < 3 && first && first.state === 'Pending'; attempt += 1) {
        await sleep(350);
        meta = await fetchJson(source(id));
        first = Array.isArray(meta?.data) ? meta.data[0] : null;
      }

      const imageUrl = typeof first?.imageUrl === 'string' ? first.imageUrl : '';
      if (!imageUrl) {
        lastError = new Error('avatar_missing');
        continue;
      }
      if (first?.state === 'Pending' || first?.state === 'Blocked') {
        lastError = new Error('avatar_pending');
        continue;
      }

      return await fetchAvatarImage(imageUrl);
    } catch (error) {
      lastError = error instanceof Error ? error : lastError;
    }
  }

  throw lastError;
}
