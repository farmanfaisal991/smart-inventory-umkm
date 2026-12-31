# Smart Inventory

Aplikasi web manajemen stok multi-tenant untuk UMKM. Setiap toko memiliki data, pengguna, dan hak akses sendiri dalam satu aplikasi.

## Fitur

- Registrasi toko, login, profil, ganti password, lupa password lewat email; peran Pemilik, Admin, dan Staf.
- Beranda: ringkasan stok, nilai persediaan, penjualan hari ini, grafik barang masuk/keluar 30 hari, produk perlu diisi ulang, aktivitas terbaru.
- Produk (SKU unik per toko, gambar, arsip, impor dari Excel atau CSV), kategori, supplier.
- Stok masuk/keluar dengan alasan, penjualan, pembelian (draft/selesai/batal), riwayat stok dengan pembatalan tercatat.
- Pelanggan dan kasbon: penjualan bisa dicatat sebagai kasbon (bayar nanti) dengan batas kasbon per pelanggan, pembayaran boleh dicicil, buku kasbon per pelanggan, dan pengingat lewat WhatsApp.
- Scan barcode dengan scanner USB di form penjualan, pembelian, stok, dan opname (SKU diisi nomor barcode).
- Stock opname: cocokkan stok aplikasi dengan hitung fisik, lalu sesuaikan stok.
- Laporan persediaan, stok menipis, barang masuk/keluar, pergerakan stok, penjualan, dan pembelian, dengan ekspor Excel (.xlsx) dan cetak (atau simpan sebagai PDF).
- Cetak nota penjualan untuk printer thermal 58/80 mm maupun kertas A4.
- Pengguna toko, pengaturan toko (zona waktu, stok minimum bawaan, logo), log aktivitas.
- Bisa dipasang di HP dan komputer seperti aplikasi (PWA; perlu HTTPS atau localhost).
- Backup dan restore database dengan satu perintah.

## Teknologi

- Backend: Laravel 13 (PHP 8.4), Laravel Sanctum, MySQL 8
- Frontend: React 19, Vite, Tailwind CSS 4, TanStack Query, React Router
- Pengujian: PHPUnit, oxlint, koleksi Postman

## Struktur repository

| Folder | Isi |
|---|---|
| `backend/` | REST API Laravel |
| `frontend/` | Aplikasi React (SPA) |
| `deploy/` | Script dan panduan deploy |
| `postman/` | Koleksi uji API (format YAML Postman) |

## Menjalankan secara lokal

Kebutuhan: PHP ≥ 8.4, Composer, MySQL 8, Node.js 20.19+ atau 22.12+.

```
cd backend
composer install
cp .env.example .env        # isi DB_DATABASE, DB_USERNAME, DB_PASSWORD
php artisan key:generate
php artisan migrate --seed   # --seed membuat data demo
php artisan storage:link
php artisan serve

cd frontend
npm install
cp .env.example .env         # VITE_API_URL=http://127.0.0.1:8000/api/v1
npm run dev
```

Akun demo (password `password`): `owner@berkah.test` (Pemilik), `admin@berkah.test` (Admin), `staff@berkah.test` (Staf).

## Pengujian

```
cd backend && php artisan test && vendor/bin/pint --test
cd frontend && npm run lint && npm run build
```

Test backend memakai database terpisah `smart_inventory_test` (lihat `backend/phpunit.xml`).

## Email (lupa password)

Bawaan `MAIL_MAILER=log`: email tidak dikirim, isinya (termasuk tautan atur ulang password) ditulis ke `backend/storage/logs/laravel.log`. Untuk mengirim sungguhan, isi `MAIL_MAILER=smtp` beserta `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, dan `MAIL_FROM_ADDRESS` dari penyedia email. Tautan di email mengarah ke `FRONTEND_URL/reset-password`, jadi `FRONTEND_URL` harus berisi alamat frontend yang dipakai.

## Backup dan restore

```
php artisan db:backup              # simpan ke backend/storage/app/backups (14 terbaru)
php artisan db:restore             # kembalikan dari backup terbaru (dengan konfirmasi)
php artisan db:restore nama.sql    # dari file tertentu
```

Backup berjalan otomatis setiap hari pukul 23.30 WIB jika cron `php artisan schedule:run` aktif di server.

## Deploy

- Server Ubuntu (contoh Oracle Cloud Always Free): [deploy/oracle/README.md](deploy/oracle/README.md)
- Demo publik dari laptop lewat Cloudflare Tunnel: [deploy/local-demo/README.md](deploy/local-demo/README.md)
- Memperbarui versi di server: `cd backend && bash deploy.sh` (mode pemeliharaan, backup, migrasi, cache)
