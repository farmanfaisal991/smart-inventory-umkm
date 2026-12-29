# Perubahan Rencana 05 — Laporan

Melengkapi rancangan laporan di `tahap-0-analisis-perencanaan.md` (halaman Laporan) dan `perubahan-03-dashboard.md` (definisi barang masuk/keluar). Jika berbeda, dokumen ini yang berlaku.

## 1. Keputusan

| Kode | Keputusan |
| ---- | --------- |
| L-1  | Tujuh laporan: Persediaan, Stok menipis, Barang masuk, Barang keluar, Pergerakan stok, Penjualan, Pembelian. Setiap laporan didefinisikan sekali (`ReportDefinition`: judul, kolom, query, pengubah baris, ringkasan) dan dipakai bersama oleh tampilan JSON dan ekspor CSV, sehingga isi file selalu sama dengan tabel di layar. |
| L-2  | Laporan bertanggal tanpa periode memakai awal bulan ini sampai hari ini menurut zona waktu toko. Rentang terbalik ditolak 422; frontend juga mencegahnya sebelum mengirim permintaan. |
| L-3  | Barang masuk = stok masuk + pembelian; barang keluar = stok keluar + penjualan. Transaksi yang dibatalkan beserta baris pembaliknya tidak dihitung (sama dengan Beranda). Pergerakan stok memuat semua jenis, termasuk penyesuaian opname dan pembalikan, dengan filter jenis. |
| L-4  | Penjualan dikelompokkan per produk dari nota selesai: jumlah terjual, omzet (jumlah subtotal), dan perkiraan laba = omzet − jumlah (kuantitas × harga beli saat transaksi, dibulatkan per baris), sama dengan perhitungan di detail nota. |
| L-5  | Harga beli, nilai persediaan, dan perkiraan laba hanya untuk izin `products.view_cost`. Laporan pembelian khusus izin `reports.purchases` (owner). Staff tidak memiliki `reports.view`. |
| L-6  | Ekspor CSV untuk Excel berbahasa Indonesia: UTF-8 dengan BOM, pemisah titik koma, desimal koma, semua baris tanpa pagination. Nama file `laporan-{jenis}-{dari}-sd-{sampai}.csv` atau `laporan-{jenis}-{tanggal}.csv`, dikirim lewat header `Content-Disposition` (di-expose melalui CORS). Setiap ekspor dicatat di log aktivitas. |
| L-7  | Teks yang diawali `=`, `+`, `-`, `@`, tab, atau CR diberi tanda petik di depan agar tidak dijalankan Excel sebagai rumus (CSV injection). Kolom angka tidak diubah. |
| L-8  | Tanpa library spreadsheet/PDF (hemat dependensi dan ukuran). CSV dapat dibuka di Excel maupun Google Sheets; ekspor PDF menjadi pengembangan lanjutan. |
| L-9  | Tampilan: tab jenis laporan (dropdown di HP), kartu ringkasan, tabel generik dari daftar kolom API (angka rata kanan, perubahan bertanda hijau/merah), kartu di HP, 25 baris per halaman. Jenis laporan ada di alamat (`/reports/stock-out`), filter di query string, dan periode ikut terbawa saat berpindah tab. |

## 2. Ringkasan API

Izin `reports.view`; jenis `purchases` juga memerlukan `reports.purchases`.

- `GET /reports/{type}` → `{ data, meta, title, columns[], summary[], filters }`. `columns`: `key`, `label`, `type` (`text`, `date`, `number`, `quantity`, `signed`, `money`). `summary`: `label`, `value`, `type`. Filter: `date_from`, `date_to`, `search`, `category_id`, `stock_status`, `type` (jenis pergerakan), `per_page` (maks. 100), `page`.
- `GET /reports/{type}/export` → file CSV dengan filter yang sama.
- `{type}`: `inventory`, `low-stock`, `stock-in`, `stock-out`, `movements`, `purchases`, `sales`; jenis lain 404.

## 3. Bug yang ditemukan saat uji browser

Ekspor CSV di server nyata hanya berisi baris judul kolom. Penyebabnya, `streamDownload` baru menjalankan query saat respons dikirim, yaitu setelah middleware `business` mengosongkan konteks toko aktif, sehingga scope tenant mengembalikan 0 baris. PHPUnit tidak menangkapnya karena proses console melewati scope tersebut. Perbaikan: CSV dibuat selama request masih berjalan (`php://temp`), lalu dikirim sebagai respons biasa. Test ekspor diperkuat dengan produk milik toko lain yang tidak boleh ikut terekspor; test itu gagal pada kode lama dan lolos setelah perbaikan.

## 4. File

- Backend baru: `backend/app/Support/ReportDefinition.php`, `backend/app/Services/ReportService.php`, `backend/app/Http/Requests/ReportRequest.php`, `backend/app/Http/Controllers/Api/V1/ReportController.php`, `backend/tests/Feature/ReportTest.php`.
- Backend diubah: `backend/routes/api.php`, `backend/config/cors.php` (`exposed_headers`).
- Frontend baru: `frontend/src/api/reports.js`, `frontend/src/utils/download.js`, folder `frontend/src/pages/reports/` (`ReportsPage`, `ReportFilters`, `ReportSummary`, `ReportTable`, `reportTypes.js`).

## 5. Pengujian

- PHPUnit `tests/Feature/ReportTest.php` (10 test): isi persediaan beserta nilai; hak akses staff/admin; urutan stok menipis; periode dan transaksi batal; perubahan bertanda dan filter jenis; pembelian selesai; penjualan per produk dengan laba; format CSV; CSV injection; jenis tidak dikenal dan rentang terbalik.
- Uji browser 41 cek: angka ringkasan dibandingkan dengan API, filter, ekspor CSV terunduh (nama file, BOM, pemisah, jumlah baris), periode bawaan, rentang terbalik, hak akses, isolasi tenant, tampilan kartu di HP.
- Postman: `Laporan persediaan`, `Laporan barang keluar`, `Laporan tanggal terbalik`, `Ekspor laporan persediaan`.
