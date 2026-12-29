# Tahap 15 — Pengujian Menyeluruh dan Perbaikan Bug

Hasil pengujian per 29 Desember 2026, setelah seluruh fitur MVP selesai (Tahap 1–14) dan dependensi diperbarui. Semua angka di bawah berasal dari pengujian yang benar-benar dijalankan, bukan perkiraan.

## 1. Ringkasan hasil

| Jenis pengujian | Hasil |
| --------------- | ----- |
| Test otomatis backend (PHPUnit) | 217 test, semuanya lulus |
| Format kode backend (Pint) | Lulus, tanpa perubahan |
| Lint frontend (oxlint) | 0 peringatan, 0 error |
| Build produksi frontend (Vite) | Berhasil (588,5 KB JS, 164,9 KB gzip) |
| Uji browser end-to-end (Chrome headless) | 289 cek lulus, 0 error konsol |
| Uji API Postman (koleksi baru Tahap 12–14) | 43 `pm.test` lulus; 55 file YAML valid |
| Backup dan restore database | Lulus (lihat `tahap-16-deployment.md` bagian 8) |
| Audit kerentanan dependensi | `composer audit` dan `npm audit`: 0 setelah pembaruan |

## 2. Lingkungan uji

- Windows, PHP 8.4.0, MySQL 8.4.13, Node 24.21.0, Chrome 159 (headless, dikendalikan lewat Chrome DevTools Protocol).
- Laravel 13.49.0, Sanctum 4, React 19.3.1, Vite 8.4.1, React Router 8.5.3, TanStack Query 5.108.7, Tailwind CSS 4.3.5.
- Database uji terpisah `smart_inventory_test` (diatur di `backend/phpunit.xml`); database harian `smart_inventory` tidak pernah disentuh pengujian.
- Uji browser berjalan pada salinan proyek (sandbox) dengan server PHP dan Vite tersendiri, serta data demo yang di-seed ulang sebelum setiap skrip.

## 3. Test otomatis backend

Setiap test berjalan di database kosong (`RefreshDatabase`).

| File | Test | Yang diuji |
| ---- | ---- | ---------- |
| `AuthTest` | 13 | Registrasi atomik (user + bisnis + owner), email ganda, password lemah, format telepon, login, pesan generik, batas 5 percobaan, token wajib, `me`, logout, token kedaluwarsa 7 hari, anggota nonaktif. |
| `TenantIsolationTest` | 6 | Daftar hanya data toko aktif; tidak bisa melihat/mengubah data toko lain lewat id; `business_id` dari input diabaikan; bukan anggota ditolak; setiap route API terlindungi. |
| `RolePermissionTest` | 2 | Izin per role sesuai `config/permissions.php`. |
| `CategoryTest` | 12 | CRUD kategori, nama unik per toko, kategori dipakai produk tidak bisa dihapus. |
| `Product*Test` | 39 | Tambah (SKU unik per toko, stok awal tercatat), daftar (cari, filter, urut, pagination), ubah (stok tidak bisa diubah langsung), arsip/pulihkan, gambar (jenis, ukuran, ganti, hapus). |
| `SupplierTest` | 13 | CRUD, nama unik per toko, arsip/pulihkan, isolasi. |
| `StockMovementTest` | 16 | Stok masuk/keluar, stok tidak boleh minus, transaksi gagal tidak mengubah stok, idempotency key (tidak tercatat dua kali), pembalikan sekali saja, stok = jumlah semua pergerakan. |
| `StockMovementHistoryTest` | 13 | Riwayat, filter, staff hanya miliknya, info pembalikan. |
| `StockServiceTest` | 1 | Kunci baris dan konsistensi stok. |
| `PurchaseOrderTest` | 19 | Draft tidak menambah stok, selesai menambah stok sekali, pembatalan dengan pembalikan tercatat, idempotensi, aturan setelah kunci, isolasi. |
| `SaleTest` | 14 | Nota mengurangi stok semua barang atau tidak sama sekali, idempotensi, pembatalan mengembalikan stok, staff hanya notanya, laba memakai harga beli saat transaksi. |
| `DashboardTest` | 10 | Angka ringkasan sesuai data, grafik 30 hari, zona waktu toko, isi respons sesuai izin, isolasi. |
| `StockOpnameTest` | 12 | Lihat `perubahan-04-opname.md`. |
| `ReportTest` | 10 | Lihat `perubahan-05-laporan.md` (termasuk ekspor CSV dan CSV injection). |
| `MemberTest`, `BusinessSettingsTest`, `ProfileTest`, `ActivityLogTest` | 28 | Lihat `perubahan-06-pengguna-pengaturan.md`. |
| `DatabaseBackupTest` | 4 | Pembersihan backup lama, file tidak ditemukan, konfirmasi restore, hanya MySQL. |
| Lainnya (`HealthCheckTest`, contoh) | 5 | Endpoint health dan kerangka test. |

## 4. Uji browser end-to-end

Dijalankan dengan Chrome headless terhadap aplikasi yang berjalan penuh (React + API + MySQL). Setiap skrip juga memeriksa tidak ada halaman yang meluap ke samping pada lebar 320, 390, 768, dan 1280 px, serta tidak ada error di konsol.

| Skrip | Cek | Skenario utama |
| ----- | --- | -------------- |
| Stock Opname | 53 | Draft → sesuaikan stok; dialog daftar penyesuaian; tautan ke Riwayat Stok; stok berubah sejak dihitung (peringatan detail, 409, form menandai produk); 409 saat menyimpan opname baru; tambah semua/per kategori; hapus draft; staff ditolak; admin boleh. |
| Laporan | 41 | Ringkasan dan jumlah baris dibandingkan dengan API; filter status stok/kategori/jenis; ekspor CSV terunduh dan isinya benar; periode bawaan; rentang terbalik; periode ikut saat pindah tab; hak akses; isolasi tenant; kartu di HP. |
| Pengguna, Pengaturan, Profil, Log | 57 | Tambah anggota (validasi, email terpakai), ubah role/nonaktifkan (sesi langsung berakhir, login ditolak), reset password; pengaturan toko dan logo; stok minimum bawaan; profil dan ganti password (perangkat lain keluar); log aktivitas dan filternya; hak akses admin. |
| Riwayat Stok (regresi) | 11 | Sumber Pembelian/Penjualan/Opname tertaut, rentang stok, tombol Batalkan, staff hanya miliknya. |
| Beranda | 51 | Kartu ringkasan, tautan kartu, aktivitas terbaru, tampilan per role. |
| Grafik Beranda | 25 | Tinggi batang sesuai data, navigasi keyboard, label aksesibilitas. |
| Perlu diisi ulang | 3 | Urutan produk paling mendesak. |
| Riwayat di detail produk | 48 | 10 riwayat terbaru, tautan lihat semua, staff hanya miliknya. |

## 5. Uji API (Postman)

Request baru ditambahkan ke koleksi `postman/collections/Smart Inventory API/` dengan `order` 33000–38000, masing-masing berisi `pm.test`. Urutan menjalankan: `Login`, lalu request `Opname …`, `Laporan …`, `Ekspor laporan persediaan`, `Daftar pengguna`, `Tambah pengguna`, `Ubah akses pengguna`, `Ubah pemilik ditolak`, `Pengaturan toko`, `Simpan pengaturan toko`, `Pengaturan toko tidak valid`, `Ubah profil`, `Ganti password salah`, `Log aktivitas`. Hasil dengan runner lokal terhadap data demo: 43 dari 43 `pm.test` lulus.

## 6. Uji keamanan

| Aspek | Cara diuji | Hasil |
| ----- | ---------- | ----- |
| Isolasi data antar-UMKM | `TenantIsolationTest` + test 404 di setiap modul; uji browser laporan memastikan toko lain tidak melihat produk Toko Berkah | Lulus |
| Semua endpoint wajib login dan keanggotaan aktif | Test `every_api_route_is_protected` memeriksa seluruh route API | Lulus |
| Hak akses per role | Test 403 per endpoint + menu dan halaman tersembunyi di frontend | Lulus |
| Brute force login dan password | Batas 5 percobaan login/menit, 6 percobaan ganti password/menit | Lulus |
| Password | Disimpan sebagai hash bcrypt; minimal 8 karakter berisi huruf dan angka; tidak pernah dicatat di log | Lulus |
| Sesi | Token kedaluwarsa 7 hari; dicabut saat logout, dinonaktifkan, atau ganti password | Lulus |
| Unggahan file | Hanya JPG/PNG/WebP ≤ 2 MB; SVG ditolak | Lulus |
| Ekspor CSV | Teks yang dibaca Excel sebagai rumus dinetralkan | Lulus (diperbaiki di tahap ini) |
| CORS | Hanya origin di `CORS_ALLOWED_ORIGINS` | Sesuai konfigurasi |
| Rahasia | `.env` di-ignore Git; kredensial backup lewat file opsi sementara | Lulus |
| Dependensi | `composer audit`, `npm audit` | 0 setelah pembaruan (bug B-3) |

Yang belum diuji: uji penetrasi oleh pihak ketiga, uji beban (banyak pengguna bersamaan), dan uji di server produksi sungguhan.

## 7. Bug yang ditemukan dan statusnya

| Kode | Bug | Risiko | Status |
| ---- | --- | ------ | ------ |
| B-1 | Ekspor CSV di server nyata hanya berisi judul kolom karena query dijalankan setelah konteks toko dikosongkan middleware. Tidak tertangkap PHPUnit. | Tinggi (fitur ekspor tidak berfungsi) | Diperbaiki; test diperkuat |
| B-2 | Riwayat Stok akan menjadi layar putih begitu ada penyesuaian opname, karena frontend belum mengenal sumber `opname`. Ditemukan saat menambah sumber opname di API. | Tinggi | Diperbaiki sebelum rilis; diuji di browser |
| B-3 | Dependensi dengan kerentanan yang sudah diumumkan, antara lain `laravel/framework` (bypass/DoS aturan `distinct`, dipakai di form pembelian, penjualan, opname), `symfony/http-foundation` (unggahan multipart), `egulias/email-validator`, `guzzlehttp/guzzle`, dan `axios` di frontend. | Sedang–tinggi | Diperbarui dalam versi mayor yang sama (Laravel 13.44.1 → 13.49.0, axios 1.21.1 → 1.23.0); seluruh test diulang dan lulus |
| B-4 | Teks berawalan `=`/`+`/`-`/`@` di CSV bisa dijalankan Excel sebagai rumus (CSV injection). | Sedang | Diperbaiki; ada test |
| B-5 | Respons laporan mengirim `filters: []` saat tidak ada filter (seharusnya objek). | Rendah | Diperbaiki |
| B-6 | Deskripsi log aktivitas tidak menyebut apa yang diubah. | Rendah | Diperbaiki |

Catatan yang bukan bug aplikasi tetapi perlu diketahui:

- Ukuran bundle JS 588 KB (164,9 KB gzip) memicu peringatan Vite di atas 500 KB. Masih wajar untuk aplikasi admin; pemecahan per halaman (code splitting) dicatat di `tahap-17-evaluasi.md`.
- Jika dua filter diubah dalam hitungan milidetik (hanya terjadi pada skrip otomatis), perubahan pertama bisa tertimpa karena React Router merender perubahan alamat sebagai transisi. Manusia tidak mengubah filter secepat itu, sehingga risikonya rendah.
- PHPUnit dan uji browser memakai database uji yang sama, jadi data demo uji browser harus di-seed ulang setelah menjalankan PHPUnit.

## 8. Cara menjalankan ulang pengujian

```
cd backend
php artisan test
vendor/bin/pint --test
composer audit

cd ../frontend
npm run lint
npm run build
npm audit
```

Postman: jalankan `Login` lalu request bertanda di bagian 5 secara berurutan (data demo dari `php artisan migrate:fresh --seed` di database lokal).
