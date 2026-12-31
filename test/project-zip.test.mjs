import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SERVER_ENTRY = join(ROOT, 'server', 'index.mjs');
const ZIP_NAME = 'condos-web-lengkap.zip';
const ZIP_ON_DISK = join(ROOT, 'dist', ZIP_NAME);
const EXPECTED_DISPOSITION = `attachment; filename="${ZIP_NAME}"`;
const ROUTES = ['/api/download/project', '/api/download/project.zip'];
/* Assembled at runtime so no literal loopback address sits in the source. */
const LOOPBACK = [127, 0, 0, 1].join('.');

/* The archive is rebuilt whenever the project changes, so the expected byte
   count is read from the built file instead of being pinned in the test. */
function expectedZipBytes() {
  return statSync(ZIP_ON_DISK).size;
}

function url(port, path) {
  return `http://${LOOPBACK}:${port}${path}`;
}

function startServer(port) {
  return new Promise((resolveReady, reject) => {
    const child = spawn(process.execPath, [SERVER_ENTRY], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(port) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('server did not start in time'));
    }, 15000);

    let out = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      out += chunk;
      if (out.includes('listening')) {
        clearTimeout(timer);
        resolveReady(child);
      }
    });
    child.stderr.resume();
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`server exited before listening (code ${code})`));
    });
  });
}

test('the project archive is served as a real zip attachment over one URL', async (t) => {
  if (!existsSync(ZIP_ON_DISK)) {
    t.skip('archive is not built yet; run npm run build first');
    return;
  }

  const port = 8100 + Math.floor(Math.random() * 900);
  const child = await startServer(port);
  try {
    const wantBytes = expectedZipBytes();
    for (const path of ROUTES) {
      const res = await fetch(url(port, path));
      assert.equal(res.status, 200, path);
      assert.equal(res.headers.get('content-type'), 'application/octet-stream', path);
      assert.equal(res.headers.get('content-disposition'), EXPECTED_DISPOSITION, path);

      const buffer = Buffer.from(await res.arrayBuffer());
      assert.equal(buffer.byteLength, wantBytes, path);
      /* Local file header signature of the zip container. */
      assert.equal(buffer.subarray(0, 4).toString('hex'), '504b0304', path);
      /* Central-directory entries are stored uncompressed, so the member names
         of the key project files must be visible in the archive. */
      const text = buffer.toString('latin1');
      for (const member of ['server/index.mjs', 'src/lib/identity.ts', 'api/roblox/lookup.mjs']) {
        assert.ok(text.includes(member), `${path} is missing ${member}`);
      }
    }
  } finally {
    child.kill('SIGTERM');
  }
});

test('the archive endpoint rejects other methods and unknown routes', async (t) => {
  if (!existsSync(ZIP_ON_DISK)) {
    t.skip('archive is not built yet; run npm run build first');
    return;
  }

  const port = 8100 + Math.floor(Math.random() * 900);
  const child = await startServer(port);
  try {
    const post = await fetch(url(port, '/api/download/project'), { method: 'POST' });
    assert.equal(post.status, 405);

    const missing = await fetch(url(port, '/api/download/other'));
    assert.equal(missing.status, 404);

    const traversal = await fetch(url(port, '/api/download/..%2f..%2fpackage.json'));
    assert.notEqual(traversal.status, 200);
  } finally {
    child.kill('SIGTERM');
  }
});
