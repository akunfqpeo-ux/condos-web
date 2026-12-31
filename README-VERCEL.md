# Condos web — Vercel

## Struktur

```
index.html
src/                      React 19 + Tailwind 4 + TypeScript
public/                   theme-init.js, backdrop.mp4, backdrop.jpg, banner.png
api/                      serverless functions
  health.mjs              GET  /api/health
  stats.mjs               GET  /api/stats
  backdrop.mjs            GET  /api/backdrop
  roblox/lookup.mjs       POST /api/roblox/lookup
  roblox/avatar/[id].mjs  GET  /api/roblox/avatar/<id>
  _lib/stats.mjs
  _lib/roblox.mjs
server/index.mjs          server Node untuk lokal / self-host
vercel.json               framework vite, buildCommand npm run build, outputDirectory dist
```

## Deploy

1. Ekstrak zip, masuk ke folder `condos-web/`.
2. Pilih salah satu:
   - Dashboard Vercel -> Add New -> Project -> unggah foldernya.
   - Git -> commit folder ini -> Import Project di Vercel.
   - CLI -> `vercel` dari dalam folder.
3. Cek `https://<domain>/api/health` -> `{"ok":true,"service":"condos-web"}`.
4. Custom domain: Settings -> Domains.

## Environment variable

```
VITE_SITE_ORIGIN = https://domain-anda.com
VITE_SITE_BASE   = /sub/          (hanya kalau dipasang di sub-path)
```

`VITE_SITE_ORIGIN` mengisi placeholder `__SITE_URL__` di `index.html` saat build, dipakai `og:image` dan `twitter:image`.

## Jalankan lokal

```
npm install
npm run build
npm start
```

Port 8080. Hot reload: `npm run dev` (proxy `/api` ke 8080).

## Isi zip

Tanpa `node_modules/` dan `dist/`.
