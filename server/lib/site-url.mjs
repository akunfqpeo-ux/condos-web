const HOST_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*(?::\d{1,5})?$/i;
const BASE_PATTERN = /^\/[A-Za-z0-9._~\-/]*$/;
const MAX_HOST_LENGTH = 255;

const LOCAL_HOST =
  /^(?:localhost|0\.0\.0\.0|127\.\d{1,3}\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/;

/** An explicit public origin, e.g. https://condos.example.com. https only. */
const ORIGIN_PATTERN =
  /^https:\/\/[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*(?::\d{1,5})?$/i;

function bareHost(host) {
  return String(host ?? '').split(':')[0] ?? '';
}

/** True when the host is missing or points at the loopback/private network. */
export function isPrivateHost(host) {
  const bare = bareHost(host);
  return bare === '' || LOCAL_HOST.test(bare);
}

function cleanOrigin(raw) {
  const value = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
  return ORIGIN_PATTERN.test(value) ? value : '';
}

function firstValue(header) {
  const raw = Array.isArray(header) ? header.join(',') : typeof header === 'string' ? header : '';
  return (raw.split(',')[0] ?? '').trim().toLowerCase();
}

export function normaliseBasePath(raw) {
  if (typeof raw !== 'string') return '';
  let value = raw.trim();
  if (value === '' || value === '/') return '';
  if (!value.startsWith('/')) value = `/${value}`;
  while (value.endsWith('/')) value = value.slice(0, -1);
  if (!BASE_PATTERN.test(value)) return '';
  if (value.includes('//') || value.includes('..')) return '';
  return value;
}

export function requestHost(req) {
  const headers = req && typeof req === 'object' ? (req.headers ?? {}) : {};
  const host = firstValue(headers['x-forwarded-host']) || firstValue(headers.host);
  if (host === '' || host.length > MAX_HOST_LENGTH) return '';
  if (!HOST_PATTERN.test(host)) return '';
  if (host.includes('..')) return '';
  return host;
}

export function requestProto(req, host) {
  const headers = req && typeof req === 'object' ? (req.headers ?? {}) : {};
  const forwarded = firstValue(headers['x-forwarded-proto']);
  if (forwarded === 'http' || forwarded === 'https') return forwarded;
  const bare = String(host ?? '').split(':')[0] ?? '';
  return LOCAL_HOST.test(bare) ? 'http' : 'https';
}

export function siteUrl(req, basePath = '', fallbackOrigin = '') {
  const prefix = normaliseBasePath(basePath);
  const host = requestHost(req);
  const fallback = cleanOrigin(fallbackOrigin);

  /*
   * Some edges forward only a loopback/private Host (127.0.0.1 / 10.x). An absolute URL
   * built from that is useless to link-preview crawlers such as Discord or
   * WhatsApp, which cannot reach it, so the preview image silently disappears.
   * When we know the real public origin, use it instead.
   */
  if (host === '' || (fallback !== '' && isPrivateHost(host))) {
    if (fallback !== '') return `${fallback}${prefix}`;
    if (host === '') return prefix;
  }
  return `${requestProto(req, host)}://${host}${prefix}`;
}

export function replaceSiteUrl(html, req, basePath = '', fallbackOrigin = '') {
  if (typeof html !== 'string') return '';
  return html.replaceAll('__SITE_URL__', siteUrl(req, basePath, fallbackOrigin));
}
