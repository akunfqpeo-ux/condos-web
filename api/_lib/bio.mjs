/**
 * Roblox "About me" (bio) helpers, shared by the Vercel functions and the Node
 * server so both deployments clean the text exactly the same way.
 *
 * A bio is untrusted text: whoever owns the Roblox account typed it, so it can
 * carry control characters, zero-width filler, huge runs of blank lines or
 * thousands of characters. Everything leaving this module is plain, bounded
 * text. The UI renders it as a text node (React escaping), never as HTML.
 */

/** Hard cap for the text we keep, so one bio can never blow up the layout. */
export const BIO_MAX_LENGTH = 280;

/* C0/C1 control characters, except tab (\t) and newline (\n). */
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
/* Zero-width and bidi control characters: invisible, only break rendering. */
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;

function clampText(text, max) {
  if (text.length <= max) return text;
  let cut = text.slice(0, max);
  const lastCode = cut.charCodeAt(cut.length - 1);
  /* Never end on a dangling high surrogate: that would emit a broken emoji. */
  if (lastCode >= 0xd800 && lastCode <= 0xdbff) cut = cut.slice(0, -1);
  const breakAt = cut.lastIndexOf(' ');
  const base = breakAt > max - 40 ? cut.slice(0, breakAt) : cut;
  return `${base.trimEnd()}…`;
}

/**
 * Roblox account creation date, as an ISO-8601 UTC string, or '' when the
 * upstream value is missing, malformed or outside a sane range.
 *
 * Roblox no longer publishes the bio ("About me") in its public user API, but
 * the very same profile call still returns `created`, so the account panel
 * keeps showing data that really is synced from the account.
 */
export function sanitiseCreated(raw) {
  if (typeof raw !== 'string') return '';
  const value = raw.trim();
  if (value === '' || value.length > 40) return '';
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return '';
  const date = new Date(time);
  const year = date.getUTCFullYear();
  /* Roblox launched in 2006; anything outside this window is noise. */
  if (year < 2004 || year > 2100) return '';
  return date.toISOString();
}

/**
 * Turns any upstream value into safe, display-ready bio text.
 * Missing or non-string input becomes an empty string.
 */
export function sanitiseBio(raw) {
  if (typeof raw !== 'string') return '';
  let text = raw.replace(/\r\n?/g, '\n');
  text = text.replace(CONTROL_CHARS, '').replace(INVISIBLE, '');
  /* Collapse runs of spaces/tabs, but keep the author's line breaks. */
  text = text.replace(/[^\S\n]+/g, ' ');
  text = text.replace(/ *\n */g, '\n');
  /* At most one blank line in a row. */
  text = text.replace(/\n{3,}/g, '\n\n');
  return clampText(text.trim(), BIO_MAX_LENGTH);
}
