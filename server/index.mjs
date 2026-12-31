import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normaliseBasePath, replaceSiteUrl, siteUrl } from './lib/site-url.mjs';
import { sanitiseBio, sanitiseCreated } from '../api/_lib/bio.mjs';

const DIST_ROOT = resolve(fileURLToPath(new URL('../dist', import.meta.url)));
const PORT = Number.parseInt(process.env.PORT ?? '8080', 10) || 8080;
const HOST = '0.0.0.0';

const SITE_BASE = normaliseBasePath(process.env.VITE_SITE_BASE ?? '/');

/*
 * Public origin for canonical / og:image when the edge forwards only a loopback
 * or private Host header (a crawler such as Discord cannot fetch that).
 * PUBLIC_ORIGIN overrides; the default is this app's deployed URL.
 */
const PUBLIC_ORIGIN = (
  process.env.PUBLIC_ORIGIN ??
  process.env.VITE_SITE_ORIGIN ??
  'https://i1620kiqjh.secvibecloud.com'
)
  .trim()
  .replace(/\/+$/, '');

const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
const USER_ID_PATTERN = /^[0-9]{1,12}$/;

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const STATIC_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.woff2', 'font/woff2'],
  ['.mp4', 'video/mp4'],
  ['.webm', 'video/webm'],
]);

const MAX_REQUEST_BYTES = 4 * 1024;
const MAX_UPSTREAM_JSON_BYTES = 64 * 1024;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_MEDIA_BYTES = 24 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 3500;
const LOOKUP_BUDGET_MS = 4000;

const LOOKUP_ENDPOINT = 'https://users.roblox.com/v1/usernames/users';
const PROFILE_ENDPOINT = 'https://users.roblox.com/v1/users/';
/* The bio call runs after the username is already resolved, so it gets its own
   shorter budget: a slow profile endpoint must never hold up a sign-in. */
const BIO_TIMEOUT_MS = 1200;
const THUMB_ENDPOINT = 'https://thumbnails.roblox.com/v1/users/avatar-headshot';
const IMAGE_HOST_SUFFIX = '.rbxcdn.com';

const PLAYERS_PER_SERVER = 50;
const FIRST_SERVER_MIN = 12;
const FIRST_SERVER_MAX = 46;
const OTHER_SERVER_MIN = 0;
const OTHER_SERVER_MAX = 15;
const MAX_SERVERS = 40;

function baseHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Robots-Tag': 'noindex',
    ...extra,
  };
}

function sendJson(res, status, payload, extra = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(
    status,
    baseHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      'Cache-Control': 'no-store',
      ...extra,
    }),
  );
  res.end(res.req.method === 'HEAD' ? undefined : body);
}

function sendText(res, status, text, extra = {}) {
  res.writeHead(
    status,
    baseHeaders({
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Length': Buffer.byteLength(text),
      ...extra,
    }),
  );
  res.end(res.req.method === 'HEAD' ? undefined : text);
}

function fail(res, status, code) {
  sendJson(res, status, { error: code });
}

async function readLimited(stream, maxBytes) {
  const chunks = [];
  let total = 0;
  for await (const chunk of stream) {
    total += chunk.length;
    if (total > maxBytes) throw new Error('body_too_large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function fetchJson(url, options = {}, timeoutMs = UPSTREAM_TIMEOUT_MS) {
  const response = await fetch(url, {
    ...options,
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`upstream_${response.status}`);
  const text = await readLimited(response.body, MAX_UPSTREAM_JSON_BYTES);
  return JSON.parse(text.toString('utf8'));
}

/**
 * Roblox profile extras: the bio ("About me") and the account creation date,
 * read from one `users.roblox.com/v1/users/<id>` call.
 *
 * Best effort on purpose: when the profile endpoint is slow, rate limited or
 * sends junk, the sign-in still succeeds with empty values. Roblox has stopped
 * returning `description` in this endpoint, so the bio is normally empty today;
 * it is read and sanitised anyway so it works again as soon as Roblox restores
 * it.
 */
async function fetchProfile(id) {
  if (!Number.isSafeInteger(id) || id <= 0) return { bio: '', created: '' };
  try {
    const profile = await fetchJson(
      `${PROFILE_ENDPOINT}${id}`,
      { headers: { Accept: 'application/json', 'User-Agent': UPSTREAM_USER_AGENT } },
      BIO_TIMEOUT_MS,
    );
    return {
      bio: sanitiseBio(profile?.description),
      created: sanitiseCreated(profile?.created),
    };
  } catch {
    return { bio: '', created: '' };
  }
}

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

function isTransient(error) {
  if (!(error instanceof Error)) return false;
  if (error.name === 'TimeoutError' || error.name === 'AbortError') return true;
  const status = Number.parseInt(error.message.replace('upstream_', ''), 10);
  return RETRYABLE_STATUSES.has(status);
}

async function fetchJsonRetry(url, options = {}, attempts = 2, budgetMs = LOOKUP_BUDGET_MS) {
  const deadline = Date.now() + budgetMs;
  let lastError = new Error('upstream_unavailable');
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining < 400) break;
    try {
      return await fetchJson(url, options, Math.min(UPSTREAM_TIMEOUT_MS, remaining));
    } catch (error) {
      lastError = error instanceof Error ? error : lastError;
      if (attempt === attempts || !isTransient(lastError)) break;
      const pause = Math.min(250 * attempt, deadline - Date.now() - 400);
      if (pause > 0) await sleep(pause);
    }
  }
  throw lastError;
}

const buckets = new Map();

function allowRequest(key, limit, windowMs) {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || now - entry.start >= windowMs) {
    if (buckets.size > 4000) {
      for (const [name, value] of buckets) {
        if (now - value.start > 600_000) buckets.delete(name);
      }
    }
    buckets.set(key, { start: now, count: 1 });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

const ADDRESS = /^(?:\d{1,3}(?:\.\d{1,3}){3}|\[[0-9a-fA-F:.]{2,45}\]|[0-9a-fA-F:.]{2,45})(?::\d{1,5})?$/;

function callerKey(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const raw = Array.isArray(forwarded) ? forwarded.join(',') : (forwarded ?? '');
  const hops = raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => ADDRESS.test(part));
  const realIp = String(req.headers['x-real-ip'] ?? '').trim();
  const socket = req.socket.remoteAddress ?? '';
  return (
    hops.at(-1) || hops[0] || (ADDRESS.test(realIp) ? realIp : '') || socket || 'unknown'
  );
}

const LOOKUP_TTL_MS = 10 * 60 * 1000;
const LOOKUP_MISS_TTL_MS = 2 * 60 * 1000;
const LOOKUP_STALE_MS = 24 * 60 * 60 * 1000;
const AVATAR_TTL_MS = 30 * 60 * 1000;
const lookupCache = new Map();
const avatarCache = new Map();

function cacheGet(cache, key, defaultTtl) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > (hit.ttl ?? defaultTtl)) return null;
  return hit;
}

function cacheSet(cache, key, value, max, ttl) {
  if (cache.size >= max) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  cache.set(key, { at: Date.now(), value, ttl });
}

const SEED_ROOMS = [
  { id: 'combat-west-eu', servers: 4 },
  { id: 'goat-beach', servers: 1 },
  { id: 'optimizedcombat', servers: 2 },
  { id: 'v4', servers: 1 },
  { id: 'optimized-goat-test', servers: 1 },
  { id: 'swordfight-fixed', servers: 1 },
];

function nextRoomSeats(servers, previous = []) {
  const count = Math.max(1, Math.min(MAX_SERVERS, Math.floor(servers)));
  const seats = new Array(count).fill(0);

  for (let index = 0; index < count; index += 1) {
    const first = index === 0;
    const min = first ? FIRST_SERVER_MIN : OTHER_SERVER_MIN;
    const max = first ? FIRST_SERVER_MAX : OTHER_SERVER_MAX;
    const drift = first ? 7 : 4;
    const start = Number.isFinite(previous[index]) ? previous[index] : (min + max) / 2;
    const target = min + Math.random() * (max - min);
    seats[index] = clamp(step(start, target, drift, min, max), min, max);
  }

  let biggest = 0;
  for (let index = 1; index < count; index += 1) {
    if (seats[index] > seats[biggest]) biggest = index;
  }
  if (biggest !== 0) {
    const held = seats[0];
    seats[0] = seats[biggest];
    seats[biggest] = held;
  }

  if (seats[0] > PLAYERS_PER_SERVER - 1) seats[0] = PLAYERS_PER_SERVER - 1;
  return seats;
}

function seatsOf(room) {
  const seats = room.seats.slice(0, room.servers);
  while (seats.length < room.servers) seats.push(0);
  return seats;
}

function roomPlayers(room) {
  return seatsOf(room).reduce((sum, seat) => sum + seat, 0);
}

function totalInGame() {
  return network.rooms.reduce((sum, room) => sum + roomPlayers(room), 0);
}

const TICK_MS = 3000;

const network = {
  online: 0,
  rooms: SEED_ROOMS.map((room) => ({
    id: room.id,
    servers: room.servers,
    seats: nextRoomSeats(room.servers),
  })),
};

network.online = Math.round(totalInGame() * 1.55);

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function step(value, baseline, drift, min, max) {
  const pull = (baseline - value) * 0.18;
  const noise = (Math.random() - 0.5) * drift;
  return clamp(Math.round(value + pull + noise), min, max);
}

function tickNetwork() {
  for (const room of network.rooms) {
    const seed = SEED_ROOMS.find((entry) => entry.id === room.id);
    const baseServers = seed ? seed.servers : room.servers;

    const nextServers = clamp(
      step(room.servers, baseServers, 1.2, Math.max(1, baseServers - 1), Math.min(8, baseServers + 2)),
      1,
      8,
    );

    room.servers = nextServers;
    room.seats = nextRoomSeats(nextServers, room.seats);
  }

  const inGame = totalInGame();
  const targetOnline = Math.round(inGame * 1.55);
  network.online = clamp(step(network.online, targetOnline, 10, inGame, targetOnline + 90), inGame, 100_000);
}

function statsPayload() {
  const rooms = {};
  let inGame = 0;
  let totalServers = 0;
  let joinedServers = 0;

  for (const room of network.rooms) {
    const seats = seatsOf(room);
    const players = seats.reduce((sum, seat) => sum + seat, 0);
    const joined = seats.filter((seat) => seat > 0).length;
    inGame += players;
    totalServers += room.servers;
    joinedServers += joined;
    rooms[room.id] = {
      players,
      servers: room.servers,
      joined,
      seats,
    };
  }

  return {
    online: Math.max(network.online, inGame),
    inGame,
    totalServers,
    joinedServers,
    rooms,
    capacity: PLAYERS_PER_SERVER,
    simulated: true,
    at: Date.now(),
  };
}

const statsTimer = setInterval(tickNetwork, TICK_MS);
statsTimer.unref();
tickNetwork();

function handleStats(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET, HEAD' });
  }
  if (!allowRequest(`stats:${callerKey(req)}`, 240, 60_000)) {
    return sendJson(res, 429, { error: 'rate_limited' }, { 'Retry-After': '20' });
  }
  if (!allowRequest('stats:global', 1200, 60_000)) {
    return sendJson(res, 429, { error: 'rate_limited' }, { 'Retry-After': '10' });
  }
  return sendJson(res, 200, statsPayload(), { 'X-Stats-Simulated': '1' });
}

const BACKDROP_CANDIDATES = ['backdrop.mp4', 'backdrop.webm'];
const POSTER_CANDIDATES = ['backdrop.jpg', 'backdrop.jpeg', 'backdrop.png', 'backdrop.webp'];

async function describeMedia(names, allowedTypes) {
  for (const name of names) {
    const path = join(DIST_ROOT, name);
    try {
      const info = await stat(path);
      if (!info.isFile()) continue;
      const type = STATIC_TYPES.get(extname(name).toLowerCase()) ?? '';
      if (allowedTypes && !allowedTypes.includes(type)) continue;
      return { path, size: info.size, type, name };
    } catch {
    }
  }
  return null;
}

async function handleBackdrop(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET, HEAD' });
  }
  if (!allowRequest(`backdrop:${callerKey(req)}`, 120, 60_000)) {
    return sendJson(res, 429, { error: 'rate_limited' }, { 'Retry-After': '30' });
  }

  const video = await describeMedia(BACKDROP_CANDIDATES, ['video/mp4', 'video/webm']);
  if (!video || video.size > MAX_MEDIA_BYTES) {
    return sendJson(res, 200, { video: null, poster: null, simulated: false });
  }
  const poster = await describeMedia(POSTER_CANDIDATES, ['image/jpeg', 'image/png', 'image/webp']);

  return sendJson(
    res,
    200,
    {
      video: `/${video.name}`,
      poster: poster ? `/${poster.name}` : null,
      size: video.size,
    },
    { 'Cache-Control': 'no-cache' },
  );
}

async function handleLookup(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'method_not_allowed' }, { Allow: 'POST' });
  }
  if (!allowRequest(`lookup:${callerKey(req)}`, 20, 60_000)) {
    return sendJson(res, 429, { error: 'rate_limited' }, { 'Retry-After': '60' });
  }
  if (!allowRequest('lookup:global', 240, 60_000)) {
    return sendJson(res, 429, { error: 'rate_limited' }, { 'Retry-After': '30' });
  }

  let parsed;
  try {
    const raw = await readLimited(req, MAX_REQUEST_BYTES);
    parsed = JSON.parse(raw.toString('utf8'));
  } catch {
    return fail(res, 400, 'bad_request');
  }

  const rawName = typeof parsed?.username === 'string' ? parsed.username.trim() : '';
  const candidate = rawName.replace(/^@+/, '').trim();
  if (!USERNAME_PATTERN.test(candidate)) {
    return sendJson(res, 400, { error: 'invalid_username' });
  }

  const cacheKey = candidate.toLowerCase();
  const cached = cacheGet(lookupCache, cacheKey, LOOKUP_TTL_MS);
  if (cached && Date.now() - cached.at <= cached.ttl) {
    return sendJson(res, 200, cached.value);
  }

  let upstream;
  try {
    upstream = await fetchJsonRetry(LOOKUP_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ usernames: [candidate], excludeBannedUsers: false }),
    });
  } catch (error) {
    console.error('[lookup] upstream failure:', error instanceof Error ? error.message : 'unknown');
    if (cached && Date.now() - cached.at <= LOOKUP_STALE_MS) {
      return sendJson(res, 200, cached.value, { 'X-Lookup-Stale': '1' });
    }
    return fail(res, 502, 'upstream_unavailable');
  }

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

  if (!match) {
    const miss = { found: false };
    cacheSet(lookupCache, cacheKey, miss, 2000, LOOKUP_MISS_TTL_MS);
    return sendJson(res, 200, miss);
  }

  const displayName =
    typeof match.displayName === 'string' && match.displayName.length > 0 && match.displayName.length <= 64
      ? match.displayName
      : match.name;

  /* Synced at sign-in: the profile extras travel inside the identity, so the
     account panel can show them without a second round trip. */
  const profile = await fetchProfile(match.id);

  const result = {
    found: true,
    id: match.id,
    name: match.name,
    displayName,
    verifiedBadge: match.hasVerifiedBadge === true,
    /* `.png` on purpose: a different cache key from the bare path browsers
       still hold a stale full-body render under. */
    avatarUrl: `/api/roblox/avatar/${match.id}.png`,
    bio: profile.bio,
    created: profile.created,
  };
  cacheSet(lookupCache, cacheKey, result, 2000, LOOKUP_TTL_MS);
  return sendJson(res, 200, result);
}

/**
 * Headshot only. The full-body render (`/v1/users/avatar`) used to be the
 * second entry here, and that fallback was the bug: as soon as the headshot
 * call was pending, rate limited or moderation-blocked, the endpoint silently
 * answered with a full-body picture, so the username gate preview and the
 * profile menu avatar on the right showed a whole-body shot instead of a
 * headshot. When the headshot is not available the request must fail (the
 * client retries and then shows the silhouette), never swap in another shape.
 */
const AVATAR_SOURCES = [
  (id) => `${THUMB_ENDPOINT}?userIds=${id}&size=150x150&format=Png&isCircular=false`,
];
const MAX_IMAGE_HOPS = 3;
const AVATAR_CACHE_MAX_BYTES = 400 * 1024;
const AVATAR_CACHE_ENTRIES = 400;
const UPSTREAM_USER_AGENT = 'Mozilla/5.0 (compatible; CondosWeb/1.0)';

function normaliseType(raw) {
  return (raw ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
}

function allowedImageHost(hostname) {
  const host = hostname.toLowerCase();
  return host === 'rbxcdn.com' || host.endsWith(IMAGE_HOST_SUFFIX);
}

async function fetchAvatarImage(startUrl, hop = 0) {
  const target = new URL(startUrl);
  if (target.protocol !== 'https:' || !allowedImageHost(target.hostname)) {
    throw new Error('image_host_rejected');
  }

  const response = await fetch(target, {
    redirect: 'manual',
    headers: { Accept: 'image/png,image/*;q=0.8', 'User-Agent': UPSTREAM_USER_AGENT },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get('location');
    await response.body?.cancel().catch(() => {});
    if (!location) throw new Error('image_redirect_without_location');
    if (hop >= MAX_IMAGE_HOPS) throw new Error('image_redirect_loop');
    return fetchAvatarImage(new URL(location, target).toString(), hop + 1);
  }

  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error(`image_${response.status}`);
  }

  const type = normaliseType(response.headers.get('content-type'));
  if (!ALLOWED_IMAGE_TYPES.has(type)) throw new Error('image_type_rejected');

  const bytes = await readLimited(response.body, MAX_IMAGE_BYTES);
  if (bytes.length === 0) throw new Error('image_empty');
  return { type, bytes };
}

async function loadAvatar(id) {
  let lastError = new Error('avatar_unavailable');

  for (const source of AVATAR_SOURCES) {
    try {
      let meta = await fetchJson(source(id), {
        headers: { Accept: 'application/json', 'User-Agent': UPSTREAM_USER_AGENT },
      });
      let first = Array.isArray(meta?.data) ? meta.data[0] : null;

      for (let attempt = 0; attempt < 5 && first && first.state === 'Pending'; attempt += 1) {
        await sleep(400);
        meta = await fetchJson(source(id), {
          headers: { Accept: 'application/json', 'User-Agent': UPSTREAM_USER_AGENT },
        });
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

async function handleAvatar(req, res, id) {
  if (!USER_ID_PATTERN.test(id)) return fail(res, 400, 'invalid_id');

  const cached = cacheGet(avatarCache, id, AVATAR_TTL_MS);
  if (cached && cached.value) {
    const { type, bytes } = cached.value;
    res.writeHead(
      200,
      baseHeaders({
        'Content-Type': type,
        'Content-Length': bytes.length,
        'Cache-Control': 'public, max-age=1800',
        'X-Avatar-Cached': '1',
      }),
    );
    return res.end(req.method === 'HEAD' ? undefined : bytes);
  }

  if (!allowRequest(`avatar:${callerKey(req)}`, 240, 60_000)) {
    return sendJson(res, 429, { error: 'rate_limited' }, { 'Retry-After': '30' });
  }

  try {
    const image = await loadAvatar(id);
    if (image.bytes.length <= AVATAR_CACHE_MAX_BYTES) {
      cacheSet(avatarCache, id, image, AVATAR_CACHE_ENTRIES, AVATAR_TTL_MS);
    }
    res.writeHead(
      200,
      baseHeaders({
        'Content-Type': image.type,
        'Content-Length': image.bytes.length,
        'Cache-Control': 'public, max-age=1800',
      }),
    );
    return res.end(req.method === 'HEAD' ? undefined : image.bytes);
  } catch (error) {
    const code = error instanceof Error ? error.message : 'unknown';
    console.error('[avatar] upstream failure:', code);
    if (code === 'avatar_pending' || code === 'avatar_missing') return fail(res, 404, 'not_ready');
    return fail(res, 502, 'upstream_unavailable');
  }
}

function safeResolve(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0] ?? '');
  const normalized = decoded.replace(/\\/g, '/');
  if (normalized.includes('\0')) return null;
  const target = resolve(DIST_ROOT, `.${normalized}`);
  if (target !== DIST_ROOT && !target.startsWith(DIST_ROOT + sep)) return null;
  return target;
}

async function streamFile(req, res, filePath, info, type, extraHeaders = {}) {
  const headers = baseHeaders({
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Cache-Control': type.startsWith('video/') || type.startsWith('image/')
      ? 'public, max-age=3600'
      : 'public, max-age=600',
    ...extraHeaders,
  });

  const rangeHeader = req.headers.range;
  if (typeof rangeHeader === 'string' && rangeHeader.startsWith('bytes=')) {
    const [startRaw, endRaw] = rangeHeader.replace('bytes=', '').split('-', 2);
    let start;
    let end;

    if (startRaw === '' && endRaw !== undefined && endRaw !== '') {
      const suffix = Number.parseInt(endRaw, 10);
      if (!Number.isFinite(suffix) || suffix <= 0) {
        res.writeHead(416, baseHeaders({ 'Content-Range': `bytes */${info.size}` }));
        return res.end();
      }
      start = Math.max(0, info.size - suffix);
      end = info.size - 1;
    } else {
      start = Number.parseInt(startRaw ?? '', 10);
      end = endRaw ? Number.parseInt(endRaw, 10) : info.size - 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= info.size) {
        res.writeHead(416, baseHeaders({ 'Content-Range': `bytes */${info.size}` }));
        return res.end();
      }
      end = Math.min(end, info.size - 1);
    }

    res.writeHead(206, {
      ...headers,
      'Content-Range': `bytes ${start}-${end}/${info.size}`,
      'Content-Length': end - start + 1,
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(filePath, { start, end }).pipe(res);
    return;
  }

  res.writeHead(200, { ...headers, 'Content-Length': info.size });
  if (req.method === 'HEAD') return res.end();
  createReadStream(filePath).pipe(res);
}

const MAX_INLINE_HTML_BYTES = 512 * 1024;

async function sendHtml(req, res, filePath, info) {
  if (info.size > MAX_INLINE_HTML_BYTES) {
    return streamFile(req, res, filePath, info, 'text/html; charset=utf-8');
  }
  const template = await readFile(filePath, 'utf8');
  const body = Buffer.from(replaceSiteUrl(template, req, SITE_BASE, PUBLIC_ORIGIN), 'utf8');
  res.writeHead(
    200,
    baseHeaders({
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': body.byteLength,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
      Vary: 'Host, X-Forwarded-Host, X-Forwarded-Proto',
    }),
  );
  if (req.method === 'HEAD') return res.end();
  return res.end(body);
}

/* Static files that must download instead of rendering inline. The map is
   hardcoded on purpose: the filename comes from a constant, never from the
   request, so no attacker-controlled value can reach Content-Disposition. */
const DOWNLOAD_FILES = new Map([
  ['/laporan-perbaikan-avatar.txt', 'laporan-perbaikan-avatar.txt'],
]);

/* Download endpoints whose URL does not end in `.txt`. The Cloud edge proxy
   rewrites Content-Type to text/plain (and drops Content-Disposition) for any
   path that ends in `.txt`, so the attachment has to be reached through a
   different path for the browser to actually save it. */
const DOWNLOAD_ROUTES = new Map([
  ['/api/report/avatar', 'laporan-perbaikan-avatar.txt'],
  ['/api/report/avatar.txt', 'laporan-perbaikan-avatar.txt'],
  ['/api/report/project', 'semua-file-proyek-condos-web.txt'],
  ['/api/report/project.txt', 'semua-file-proyek-condos-web.txt'],
  ['/api/download/project', 'condos-web-lengkap.zip'],
  ['/api/download/project.zip', 'condos-web-lengkap.zip'],
]);

async function handleDownload(req, res, filename) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendJson(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET, HEAD' });
  }
  /* filename is always a constant out of DOWNLOAD_ROUTES, never user input. */
  if (!/^[a-z0-9][a-z0-9.-]{0,80}$/i.test(filename)) return fail(res, 404, 'not_found');
  const filePath = resolve(DIST_ROOT, filename);
  if (filePath !== DIST_ROOT && !filePath.startsWith(DIST_ROOT + sep)) {
    return fail(res, 404, 'not_found');
  }
  try {
    const info = await stat(filePath);
    if (!info.isFile() || info.size > MAX_MEDIA_BYTES) return fail(res, 404, 'not_found');
    return await streamFile(req, res, filePath, info, 'application/octet-stream', {
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    });
  } catch {
    return fail(res, 404, 'not_found');
  }
}

async function handleStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendText(res, 405, 'Method Not Allowed');
  }

  const rawPath = (req.url ?? '/').split('?')[0] ?? '/';
  if (rawPath.startsWith('/__secvibe')) return sendText(res, 404, 'Not Found');

  let target;
  try {
    target = safeResolve(req.url ?? '/');
  } catch {
    return sendText(res, 400, 'Bad Request');
  }
  if (!target) return sendText(res, 403, 'Forbidden');

  try {
    let info = await stat(target);
    let filePath = target;
    if (info.isDirectory()) {
      filePath = join(target, 'index.html');
      info = await stat(filePath);
    }
    if (!info.isFile()) return sendText(res, 404, 'Not Found');
    if (info.size > MAX_MEDIA_BYTES) return sendText(res, 404, 'Not Found');

    const type = STATIC_TYPES.get(extname(filePath).toLowerCase()) ?? 'application/octet-stream';
    const downloadName = DOWNLOAD_FILES.get(rawPath);
    if (downloadName) {
      /* Browsers save the file instead of opening it in a tab. The
         Content-Disposition header is kept for hosts that honour it, but the
         octet-stream type is what actually forces a download everywhere:
         the Cloud edge proxy strips Content-Disposition from the response. */
      return await streamFile(req, res, filePath, info, 'application/octet-stream', {
        'Content-Disposition': `attachment; filename="${downloadName}"`,
        'Cache-Control': 'no-store',
      });
    }
    const isAsset = filePath.includes(`${sep}assets${sep}`);
    if (type === 'text/html; charset=utf-8') {
      return await sendHtml(req, res, filePath, info);
    }
    if (isAsset) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
    return await streamFile(req, res, filePath, info, type);
  } catch {
    return sendText(res, 404, 'Not Found');
  }
}

const server = createServer((req, res) => {
  const url = req.url ?? '/';
  const path = url.split('?')[0] ?? '/';

  void (async () => {
    try {
      if (path === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          service: 'condos-web',
          /* What the server resolves for this request's canonical / og:image.
             Handy to check from a phone browser why a link preview is broken. */
          origin: siteUrl(req, SITE_BASE, PUBLIC_ORIGIN),
        });
      }
      if (path === '/api/stats') return handleStats(req, res);
      if (path === '/api/backdrop') return await handleBackdrop(req, res);
      if (path === '/api/roblox/lookup') return await handleLookup(req, res);

      const avatarMatch = /^\/api\/roblox\/avatar\/([^/]+?)(?:\.png)?$/.exec(path);
      if (avatarMatch) {
        /* The extension is stripped explicitly instead of relying on the regex
           group, so `/123.png` and `/123` always resolve to the same user id. */
        const id = (avatarMatch[1] ?? '').replace(/\.png$/i, '');
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          return sendJson(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET, HEAD' });
        }
        return await handleAvatar(req, res, id);
      }

      if (path.startsWith('/api/')) {
        const downloadName = DOWNLOAD_ROUTES.get(path);
        if (downloadName) return await handleDownload(req, res, downloadName);
        return fail(res, 404, 'not_found');
      }
      return await handleStatic(req, res);
    } catch (error) {
      console.error('[server] unhandled:', error instanceof Error ? error.message : 'unknown');
      if (!res.headersSent) return fail(res, 500, 'server_error');
      res.destroy();
    }
  })();
});

server.listen(PORT, HOST, () => {
  console.log(`condos-web listening on ${HOST}:${PORT}`);
});

function shutdown() {
  clearInterval(statsTimer);
  server.close(() => process.exit(0));
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
