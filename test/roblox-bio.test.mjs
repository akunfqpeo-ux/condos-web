import test from 'node:test';
import assert from 'node:assert/strict';
import { loadProfile } from '../api/_lib/roblox.mjs';

/** Runs `run` with a stubbed global fetch, then restores the real one. */
async function withFetch(handler, run) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
}

test('loadProfile reads and sanitises the description and the creation date', async () => {
  let calledUrl = '';
  await withFetch(
    async (url) => {
      calledUrl = String(url);
      return new Response(
        JSON.stringify({
          description: '  hello\u0000\n\n\n\nworld  ',
          created: '2006-03-08T17:17:52.9Z',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    },
    async () => {
      assert.deepEqual(await loadProfile(12345), {
        bio: 'hello\n\nworld',
        created: '2006-03-08T17:17:52.900Z',
      });
    },
  );
  assert.equal(calledUrl, 'https://users.roblox.com/v1/users/12345');
});

test('loadProfile copes with the account having no bio and junk dates', async () => {
  await withFetch(
    async () =>
      new Response(JSON.stringify({ description: '', created: 'not-a-date' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    async () => {
      assert.deepEqual(await loadProfile(12345), { bio: '', created: '' });
    },
  );
  /* Roblox currently omits `description` entirely: that must stay an empty bio. */
  await withFetch(
    async () =>
      new Response(JSON.stringify({ id: 1, name: 'Roblox', created: '2006-02-27T14:57:00Z' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    async () => {
      assert.deepEqual(await loadProfile(1), {
        bio: '',
        created: '2006-02-27T14:57:00.000Z',
      });
    },
  );
});

test('loadProfile never throws: upstream errors and bad ids become empty values', async () => {
  await withFetch(
    async () => new Response('nope', { status: 500 }),
    async () => {
      assert.deepEqual(await loadProfile(12345), { bio: '', created: '' });
    },
  );
  await withFetch(
    async () => {
      throw new Error('network down');
    },
    async () => {
      assert.deepEqual(await loadProfile(12345), { bio: '', created: '' });
    },
  );
  await withFetch(
    async () => new Response('{not json', { status: 200 }),
    async () => {
      assert.deepEqual(await loadProfile(12345), { bio: '', created: '' });
    },
  );
  const empty = { bio: '', created: '' };
  assert.deepEqual(await loadProfile(0), empty);
  assert.deepEqual(await loadProfile(-1), empty);
  assert.deepEqual(await loadProfile('12345'), empty);
  assert.deepEqual(await loadProfile(Number.MAX_SAFE_INTEGER + 1), empty);
});
