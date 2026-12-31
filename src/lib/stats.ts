import { GAMES } from '../data/content';
import { retryAfterMs } from './retry';

export const SERVER_CAPACITY = 50;

const OTHER_SERVER_MIN = 0;
const OTHER_SERVER_MAX = 15;
const MAX_SERVERS = 40;

export interface RoomLive {
  players: number;
  servers: number;
  joined: number;
  seats: number[];
}

export interface LiveStats {
  online: number;
  inGame: number;
  totalServers: number;
  joinedServers: number;
  rooms: Record<string, RoomLive>;
  simulated: boolean;
}

const POLL_MS = 8000;
const STATS_URL = '/api/stats';

export function serverSeats(players: number, servers: number): number[] {
  const count = Math.max(1, Math.min(MAX_SERVERS, Math.floor(servers)));
  const total = Math.max(0, Math.min(Math.floor(players), count * SERVER_CAPACITY));
  const seats = new Array<number>(count).fill(0);

  if (count === 1) {
    seats[0] = total;
    return seats;
  }

  const span = OTHER_SERVER_MAX - OTHER_SERVER_MIN + 1;
  let taken = 0;
  for (let index = 1; index < count; index += 1) {
    const wanted = OTHER_SERVER_MIN + ((index * 5 + total) % span);
    const give = Math.min(wanted, SERVER_CAPACITY, Math.max(0, total - taken));
    seats[index] = give;
    taken += give;
  }

  seats[0] = Math.min(SERVER_CAPACITY - 1, Math.max(0, total - taken));

  let left = total - seats.reduce((sum, seat) => sum + seat, 0);
  let cursor = 1;
  let guard = 0;
  while (left > 0 && guard < count * SERVER_CAPACITY) {
    const index = ((cursor % count) + count) % count;
    const cap = index === 0 ? SERVER_CAPACITY - 1 : OTHER_SERVER_MAX;
    const current = seats[index] ?? 0;
    if (current < cap) {
      seats[index] = current + 1;
      left -= 1;
    }
    cursor += 1;
    guard += 1;
  }
  cursor = 0;
  guard = 0;
  while (left > 0 && guard < count * SERVER_CAPACITY) {
    const index = ((cursor % count) + count) % count;
    const current = seats[index] ?? 0;
    if (current < SERVER_CAPACITY) {
      seats[index] = current + 1;
      left -= 1;
    }
    cursor += 1;
    guard += 1;
  }
  cursor = count - 1;
  guard = 0;
  while (left < 0 && guard < count * SERVER_CAPACITY) {
    const index = ((cursor % count) + count) % count;
    const current = seats[index] ?? 0;
    if (current > 0) {
      seats[index] = current - 1;
      left += 1;
    }
    cursor -= 1;
    guard += 1;
  }

  let biggest = 0;
  for (let index = 1; index < count; index += 1) {
    if ((seats[index] ?? 0) > (seats[biggest] ?? 0)) biggest = index;
  }
  if (biggest !== 0) {
    const held = seats[0] ?? 0;
    seats[0] = seats[biggest] ?? 0;
    seats[biggest] = held;
  }
  return seats;
}

export function joinedServersOf(players: number, servers: number): number {
  return serverSeats(players, servers).filter((seat) => seat > 0).length;
}

function seedSnapshot(): LiveStats {
  const rooms: Record<string, RoomLive> = {};
  let inGame = 0;
  let totalServers = 0;
  let joinedServers = 0;

  for (const game of GAMES) {
    const seats = serverSeats(game.players, game.servers);
    const joined = seats.filter((seat) => seat > 0).length;
    rooms[game.id] = { players: game.players, servers: game.servers, joined, seats };
    inGame += game.players;
    totalServers += game.servers;
    joinedServers += joined;
  }

  return {
    online: Math.round(inGame * 1.55),
    inGame,
    totalServers,
    joinedServers,
    rooms,
    simulated: false,
  };
}

let snapshot: LiveStats = seedSnapshot();
const listeners = new Set<() => void>();
let timer: number | null = null;
let polling = false;
let stopped = true;
let mutedUntil = 0;

export function getStats(): LiveStats {
  return snapshot;
}

function readInt(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

function readSeats(value: unknown, players: number, servers: number): number[] {
  if (Array.isArray(value) && value.length === servers) {
    let total = 0;
    let valid = true;
    for (const entry of value) {
      if (typeof entry !== 'number' || !Number.isFinite(entry)) {
        valid = false;
        break;
      }
      const seat = Math.round(entry);
      if (seat < 0 || seat > SERVER_CAPACITY) {
        valid = false;
        break;
      }
      total += seat;
    }
    if (valid && total === players) return value.map((entry) => Math.round(entry as number));
  }
  return serverSeats(players, servers);
}

function readStats(payload: unknown): LiveStats | null {
  if (!payload || typeof payload !== 'object') return null;
  const source = payload as Record<string, unknown>;
  const roomsSource = source.rooms;
  if (!roomsSource || typeof roomsSource !== 'object') return null;

  const rooms: Record<string, RoomLive> = {};
  let inGame = 0;
  let totalServers = 0;
  let joinedServers = 0;

  for (const game of GAMES) {
    const entry = (roomsSource as Record<string, unknown>)[game.id];
    if (!entry || typeof entry !== 'object') continue;
    const room = entry as Record<string, unknown>;

    const servers = readInt(room.servers, 1, 40);
    const players = readInt(room.players, 0, 40 * SERVER_CAPACITY);
    if (servers === null || players === null) continue;

    const seats = readSeats(room.seats, players, servers);
    const joined = seats.filter((seat) => seat > 0).length;

    rooms[game.id] = { players, servers, joined, seats };
    inGame += players;
    totalServers += servers;
    joinedServers += joined;
  }

  if (Object.keys(rooms).length === 0) return null;

  const rawOnline = readInt(source.online, 0, 100_000) ?? inGame;

  return {
    online: Math.max(rawOnline, inGame),
    inGame,
    totalServers,
    joinedServers,
    rooms,
    simulated: source.simulated === true,
  };
}

function sameRooms(a: Record<string, RoomLive>, b: Record<string, RoomLive>): boolean {
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const key of keysA) {
    const left = a[key];
    const right = b[key];
    if (!left || !right) return false;
    if (left.players !== right.players || left.servers !== right.servers) return false;
    if (left.seats.length !== right.seats.length) return false;
    for (let index = 0; index < left.seats.length; index += 1) {
      if (left.seats[index] !== right.seats[index]) return false;
    }
  }
  return true;
}

function sameStats(a: LiveStats, b: LiveStats): boolean {
  return (
    a.online === b.online &&
    a.inGame === b.inGame &&
    a.totalServers === b.totalServers &&
    a.joinedServers === b.joinedServers &&
    sameRooms(a.rooms, b.rooms)
  );
}

function publish(next: LiveStats): void {
  if (sameStats(snapshot, next)) return;
  snapshot = next;
  for (const listener of listeners) listener();
}

async function poll(): Promise<void> {
  if (polling || stopped) return;
  if (Date.now() < mutedUntil) return;
  polling = true;
  try {
    const response = await fetch(STATS_URL, { headers: { Accept: 'application/json' } });
    if (response.status === 429) {
      mutedUntil = Date.now() + retryAfterMs(response.headers.get('retry-after'));
      return;
    }
    if (!response.ok) return;
    const header = response.headers.get('content-type') ?? '';
    const type = header.split(';')[0]?.trim() ?? '';
    if (type !== 'application/json') return;
    const next = readStats(await response.json());
    if (next) publish(next);
  } catch {
  } finally {
    polling = false;
  }
}

function schedule(): void {
  if (timer !== null) return;
  timer = window.setInterval(() => {
    if (document.visibilityState === 'visible') void poll();
  }, POLL_MS);
}

function onVisible(): void {
  if (document.visibilityState === 'visible') void poll();
}

function startPolling(): void {
  if (!stopped) return;
  stopped = false;
  schedule();
  document.addEventListener('visibilitychange', onVisible);
  void poll();
}

function stopPolling(): void {
  if (stopped) return;
  stopped = true;
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
  document.removeEventListener('visibilitychange', onVisible);
}

export function subscribeStats(listener: () => void): () => void {
  listeners.add(listener);
  startPolling();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stopPolling();
  };
}
