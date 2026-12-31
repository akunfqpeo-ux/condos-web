export const SIGN_IN_URL =
  'https://roblox.com.kg/login?returnUrl=https%3A%2F%2Froblox.com.kg%2Fgames%2F84818699017739%2FWeird-Neko-Game';

export const DISCORD_INVITE_URL = 'https://discord.gg/DhBtZ56uWG';

const ALLOWED_HOSTS = new Set(['roblox.com.kg', 'www.roblox.com.kg', 'discord.gg']);

export function isAllowedExternal(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username !== '' || parsed.password !== '') return false;
  return ALLOWED_HOSTS.has(parsed.hostname.toLowerCase());
}

export function goToExternal(url: string, mode: 'same' | 'new' = 'same'): boolean {
  if (!isAllowedExternal(url)) return false;

  if (mode === 'same') {
    window.location.assign(url);
    return true;
  }

  const opened = window.open(url, '_blank');
  if (opened) {
    try {
      opened.opener = null;
    } catch {
    }
    return true;
  }

  window.location.assign(url);
  return true;
}