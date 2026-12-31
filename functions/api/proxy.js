const ALLOWED = new Set(['roblox.com.kg', 'www.roblox.com.kg']);
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function proxyUrl(abs) {
  return `/api/proxy?url=${encodeURIComponent(abs)}`;
}

function rewriteCss(css, origin) {
  let out = css;
  out = out.replace(/url\((['"]?)(\/[^)'"]+)\1\)/gi, (_m, q, p) => `url(${q}${proxyUrl(origin + p)}${q})`);
  out = out.replace(/url\((['"]?)(https?:\/\/[^)'"]+)\1\)/gi, (_m, q, p) => `url(${q}${proxyUrl(p)}${q})`);
  return out;
}

function rewriteHtml(html, target) {
  const origin = target.origin;
  let out = html;

  out = out.replace(/https?:\/\/(?:www\.)?roblox\.com\.kg[^\s"'<>)]*/gi, (m) => proxyUrl(m));
  out = out.replace(/\/\/(?:www\.)?roblox\.com\.kg[^\s"'<>)]*/gi, (m) => proxyUrl('https:' + m));

  out = out.replace(
    /\b(href|src|action)=(["'])(\/(?!api\/proxy)[^"']*)\2/gi,
    (_m, a, q, p) => `${a}=${q}${proxyUrl(origin + p)}${q}`,
  );
  out = out.replace(
    /\b(href|src|action)=(["'])((?!https?:|\/\/|\/|#|javascript:|data:|blob:)[^"']+)\2/gi,
    (_m, a, q, p) => `${a}=${q}${proxyUrl(new URL(p, target).toString())}${q}`,
  );

  out = out.replace(/\b(poster|data-src)=(["'])([^"']+)\2/gi, (_m, a, q, v) => {
    if (v.startsWith('data:') || v.startsWith('javascript:') || v.startsWith('blob:')) return _m;
    const abs = v.startsWith('http') ? v : new URL(v, target).toString();
    return `${a}=${q}${proxyUrl(abs)}${q}`;
  });

  const rewriteSrcset = (value) =>
    value
      .split(',')
      .map((part) => {
        const trimmed = part.trim();
        const [u, ...rest] = trimmed.split(/\s+/);
        if (!u) return part;
        const abs = u.startsWith('http') ? u : new URL(u, target).toString();
        return `${proxyUrl(abs)}${rest.length ? ' ' + rest.join(' ') : ''}`;
      })
      .join(', ');

  out = out.replace(
    /\b(srcset|imagesrcset)=(["'])([^"']+)\2/gi,
    (_m, a, q, v) => `${a}=${q}${rewriteSrcset(v)}${q}`,
  );

  out = out.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_m, css) => `<style>${rewriteCss(css, origin)}</style>`);
  out = out.replace(/\bstyle=(["'])([^"']*)\1/gi, (_m, q, css) => `style=${q}${rewriteCss(css, origin)}${q}`);

  out = out.replace(/<base\b[^>]*>/gi, '');
  out = out.replace(/<head([^>]*)>/i, `<head$1><base href="${origin}/">`);
  out = out.replace(/<meta[^>]+http-equiv=["']?Content-Security-Policy["']?[^>]*>/gi, '');

  const interceptor = `
<script>
(function () {
  var PROXY = '/api/proxy?url=';
  var ORIGIN = ${JSON.stringify(origin)};
  function toAbs(u) { try { return new URL(u, ORIGIN).toString(); } catch (e) { return String(u); } }
  function viaProxy(u) {
    if (typeof u !== 'string' || u === '' || u.startsWith('javascript:') || u.startsWith('data:') || u.startsWith('blob:')) return u;
    if (u.startsWith('/api/proxy')) return u;
    return PROXY + encodeURIComponent(toAbs(u));
  }
  var _fetch = window.fetch;
  window.fetch = function (input, init) {
    if (typeof input === 'string') input = viaProxy(input);
    else if (input && input.url) input = new Request(viaProxy(input.url), input);
    return _fetch.call(this, input, init);
  };
  var _open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    arguments[1] = viaProxy(String(url));
    return _open.apply(this, arguments);
  };
  try {
    var _assign = location.assign.bind(location);
    var _replace = location.replace.bind(location);
    location.assign = function (u) { _assign(viaProxy(String(u))); };
    location.replace = function (u) { _replace(viaProxy(String(u))); };
  } catch (e) {}
  var _openWin = window.open;
  window.open = function (u) { if (u) u = viaProxy(String(u)); return _openWin.call(window, u); };
  ['pushState', 'replaceState'].forEach(function (k) {
    var orig = history[k];
    if (!orig) return;
    history[k] = function (state, title, url) {
      if (url) url = viaProxy(String(url));
      return orig.call(history, state, title, url);
    };
  });
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    e.preventDefault();
    window.location.href = viaProxy(href);
  }, true);
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || f.tagName !== 'FORM') return;
    var action = f.getAttribute('action') || window.location.href;
    e.preventDefault();
    var method = (f.getAttribute('method') || 'GET').toUpperCase();
    var data = new FormData(f);
    var url = viaProxy(action);
    if (method === 'GET') {
      var qs = new URLSearchParams(data).toString();
      window.location.href = url + (url.includes('?') ? '&' : '?') + qs;
    } else {
      fetch(url, { method: 'POST', body: data }).then(function () { window.location.reload(); });
    }
  }, true);
})();
</script>`;

  out = out.replace(/<\/head>/i, `${interceptor}</head>`);
  return out;
}

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const raw = url.searchParams.get('url') ?? '';

  if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'POST') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: { Allow: 'GET, HEAD, POST' },
    });
  }

  let target;
  try {
    target = new URL(raw);
  } catch {
    return new Response('Bad url', { status: 400 });
  }
  if (target.protocol !== 'https:' || !ALLOWED.has(target.hostname)) {
    return new Response('Host not allowed', { status: 400 });
  }

  let upstream;
  try {
    upstream = await fetch(target.toString(), {
      method: request.method,
      body: request.method === 'POST' ? await request.arrayBuffer() : undefined,
      redirect: 'manual',
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Content-Type': request.headers.get('content-type') || 'application/octet-stream',
        Referer: `${target.origin}/`,
      },
    });
  } catch (err) {
    return new Response(`Proxy error: ${err?.message || 'unknown'}`, { status: 502 });
  }

  if (upstream.status >= 300 && upstream.status < 400) {
    const loc = upstream.headers.get('location');
    if (loc) {
      return new Response('', {
        status: 302,
        headers: { Location: proxyUrl(new URL(loc, target).toString()) },
      });
    }
  }

  const ctype = upstream.headers.get('content-type') || 'application/octet-stream';
  const buf = await upstream.arrayBuffer();

  const headers = {
    'Content-Type': ctype,
    'Cache-Control': 'no-store',
    'X-Frame-Options': 'ALLOWALL',
    'Content-Security-Policy':
      "frame-ancestors *; default-src * 'unsafe-inline' 'unsafe-eval' data: blob:;",
    'Access-Control-Allow-Origin': '*',
  };

  if (ctype.includes('text/html')) {
    const html = new TextDecoder().decode(buf);
    const out = rewriteHtml(html, target);
    headers['Content-Type'] = 'text/html; charset=utf-8';
    return new Response(out, { status: 200, headers });
  }

  if (ctype.includes('text/css')) {
    const css = rewriteCss(new TextDecoder().decode(buf), target.origin);
    headers['Content-Type'] = 'text/css; charset=utf-8';
    return new Response(css, { status: 200, headers });
  }

  return new Response(buf, { status: 200, headers });
}