const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/g;
const ZERO_WIDTH = /[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g;

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;

export function sanitizeText(input: string, maxLength: number): string {
  return input.replace(CONTROL_CHARS, '').replace(ZERO_WIDTH, '').trim().slice(0, maxLength);
}

export function sanitizeQuery(input: string, maxLength = 64): string {
  return sanitizeText(input, maxLength);
}

export type ValidationResult = { ok: true; value: string } | { ok: false; error: string };

export function normalizeUsername(input: string): string {
  return sanitizeText(input, 48).replace(/^@+/, '').trim();
}

export function validateUsername(input: string): ValidationResult {
  const value = normalizeUsername(input);
  if (value.length === 0) return { ok: false, error: 'Enter your Roblox username.' };
  if (value.length < 3) return { ok: false, error: 'Roblox usernames are at least 3 characters.' };
  if (value.length > 20) return { ok: false, error: 'Roblox usernames are at most 20 characters.' };
  if (!USERNAME_PATTERN.test(value)) {
    return { ok: false, error: 'Use only letters, numbers and underscore.' };
  }
  return { ok: true, value };
}

export function validateMessage(input: string): ValidationResult {
  const value = sanitizeText(input, 280);
  if (value.length === 0) return { ok: false, error: 'Write a message first.' };
  if (value.length > 280) return { ok: false, error: 'Messages are at most 280 characters.' };
  return { ok: true, value };
}

export function compactNumber(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '0';
  if (value < 1000) return String(Math.round(value));
  if (value < 1_000_000) return `${(value / 1000).toFixed(value < 10_000 ? 1 : 0)}k`;
  return `${(value / 1_000_000).toFixed(1)}m`;
}
