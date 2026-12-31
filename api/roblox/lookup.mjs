import { lookupUsername } from '../_lib/roblox.mjs';

function send(res, status, payload, extra = {}) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [key, value] of Object.entries(extra)) res.setHeader(key, value);
  res.end(body);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    send(res, 405, { error: 'method_not_allowed' });
    return;
  }

  let payload = req.body;
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload || '{}');
    } catch {
      send(res, 400, { error: 'bad_request' });
      return;
    }
  }
  if (!payload || typeof payload !== 'object') payload = {};

  try {
    const result = await lookupUsername(payload.username);
    if (!result.ok) {
      const extra = result.code === 'rate_limited' ? { 'Retry-After': '20' } : {};
      send(res, result.status, { error: result.code }, extra);
      return;
    }
    send(res, 200, result.payload);
  } catch (error) {
    console.error('[lookup] upstream failure:', error instanceof Error ? error.message : 'unknown');
    send(res, 502, { error: 'upstream_unavailable' });
  }
}
