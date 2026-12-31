const ALLOWED_EXACT = new Set(['roblox.com.kg', 'www.roblox.com.kg']);
const ALLOWED_SUFFIX = ['.rbxcdn.com', 'rbxcdn.com'];
const UPSTREAM = (process.env.UPSTREAM_PROXY_URL ?? '').trim().replace(/\/+$/, '');

function hostAllowed(hostname) {
  const h = hostname.toLowerCase();
  if (ALLOWED_EXACT.has(h)) return true;
  return ALLOWED_SUFFIX.some((s) => h === s.replace(/^\./, '') || h.endsWith(s));
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function send(res, status, body, headers = {}) {
  res.statusCode = status;
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(body);
}

function proxyUrl(absUrl) {
  return `/api/proxy?url=${encodeURIComponent(absUrl)}`;
}

function rewriteCss(css, origin) {
  let out = css;
  out = out.replace(/url\((['"]?)(\/[^)'"]+)\1\)/gi, (_m, q, p) => `url(${q}${proxyUrl(origin + p)}${q})`);
  out = out.replace(/url\((['"]?)(https?:\/\/[^)'"]+)\1\)/gi, (_m, q, p) => `url(${q}${proxyUrl(p)}${q})`);
  out = out.replace(/@import\s+(['"])(\/[^'"]+)\1/gi, (_m, q, p) => `@import ${q}${proxyUrl(origin + p)}${q}`);
  out = out.replace(/@import\s+(['"])(https?:\/\/[^'"]+)\1/gi, (_m, q, p) => `@import ${q}${proxyUrl(p)}${q}`);
  return out;
}

function rewriteHtml(html, target) {
  const origin = target.origin;
  let out = html;

  out = out.replace(/https?:\/\/(?:www\.)?roblox\.com\.kg[^\s"'<>)]*/gi, (m) => proxyUrl(m));
  out = out.replace(/https?:\/\/[a-z0-9.-]*rbxcdn\.com[^\s"'<>)]*/gi, (m) => proxyUrl(m));
  out = out.replace(/\/\/(?:www\.)?roblox\.com\.kg[^\s"'<>)]*/gi, (m) => proxyUrl('https:' + m));
  out = out.replace(/\/\/[a-z0-9.-]*rbxcdn\.com[^\s"'<>)]*/gi, (m) => proxyUrl('https:' + m));

  out = out.replace(
    /\b(href|src|action)=(["'])(\/(?!api\/proxy)[^"']*)\2/gi,
    (_m, a, q, p) => `${a}=${q}${proxyUrl(origin + p)}${q}`,
  );
  out = out.replace(
    /\b(href|src|action)=(["'])((?!https?:|\/\/|\/|#|javascript:|data:|blob:)[^"']+)\2/gi,
    (_m, a, q, p) => `${a}=${q}${proxyUrl(new URL(p, target).toString())}${q}`,
  );

  out = out.replace(/\bcontent=(["'])(https?:\/\/[^"']+)\1/gi, (_m, q, v) => `content=${q}${proxyUrl(v)}${q}`);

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
  out = out.replace(/<meta[^>]+ng-csp[^>]*>/gi, '');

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

async function fetchViaUpstream(target, method, headers, body) {
  const upstream = `${UPSTREAM}/proxy?url=${encodeURIComponent(target)}`;
  return fetch(upstream, {
    method,
    headers,
    body,
    signal: AbortSignal.timeout(25000),
  });
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'POST') {
    return send(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD, POST' });
  }

  const raw = String(req.query?.url ?? '');
  let target;
  try {
    target = new URL(raw);
  } catch {
    return send(res, 400, 'Bad url');
  }
  if (target.protocol !== 'https:' || !hostAllowed(target.hostname)) {
    return send(res, 400, 'Host not allowed');
  }

  try {
    let body;
    if (req.method === 'POST') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      body = Buffer.concat(chunks);
    }

    let upstream;
    if (UPSTREAM) {
      upstream = await fetchViaUpstream(target.toString(), req.method, {
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Content-Type': req.headers['content-type'] || 'application/octet-stream',
      }, body);
    } else {
      upstream = await fetch(target.toString(), {
        method: req.method,
        body,
        redirect: 'manual',
        headers: {
          'User-Agent': UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Content-Type': req.headers['content-type'] || 'application/octet-stream',
          Referer: `${target.origin}/`,
        },
        signal: AbortSignal.timeout(10000),
      });
    }

    if (upstream.status >= 300 && upstream.status < 400) {
      const loc = upstream.headers.get('location');
      if (loc) {
        return send(res, 302, '', { Location: proxyUrl(new URL(loc, target).toString()) });
      }
    }

    const ctype = upstream.headers.get('content-type') || 'application/octet-stream';
    const buf = Buffer.from(await upstream.arrayBuffer());

    const headers = {
      'Content-Type': ctype,
      'Cache-Control': 'no-store',
      'X-Frame-Options': 'ALLOWALL',
      'Content-Security-Policy': "frame-ancestors *; default-src * 'unsafe-inline' 'unsafe-eval' data: blob:;",
      'Access-Control-Allow-Origin': '*',
    };

    if (ctype.includes('text/html')) {
      const html = rewriteHtml(buf.toString('utf8'), target.toString());
      headers['Content-Type'] = 'text/html; charset=utf-8';
      return send(res, 200, html, headers);
    }

    if (ctype.includes('text/css')) {
      const css = rewriteCss(buf.toString('utf8'), target.origin);
      headers['Content-Type'] = 'text/css; charset=utf-8';
      return send(res, 200, css, headers);
    }

    return send(res, 200, buf, headers);
  } catch (err) {
    return send(res, 502, `Proxy error: ${err?.message || 'unknown'}`);
  }
}