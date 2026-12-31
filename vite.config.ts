import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const base = process.env.VITE_SITE_BASE || '/';

const basePath = base.endsWith('/') ? base.slice(0, -1) : base;

/**
 * Origin for the absolute canonical / og:* / twitter:* URLs in index.html.
 *
 * VITE_SITE_ORIGIN wins when it is set. If it is not set (for example on a
 * Vercel deploy where nobody configured env vars), fall back to the URL Vercel
 * injects at build time. Without this the placeholders stay as "__SITE_URL__"
 * in the static output, so shared links get no preview image. Our own Node
 * server does not depend on this: it fills the placeholders per request from
 * the Host headers.
 */
function siteOriginFromEnv(): string {
  const explicit = (process.env.VITE_SITE_ORIGIN ?? '').trim().replace(/\/+$/, '');
  if (explicit !== '') return explicit;

  const injected = (
    process.env.VERCEL_PROJECT_PRODUCTION_URL ??
    process.env.VERCEL_BRANCH_URL ??
    process.env.VERCEL_URL ??
    ''
  )
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');

  return injected === '' ? '' : `https://${injected}`;
}

const siteOrigin = siteOriginFromEnv();

function isHttpsOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value;
  } catch {
    return false;
  }
}

function siteUrlPlugin(): Plugin {
  return {
    name: 'condos-site-url',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (siteOrigin !== '' && isHttpsOrigin(siteOrigin)) {
          return html.replaceAll('__SITE_URL__', `${siteOrigin}${basePath}`);
        }
        if (ctx.server) return html.replaceAll('__SITE_URL__', basePath);
        return html;
      },
    },
  };
}

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), siteUrlPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': 'http://[REDACTED_PRIVATE_IP]:8080',
    },
  },
});
