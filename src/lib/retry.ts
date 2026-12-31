export const RETRY_FALLBACK_MS = 20_000;
export const RETRY_MAX_MS = 120_000;

export function retryAfterMs(
  header: string | null | undefined,
  fallback: number = RETRY_FALLBACK_MS,
): number {
  const safeFallback = Number.isFinite(fallback) && fallback > 0 ? fallback : RETRY_FALLBACK_MS;
  const raw = (header ?? '').trim();
  const seconds = /^\d{1,6}$/.test(raw) ? Number(raw) : 0;
  const wanted = seconds > 0 ? seconds * 1000 : safeFallback;
  return Math.min(wanted, RETRY_MAX_MS);
}
