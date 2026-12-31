import { loadAvatar, USER_ID_PATTERN } from '../../_lib/roblox.mjs';

function send(res, status, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(body);
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    send(res, 405, { error: 'method_not_allowed' });
    return;
  }

  const raw = String(req.query?.id ?? '');
  const id = raw.replace(/\.png$/i, '');
  if (!USER_ID_PATTERN.test(id)) {
    send(res, 400, { error: 'invalid_id' });
    return;
  }

  try {
    const image = await loadAvatar(id);
    res.statusCode = 200;
    res.setHeader('Content-Type', image.type);
    res.setHeader('Content-Length', String(image.bytes.length));
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(req.method === 'HEAD' ? undefined : image.bytes);
  } catch (error) {
    const code = error instanceof Error ? error.message : 'unknown';
    console.error('[avatar] upstream failure:', code);
    send(res, 404, { error: 'not_ready' });
  }
}
