export type Category = 'Action' | 'Hangout';

export type GameArt = 'shield' | 'goat' | 'wing' | 'sword' | 'gun';

export interface Game {
  id: string;
  title: string;
  blurb: string;
  category: Category;
  players: number;
  servers: number;
  art: GameArt;
  /** Optional prefix shown in front of every server number inside the server list. */
  serverLabel?: string;
}

export const CATEGORIES: readonly ('All' | Category)[] = ['All', 'Action', 'Hangout'];

export const GAMES: readonly Game[] = [
  {
    id: 'combat-west-eu',
    title: 'combat (West EU)',
    blurb: 'Fast lane brawls on the West EU servers. Pick a side and hold the middle.',
    category: 'Action',
    players: 54,
    servers: 4,
    art: 'shield',
  },
  {
    id: 'goat-beach',
    title: 'Goat beach (UPDATE)',
    blurb: 'A sunny hangout beach with new props from the update. Bring friends.',
    category: 'Hangout',
    players: 27,
    servers: 1,
    art: 'goat',
  },
  {
    id: 'optimizedcombat',
    title: 'OPTIMIZEDCOMBAT',
    blurb: 'Lightweight combat room tuned for lower-end phones and slower links.',
    category: 'Action',
    players: 36,
    servers: 2,
    art: 'shield',
  },
  {
    id: 'v4',
    title: 'v4',
    blurb: 'Private hangout den on build v4. Quiet room, shared music, no timer.',
    category: 'Hangout',
    players: 26,
    servers: 1,
    art: 'wing',
  },
  {
    id: 'optimized-goat-test',
    title: 'Dahood test',
    blurb: 'Dahood test build: fast pistol rounds on the test map. Quick restarts, no teams.',
    category: 'Action',
    players: 24,
    servers: 1,
    art: 'gun',
    serverLabel: 'Dahood Server',
  },
  {
    id: 'swordfight-fixed',
    title: 'swordfight (FIXED)',
    blurb: 'Duel room with the hit detection fixed. Best of five, no teams.',
    category: 'Action',
    players: 30,
    servers: 1,
    art: 'sword',
  },
];

export interface FeatureCard {
  id: string;
  title: string;
  body: string;
  art: 'browser' | 'talk' | 'collect';
}

export const FEATURES: readonly FeatureCard[] = [
  {
    id: 'feat-browser',
    title: 'Choose your server',
    body: 'No download. Pick a Condo Game and you are in, with your own avatar.',
    art: 'browser',
  },
  {
    id: 'feat-talk',
    title: 'Talk to people',
    body: 'A public chat, private messages, and group chats of up to fifty.',
    art: 'talk',
  },
  {
    id: 'feat-collect',
    title: 'Collect and show off',
    body: 'Frames, name styles, effects and more, earned by playing.',
    art: 'collect',
  },
];

export interface ActivityItem {
  id: string;
  name: string;
  verb: string;
  detail: string;
  rank: 'Bronze' | 'Silver' | 'Gold';
}

export const ACTIVITY: readonly ActivityItem[] = [
  { id: 'a1', name: 'someone1200', verb: 'reached', detail: 'Silver', rank: 'Silver' },
  { id: 'a2', name: 'Kiyra', verb: 'reached', detail: 'Gold', rank: 'Gold' },
  { id: 'a3', name: 'Pitch', verb: 'earned', detail: 'Game On V', rank: 'Gold' },
  { id: 'a4', name: 'Toma', verb: 'joined', detail: 'v4', rank: 'Bronze' },
  { id: 'a5', name: 'Nadia', verb: 'reached', detail: 'Silver', rank: 'Silver' },
  { id: 'a6', name: 'Rafi', verb: 'joined', detail: 'Goat beach (UPDATE)', rank: 'Bronze' },
];

export interface ChatMessage {
  id: string;
  author: string;
  text: string;
  time: string;
  self?: boolean;
}

export const CHAT_ROOMS = ['Lobby', 'combat (West EU)', 'v4', 'Help desk'] as const;
export type ChatRoom = (typeof CHAT_ROOMS)[number];

export const SEED_CHAT: Record<ChatRoom, ChatMessage[]> = {
  Lobby: [
    { id: 'c1', author: 'Mira', text: 'Anyone up for combat (West EU)? Server 3 has room.', time: '20:38' },
    { id: 'c2', author: 'Toma', text: 'Give me two minutes, finishing a round on v4.', time: '20:39' },
    { id: 'c3', author: 'Nadia', text: 'I can fill the spot. Which side?', time: '20:39' },
  ],
  'combat (West EU)': [
    { id: 'c4', author: 'Rafi', text: 'West EU rooms are filling up fast tonight.', time: '20:31' },
    { id: 'c5', author: 'Yuki', text: 'OPTIMIZEDCOMBAT runs smoother on my phone.', time: '20:33' },
  ],
  v4: [
    { id: 'c6', author: 'Toma', text: 'The playlist in v4 is better than last week.', time: '20:20' },
    { id: 'c7', author: 'Mira', text: 'Agreed. Room is quiet tonight.', time: '20:22' },
  ],
  'Help desk': [
    { id: 'c8', author: 'Support', text: 'Report a bug or a player here. A moderator reads every message.', time: '19:55' },
  ],
};

export interface Conversation {
  id: string;
  name: string;
  preview: string;
  time: string;
  unread: number;
}

export const CONVERSATIONS: readonly Conversation[] = [
  { id: 'm1', name: 'Mira', preview: 'Server 3 still has one slot in combat (West EU).', time: '20:41', unread: 2 },
  { id: 'm2', name: 'Toma', preview: 'That goat beach shortcut actually works.', time: '20:12', unread: 0 },
  { id: 'm3', name: 'Condos Team', preview: 'Update 1.9 is live: new rooms and faster matchmaking.', time: '18:04', unread: 1 },
  { id: 'm4', name: 'Nadia', preview: 'gg, rematch tomorrow?', time: 'Yesterday', unread: 0 },
];

export interface Announcement {
  version: string;
  date: string;
  title: string;
  lines: readonly string[];
}

export const ANNOUNCEMENT: Announcement = {
  version: '1.9',
  date: '25 Dec 2026',
  title: 'Update 1.9 is live',
  lines: [
    'New rooms are listed on the home page, and matchmaking now fills a server in under five seconds.',
    'Chat and direct messages require a Roblox account from this update on.',
    'The mobile layout got lighter: fewer blur layers and a faster first paint on older phones.',
  ],
};

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

export const FAQ: readonly FaqEntry[] = [
  {
    id: 'f1',
    question: 'What is a condo game?',
    answer:
      'A condo game is a social hangout game set in a shared space. You pick an avatar, join a live server and hang out, roleplay and play with other people. Every Condo Game here runs in your browser.',
  },
  {
    id: 'f2',
    question: 'Is it free, and do I need to download anything?',
    answer:
      'It is free, and there is nothing to install. Open a Condo Game in your browser on a computer, tablet or phone and you are in.',
  },
  {
    id: 'f3',
    question: 'What is a web condo?',
    answer:
      'A web condo is a condo game that runs right in your web browser instead of in a separate app. Open the link, pick an avatar and you are inside with other players in seconds.',
  },
  {
    id: 'f4',
    question: 'How do I join a condo server?',
    answer:
      'Open the Condo Games page, pick a game and press Play. Then choose a username and an avatar. Log in with Roblox to keep your avatar, friends and progress.',
  },
  {
    id: 'f5',
    question: 'Can I play on my phone?',
    answer:
      'Yes. Condo Games run in the browser on phones, tablets and computers, so you can play wherever you have a connection.',
  },
  {
    id: 'f6',
    question: 'Is this like a Roblox condo?',
    answer:
      'Condos is an independent web condo project. It is not connected to, endorsed by or sponsored by any other company, and it runs in your browser.',
  },
];
