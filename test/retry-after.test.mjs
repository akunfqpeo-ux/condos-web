import test from 'node:test';
import assert from 'node:assert/strict';
import { RETRY_FALLBACK_MS, RETRY_MAX_MS, retryAfterMs } from '../src/lib/retry.ts';

test('retryAfterMs honours a plain Retry-After in seconds', () => {
  assert.equal(retryAfterMs('20'), 20_000);
  assert.equal(retryAfterMs(' 7 '), 7_000);
});

test('retryAfterMs falls back when the header is missing or empty', () => {
  assert.equal(retryAfterMs(null), RETRY_FALLBACK_MS);
  assert.equal(retryAfterMs(undefined), RETRY_FALLBACK_MS);
  assert.equal(retryAfterMs(''), RETRY_FALLBACK_MS);
  assert.equal(retryAfterMs('   '), RETRY_FALLBACK_MS);
});

test('retryAfterMs rejects non numeric and HTTP-date values', () => {
  assert.equal(retryAfterMs('Wed, 21 Oct 2015 07:28:00 GMT'), RETRY_FALLBACK_MS);
  assert.equal(retryAfterMs('abc'), RETRY_FALLBACK_MS);
  assert.equal(retryAfterMs('NaN'), RETRY_FALLBACK_MS);
  assert.equal(retryAfterMs('Infinity'), RETRY_FALLBACK_MS);
  assert.equal(retryAfterMs('1.5'), RETRY_FALLBACK_MS);
});

test('retryAfterMs refuses zero and negative delays', () => {
  assert.equal(retryAfterMs('0'), RETRY_FALLBACK_MS);
  assert.equal(retryAfterMs('-30'), RETRY_FALLBACK_MS);
});

test('retryAfterMs clamps an absurd or hostile delay', () => {
  assert.equal(retryAfterMs('999999'), RETRY_MAX_MS);
  assert.equal(retryAfterMs('86400'), RETRY_MAX_MS);
});

test('retryAfterMs clamps a hostile fallback too', () => {
  assert.equal(retryAfterMs(null, 10_000_000), RETRY_MAX_MS);
  assert.equal(retryAfterMs(null, -5), RETRY_FALLBACK_MS);
  assert.equal(retryAfterMs(null, Number.NaN), RETRY_FALLBACK_MS);
});
