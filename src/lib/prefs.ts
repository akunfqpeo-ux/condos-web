export interface Prefs {
  sound: boolean;
  theme: 'dark' | 'light';
  reduceMotion: boolean;
}

const STORAGE_KEY = 'condos-prefs-v1';

const DEFAULTS: Prefs = { sound: true, theme: 'dark', reduceMotion: false };

let memory: Prefs | null = null;

export function loadPrefs(): Prefs {
  if (memory) return memory;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const source = parsed as Partial<Record<keyof Prefs, unknown>>;
        const value: Prefs = {
          sound: typeof source.sound === 'boolean' ? source.sound : DEFAULTS.sound,
          theme: source.theme === 'light' ? 'light' : 'dark',
          reduceMotion: source.reduceMotion === true,
        };
        memory = value;
        return value;
      }
    }
  } catch {
  }
  memory = DEFAULTS;
  return DEFAULTS;
}

export function savePrefs(prefs: Prefs): void {
  memory = prefs;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
  }
}

export function applyPrefs(prefs: Prefs): void {
  const root = document.documentElement;
  root.classList.toggle('light', prefs.theme === 'light');
  if (prefs.reduceMotion) root.dataset.reduceMotion = 'true';
  else delete root.dataset.reduceMotion;
}
