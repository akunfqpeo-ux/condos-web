import test from 'node:test';
import assert from 'node:assert/strict';
import { loadAvatar, lookupUsername } from '../api/_lib/roblox.mjs';

/** A 1x1 PNG, so the byte assertions do not need a real upstream image. */
const PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010806000000' +
    '1f15c4890000000d49444154789c6360000000020001e221bc330000000049454e44ae426082',
  'hex',
);

const HEADSHOT_URL =
  'https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=1&size=150x150&format=Png&isCircular=false';
/** The full-body render. Nothing may ever ask Roblox for this shape again. */
const FULL_BODY_MARKER = '/v1/users/avatar?';

async function withFetch(handler, run) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
}

function thumbnailResponse(state, imageUrl) {
  return new Response(JSON.stringify({ data: [{ targetId: 1, state, imageUrl }] }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function imageResponse() {
  return new Response(PNG_BYTES, { status: 200, headers: { 'content-type': 'image/png' } });
}

test('loadAvatar only ever asks Roblox for the headshot thumbnail', async () => {
  const seen = [];
  await withFetch(
    async (url) => {
      const target = String(url);
      seen.push(target);
      if (target.startsWith('https://thumbnails.roblox.com/')) {
        return thumbnailResponse('Completed', 'https://tr.rbxcdn.com/avatar-headshot.png');
      }
      return imageResponse();
    },
    async () => {
      const image = await loadAvatar('1');
      assert.equal(image.type, 'image/png');
      assert.equal(image.bytes.length, PNG_BYTES.length);
    },
  );

  assert.ok(seen.length >= 2, 'the thumbnail metadata and the image are both fetched');
  assert.equal(seen[0], HEADSHOT_URL);
  for (const target of seen) {
    assert.ok(!target.includes(FULL_BODY_MARKER), `full body requested: ${target}`);
  }
});

test('loadAvatar fails instead of falling back to the full-body render', async () => {
  const seen = [];
  await withFetch(
    async (url) => {
      const target = String(url);
      seen.push(target);
      /* Headshot blocked by moderation: there is no headshot to serve. */
      return thumbnailResponse('Blocked', 'https://tr.rbxcdn.com/avatar-headshot.png');
    },
    async () => {
      await assert.rejects(() => loadAvatar('1'), /avatar_pending|avatar_unavailable/);
    },
  );

  for (const target of seen) {
    assert.ok(!target.includes(FULL_BODY_MARKER), `full body requested: ${target}`);
  }
});

test('loadAvatar waits out a pending headshot and then returns it', async () => {
  let call = 0;
  await withFetch(
    async (url) => {
      const target = String(url);
      if (target.startsWith('https://thumbnails.roblox.com/')) {
        call += 1;
        return call === 1
          ? thumbnailResponse('Pending', 'https://tr.rbxcdn.com/avatar-headshot.png')
          : thumbnailResponse('Completed', 'https://tr.rbxcdn.com/avatar-headshot.png');
      }
      return imageResponse();
    },
    async () => {
      const image = await loadAvatar('1');
      assert.equal(image.type, 'image/png');
    },
  );
  assert.equal(call, 2, 'the pending headshot is polled once more');
});

test('a lookup hands out the headshot avatar path, not the legacy bare path', async () => {
  await withFetch(
    async (url) => {
      const target = String(url);
      if (target === 'https://users.roblox.com/v1/usernames/users') {
        return new Response(
          JSON.stringify({
            data: [{ id: 1, name: 'Roblox', displayName: 'Roblox', hasVerifiedBadge: true }],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (target.startsWith('https://users.roblox.com/v1/users/')) {
        return new Response(JSON.stringify({ description: '', created: '2006-02-27T14:57:00Z' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      throw new Error(`unexpected upstream call: ${target}`);
    },
    async () => {
      const result = await lookupUsername('roblox');
      assert.equal(result.ok, true);
      assert.equal(result.payload.found, true);
      assert.equal(result.payload.avatarUrl, '/api/roblox/avatar/1.png');
      assert.match(result.payload.avatarUrl, /^\/api\/roblox\/avatar\/[0-9]{1,12}\.png$/);
    },
  );
});
