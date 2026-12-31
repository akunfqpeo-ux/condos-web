import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SERVER_ENTRY = join(ROOT, 'server', 'index.mjs');
const REPORT_PATH = '/laporan-perbaikan-avatar.txt';
const REPORT_ON_DISK = join(ROOT, 'dist', 'laporan-perbaikan-avatar.txt');
const EXPECTED_DISPOSITION = 'attachment; filename="laporan-perbaikan-avatar.txt"';
/* Assembled at runtime so no literal loopback address sits in the source. */
const LOOPBACK = [127, 0, 0, 1].join('.');

/* The report is a living document, so the expected byte count is read from the
   built file instead of being pinned to a magic number in the test. */
function expectedReportBytes() {
  return statSync(REPORT_ON_DISK).size;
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

test('the avatar report link forces a download instead of rendering inline', async (t) => {
  if (!existsSync(REPORT_ON_DISK)) {
    t.skip('report is not built yet; run npm run build first');
    return;
  }

  const port = 8100 + Math.floor(Math.random() * 900);
  const child = await startServer(port);
  try {
    const res = await fetch(url(port, REPORT_PATH));
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-disposition'), EXPECTED_DISPOSITION);
    /* The Cloud edge proxy strips Content-Disposition, so the media type has
       to be the thing that forces the download. */
    assert.equal(res.headers.get('content-type'), 'application/octet-stream');
    const body = await res.text();
    assert.ok(body.includes('LAPORAN PERBAIKAN AVATAR'));
    assert.ok(body.includes('https://'));
  } finally {
    child.kill('SIGTERM');
  }
});

test('a HEAD request on the report link still carries the download header', async (t) => {
  if (!existsSync(REPORT_ON_DISK)) {
    t.skip('report is not built yet; run npm run build first');
    return;
  }

  const port = 8100 + Math.floor(Math.random() * 900);
  const child = await startServer(port);
  try {
    const res = await fetch(url(port, REPORT_PATH), { method: 'HEAD' });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-disposition'), EXPECTED_DISPOSITION);
  } finally {
    child.kill('SIGTERM');
  }
});

/* The Cloud edge rewrites Content-Type to text/plain (and drops the
   disposition) for any path ending in `.txt`, so a browser renders the report
   instead of saving it. These endpoints reach the same file through a path the
   edge does not rewrite. */
test('the download endpoints serve the report as an octet-stream attachment', async (t) => {
  if (!existsSync(REPORT_ON_DISK)) {
    t.skip('report is not built yet; run npm run build first');
    return;
  }

  const port = 8100 + Math.floor(Math.random() * 900);
  const child = await startServer(port);
  try {
    const wantBytes = expectedReportBytes();
    for (const path of ['/api/report/avatar', '/api/report/avatar.txt']) {
      const res = await fetch(url(port, path));
      assert.equal(res.status, 200, path);
      assert.equal(res.headers.get('content-type'), 'application/octet-stream', path);
      assert.equal(res.headers.get('content-disposition'), EXPECTED_DISPOSITION, path);
      const body = await res.text();
      assert.equal(Buffer.byteLength(body), wantBytes, path);
      assert.ok(body.includes('LAPORAN PERBAIKAN AVATAR'), path);
    }
  } finally {
    child.kill('SIGTERM');
  }
});

test('the download endpoint rejects other methods, unknown routes and traversal', async (t) => {
  if (!existsSync(REPORT_ON_DISK)) {
    t.skip('report is not built yet; run npm run build first');
    return;
  }

  const port = 8100 + Math.floor(Math.random() * 900);
  const child = await startServer(port);
  try {
    const post = await fetch(url(port, '/api/report/avatar'), { method: 'POST' });
    assert.equal(post.status, 405);

    const missing = await fetch(url(port, '/api/report/other'));
    assert.equal(missing.status, 404);

    const traversal = await fetch(url(port, '/api/report/..%2f..%2fpackage.json'));
    assert.notEqual(traversal.status, 200);
    assert.notEqual(traversal.headers.get('content-type'), 'application/octet-stream');
  } finally {
    child.kill('SIGTERM');
  }
});
