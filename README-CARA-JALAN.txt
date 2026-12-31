CARA MENJALANKAN CONDOS WEB
===========================

Ada dua zip:

1. condos-web-run.zip  -> SIAP JALAN. Sudah berisi hasil build (folder dist).
   TIDAK perlu "npm install". Cukup butuh Node.js.
2. condos-web.zip      -> kode sumber saja. Untuk mengedit kode; butuh "npm install"
   (ratusan MB saat diunduh) dan praktisnya dikerjakan di PC.

--------------------------------------------------------------------------
A. DI ANDROID (Termux) - pakai condos-web-run.zip
--------------------------------------------------------------------------
1. Install Termux dari F-Droid: https://f-droid.org/packages/com.termux/
   Jangan dari Play Store, versi di sana sudah usang dan sering gagal.

2. Buka Termux, lalu jalankan:

   pkg update && pkg upgrade -y
   pkg install nodejs-lts unzip -y
   termux-setup-storage

   (saat termux-setup-storage, izinkan akses file)

3. Unduh zip-nya. Cara paling gampang: buka di browser HP

   https://i1620kiqjh.secvibecloud.com/condos-web-run.zip

   File akan masuk ke folder Download.

4. Ekstrak lalu jalankan:

   cd ~/storage/downloads
   unzip condos-web-run.zip
   cd condos-web
   node server/index.mjs

5. Kalau muncul tulisan

   condos-web listening on 0.0.0.0:8080

   berarti sudah jalan. Buka browser HP lalu ketik:

   http://[REDACTED_PRIVATE_IP]:8080     (dari HP yang sama)
   http://IP-LAN-HP:8080   (dari HP atau PC lain di wifi yang sama)

   Lihat IP HP dengan mengetik "ifconfig" di Termux.

6. Menghentikan server: tekan Ctrl + C di Termux.

Catatan: di jalur ini tidak ada "npm install" sama sekali, karena
server/index.mjs hanya memakai modul bawaan Node (node:http, node:fs,
node:path, node:url). Tidak ada dependensi luar.

--------------------------------------------------------------------------
B. DI PC (Windows) - bisa pakai salah satu zip
--------------------------------------------------------------------------
Kalau hanya mau menjalankan (pakai condos-web-run.zip, tanpa install):

   ekstrak, buka Command Prompt di folder condos-web, lalu:
   node server/index.mjs
   lalu buka http://[REDACTED_PRIVATE_IP]:8080 di browser

Kalau mau mengedit kode (pakai condos-web.zip, butuh Node.js + internet):

   npm install
   npm run dev      (server pengembangan, auto reload)
   npm run build    (bikin folder dist)
   npm start        (jalankan server produksi di port 8080)

Node.js untuk PC: https://nodejs.org (pilih versi LTS).

--------------------------------------------------------------------------
C. KENAPA "node_modules" TIDAK ADA DI ZIP
--------------------------------------------------------------------------
- Ukurannya 150 MB untuk proyek ini.
- Isinya binary khusus prosesor, contohnya:
    lightningcss-linux-x64-gnu.node
    @tailwindcss/oxide-linux-x64-gnu
    @rolldown/binding-linux-x64-gnu
  Itu untuk PC 64-bit (x86_64). HP Android memakai ARM (aarch64), jadi
  binary tersebut akan gagal dimuat di Termux walaupun ikut di-zip.
- Untuk menjalankan websitenya node_modules memang tidak diperlukan.
- Kalau perlu build ulang di Termux, jalankan "npm install" di sana; npm
  akan mengunduh versi arm64 yang cocok dengan HP tersebut.

--------------------------------------------------------------------------
D. PORT
--------------------------------------------------------------------------
Bawaannya 8080. Ganti kalau bentrok dengan aplikasi lain:

   PORT=8090 node server/index.mjs

--------------------------------------------------------------------------
E. VERSI ONLINE
--------------------------------------------------------------------------
Kalau hanya mau memakai websitenya, tidak perlu menjalankan apa pun:

   https://i1620kiqjh.secvibecloud.com/
