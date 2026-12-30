# Demo Publik dari Laptop (Cloudflare Quick Tunnel)

Aplikasi tetap berjalan di laptop, lalu Cloudflare Quick Tunnel memberi alamat HTTPS publik sementara
yang bisa dibuka dari HP atau perangkat lain. Gratis, tanpa akun, tanpa kartu.
Database tetap MySQL di laptop dan bisa ditunjukkan lewat phpMyAdmin lokal.

Syarat: laptop menyala dan terhubung internet selama demo. Alamat tunnel berganti setiap kali dijalankan.
Jaringan kantor bisa memblokir alamat `*.trycloudflare.com`; buka link dari HP memakai data seluler.

## Persiapan (sekali)

Unduh `cloudflared-windows-amd64.exe` dari
https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe
lalu simpan di folder Downloads, atau di folder ini dengan nama `cloudflared.exe` (tidak ikut ke Git).

## Cara cepat (launcher)

1. Klik dua kali `mulai-demo.bat`.
2. Tunggu sampai muncul **DEMO BERJALAN** beserta link `https://....trycloudflare.com`.
   Link otomatis disalin ke clipboard dan disimpan di `link-demo.txt`.
3. Jendela launcher boleh ditutup; backend, frontend, dan tunnel tetap berjalan di latar belakang.
4. Selesai demo: klik dua kali `stop-demo.bat`.

Yang dilakukan launcher:

- Menjalankan `php artisan serve` (port 8000) bila belum berjalan, `npm run build`, `npm run preview` (port 4173), dan `cloudflared`.
- Selama demo mengubah `backend/.env`: `APP_DEBUG=false` dan `APP_URL` dikosongkan agar alamat gambar relatif (`/storage/...`)
  sehingga gambar tampil lewat alamat mana pun. `stop-demo.bat` mengembalikan nilai aslinya.
- Backend yang sudah dijalankan sendiri dipakai ulang dan tidak dihentikan oleh `stop-demo.bat`.
- Log setiap proses tersimpan di folder `logs` (tidak ikut ke Git).

## Cara manual

Buka tiga jendela PowerShell.

1. Backend:
   ```
   cd E:\Projects\peoject-baru\backend
   php artisan serve
   ```
2. Frontend (build lalu preview):
   ```
   cd E:\Projects\peoject-baru\frontend
   npm run build
   npm run preview
   ```
3. Tunnel (sesuaikan lokasi file hasil unduhan):
   ```
   & "$HOME\Downloads\cloudflared-windows-amd64.exe" tunnel --url http://127.0.0.1:4173
   ```
   Salin alamat `https://....trycloudflare.com` yang muncul di layar.
4. Ubah dua baris di `backend/.env`, lalu simpan (`php artisan serve` memuat ulang otomatis):
   ```
   APP_URL=
   APP_DEBUG=false
   ```
5. Setelah selesai: tekan `Ctrl+C` di jendela tunnel dan preview, lalu kembalikan
   `APP_URL=http://localhost:8000` dan `APP_DEBUG=true`.

## Cara kerja

```
https://acak.trycloudflare.com -> cloudflared -> npm run preview (127.0.0.1:4173)
                                                   /api, /storage -> php artisan serve (127.0.0.1:8000) -> MySQL
```

Pengaturan pendukung: `preview` di `frontend/vite.config.js` (proxy `/api` dan `/storage`, host tunnel yang diizinkan).
Build frontend memakai alamat API relatif `/api/v1`.

## Jika ada masalah

| Gejala | Solusi |
| ------ | ------ |
| Link tidak bisa dibuka dari komputer kantor | Normal bila jaringan kantor memblokir tunnel; buka dari HP memakai data seluler |
| Tidak bisa mengunduh `cloudflared` | Pakai SSH bawaan Windows: `ssh -R 80:127.0.0.1:4173 nokey@localhost.run`, lalu buka alamat `https://....lhr.life` yang muncul |
| Tunnel gagal tersambung | Sambungkan laptop ke hotspot HP, lalu jalankan lagi |
| "Blocked request. This host is not allowed" | Tunnel lain dipakai; tambahkan domainnya ke `preview.allowedHosts` di `frontend/vite.config.js` |
| Halaman memuat tetapi data gagal dimuat | Pastikan backend berjalan di port 8000 dan MySQL aktif |

Siapa pun yang tahu alamat tunnel bisa membuka aplikasi selama tunnel aktif. Gunakan data demo, bukan data asli.
