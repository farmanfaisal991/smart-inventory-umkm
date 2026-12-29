# Smart Inventory Management untuk UMKM

Aplikasi web manajemen stok multi-tenant untuk UMKM: setiap toko memiliki data, pengguna, dan hak akses sendiri dalam satu aplikasi.

## Struktur repository

| Folder | Isi |
|---|---|
| `backend/` | REST API Laravel 13 (PHP 8.4, MySQL 8.4, Sanctum) |
| `frontend/` | SPA React 19 + Vite + Tailwind CSS + TanStack Query |
| `docs/` | Analisis, perancangan, keputusan per tahap, pengujian, deployment, evaluasi |
| `postman/` | Koleksi uji API (format YAML Postman) |

## Fitur

- Registrasi toko, login, profil, ganti password; role Pemilik, Admin, Staf.
- Beranda: ringkasan stok, nilai persediaan, penjualan hari ini, grafik barang masuk/keluar 30 hari, produk perlu diisi ulang, aktivitas terbaru.
- Produk (SKU unik per toko, gambar, arsip), kategori, supplier.
- Stok masuk/keluar dengan alasan, penjualan, pembelian (draft/selesai/batal), riwayat stok dengan pembatalan tercatat.
- Stock opname: cocokkan stok aplikasi dengan hitung fisik, lalu sesuaikan stok.
- Laporan persediaan, stok menipis, barang masuk/keluar, pergerakan stok, penjualan, pembelian, dengan ekspor CSV.
- Pengguna toko, pengaturan toko (zona waktu, stok minimum bawaan, logo), log aktivitas.
- Backup dan restore database dengan satu perintah.

## Menjalankan secara lokal

Kebutuhan: PHP ≥ 8.3, Composer, MySQL 8, Node.js 20+.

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

Test backend memakai database terpisah `smart_inventory_test` (lihat `backend/phpunit.xml`). Hasil lengkap ada di `docs/tahap-15-pengujian.md`.

## Backup dan restore

```
php artisan db:backup              # simpan ke backend/storage/app/backups (14 terbaru)
php artisan db:restore             # kembalikan dari backup terbaru (dengan konfirmasi)
php artisan db:restore nama.sql    # dari file tertentu
```

Backup berjalan otomatis setiap hari pukul 23.30 WIB jika cron `php artisan schedule:run` aktif di server.

## Status pengembangan

- [x] Tahap 0 — Analisis dan perencanaan
- [x] Tahap 1 — Persiapan lingkungan
- [x] Tahap 2 — Backend Laravel
- [x] Tahap 3 — Authentication dan multi-tenant
- [x] Tahap 4 — Frontend React
- [x] Tahap 5 — Produk dan kategori
- [x] Tahap 6 — Supplier
- [x] Tahap 7 — Stok masuk dan keluar (beserta pembalikan)
- [x] Tahap 8 — Pembelian
- [x] Tahap 9 — Penjualan
- [x] Tahap 10 — Riwayat stok
- [x] Tahap 11 — Beranda (dashboard)
- [x] Tahap 12 — Stock opname
- [x] Tahap 13 — Laporan
- [x] Tahap 14 — Pengguna, pengaturan toko, profil, log aktivitas
- [x] Tahap 15 — Pengujian menyeluruh dan perbaikan bug
- [ ] Tahap 16 — Deployment (persiapan selesai; menunggu akun hosting/domain)
- [x] Tahap 17 — Evaluasi dan rencana pengembangan lanjutan

## Dokumen

- [docs/tahap-0-analisis-perencanaan.md](docs/tahap-0-analisis-perencanaan.md) — analisis dan perencanaan awal
- [docs/perubahan-01-penjualan-dan-alasan-stok.md](docs/perubahan-01-penjualan-dan-alasan-stok.md) — penjualan dan alasan stok
- [docs/perubahan-02-riwayat-stok.md](docs/perubahan-02-riwayat-stok.md) — riwayat stok
- [docs/perubahan-03-dashboard.md](docs/perubahan-03-dashboard.md) — beranda
- [docs/perubahan-04-opname.md](docs/perubahan-04-opname.md) — stock opname
- [docs/perubahan-05-laporan.md](docs/perubahan-05-laporan.md) — laporan
- [docs/perubahan-06-pengguna-pengaturan.md](docs/perubahan-06-pengguna-pengaturan.md) — pengguna, pengaturan, profil, log aktivitas
- [docs/tahap-15-pengujian.md](docs/tahap-15-pengujian.md) — hasil pengujian dan daftar bug
- [docs/tahap-16-deployment.md](docs/tahap-16-deployment.md) — riset hosting, langkah deploy, backup/restore
- [docs/tahap-17-evaluasi.md](docs/tahap-17-evaluasi.md) — evaluasi dan rencana lanjutan
