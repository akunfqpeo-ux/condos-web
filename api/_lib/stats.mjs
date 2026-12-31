export const PLAYERS_PER_SERVER = 50;

const ROOMS = [
  { id: 'combat-west-eu', servers: 4 },
  { id: 'goat-beach', servers: 1 },
  { id: 'optimizedcombat', servers: 2 },
  { id: 'v4', servers: 1 },
  { id: 'optimized-goat-test', servers: 1 },
  { id: 'swordfight-fixed', servers: 1 },
];

const MAX_SERVERS = 8;
const FIRST_MIN = 12;
const FIRST_SPAN = 34;
const OTHER_MAX = 15;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function sample(key) {
  const x = Math.sin(key * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function noise(t, seed) {
  const whole = Math.floor(t);
  const frac = t - whole;
  const eased = frac * frac * (3 - 2 * frac);
  const a = sample(whole + seed);
  const b = sample(whole + 1 + seed);
  return a + (b - a) * eased;
}

function busiestFirst(seats) {
  let best = 0;
  for (let index = 1; index < seats.length; index += 1) {
    if (seats[index] > seats[best]) best = index;
  }
  if (best !== 0) {
    const held = seats[0];
    seats[0] = seats[best];
    seats[best] = held;
  }
  return seats;
}

function seatsFor(seed, servers, seconds) {
  const seats = new Array(servers).fill(0);
  for (let index = 1; index < servers; index += 1) {
    seats[index] = Math.round(noise(seconds / 70, seed + index * 13.7) * OTHER_MAX);
  }
  seats[0] = clamp(FIRST_MIN + Math.round(noise(seconds / 90, seed + 0.5) * FIRST_SPAN), FIRST_MIN, PLAYERS_PER_SERVER - 1);
  return busiestFirst(seats);
}

export function statsAt(now = Date.now()) {
  const seconds = now / 1000;
  const rooms = {};
  let inGame = 0;
  let totalServers = 0;
  let joinedServers = 0;

  ROOMS.forEach((room, index) => {
    const seed = (index + 1) * 41.7;
    const drift = noise(seconds / 300, seed + 7.25);
    const servers = clamp(room.servers + Math.round((drift - 0.5) * 3), 1, MAX_SERVERS);
    const seats = seatsFor(seed, servers, seconds);
    const players = seats.reduce((sum, seat) => sum + seat, 0);
    const joined = seats.filter((seat) => seat > 0).length;

    inGame += players;
    totalServers += servers;
    joinedServers += joined;
    rooms[room.id] = { players, servers, joined, seats };
  });

  return {
    online: Math.round(inGame * 1.55),
    inGame,
    totalServers,
    joinedServers,
    rooms,
    capacity: PLAYERS_PER_SERVER,
    simulated: true,
    at: now,
  };
}
