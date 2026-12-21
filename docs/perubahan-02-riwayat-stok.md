# Perubahan Rencana 02 — Riwayat Stok

Melengkapi rancangan riwayat stok di `tahap-0-analisis-perencanaan.md`. Jika berbeda, dokumen ini yang berlaku.

## 1. Keputusan Tahap 10 (disetujui 21 Des 2026)

| Kode | Keputusan                                                                                                                                                                                                                                                                                                 |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R-1  | Owner dan admin (`stock.history.view_all`) melihat seluruh riwayat toko; staff hanya pergerakan yang ia catat sendiri. Dibatasi di backend.                                                                                                                                                               |
| R-2  | `GET /stock-movements`: filter `product_id`, `search` (nama/SKU produk), `type`, `date_from`, `date_to`, `user_id` (khusus owner/admin), `per_page` (bawaan 15, maks. 100). Filter selalu di dalam data toko aktif; id toko lain menghasilkan daftar kosong. Riwayat produk yang diarsipkan tetap tampil. |
| R-3  | Urutan: terakhir dicatat lebih dulu agar stok sebelum → sesudah berurutan. Filter tanggal memakai tanggal kejadian (`movement_date`).                                                                                                                                                                     |
| R-4  | Isi baris: tanggal kejadian, produk (nama, SKU, status arsip, stok saat ini), jenis dan alasan, perubahan bertanda, stok sebelum → sesudah, pencatat dan waktu dicatat, catatan.                                                                                                                          |
| R-5  | `source`: dokumen asal (`purchase` → nomor PO, `sale` → nomor nota); `null` untuk transaksi manual. Opname ditambahkan di tahap Stock Opname.                                                                                                                                                             |
| R-6  | `reversal` pada baris asli yang sudah dibatalkan (alasan, pembatal, waktu); `reversed_movement` pada baris pembalikan (jenis dan tanggal transaksi asli).                                                                                                                                                 |
| R-7  | `can_reverse` dihitung backend: stok awal/masuk/keluar, belum dibatalkan, produk tidak diarsipkan, dan izin `stock.reverse`. Penjualan dan pembelian dibatalkan dari dokumennya. Tanpa batas waktu.                                                                                                       |
| R-8  | Dialog pembatalan menampilkan dampak pada stok saat ini; alasan wajib (maks. 255). 409 jika sudah dibatalkan; 422 jika stok akan minus atau produk diarsipkan. Tanggal pembalikan = hari pembatalan.                                                                                                      |
| R-9  | Filter layar: cari produk, jenis, rentang tanggal, dan produk dari detail produk. Dropdown pengguna menyusul di Tahap 14.                                                                                                                                                                                 |
| R-10 | Detail produk menampilkan 10 riwayat terakhir dan tautan ke riwayat lengkap produk itu.                                                                                                                                                                                                                   |
| R-11 | Tanda +/− dengan warna lembut; kartu di HP, tabel mulai 768 px.                                                                                                                                                                                                                                           |
| R-12 | Di luar cakupan: ekspor (Tahap Laporan), halaman detail per pergerakan, filter pengguna, pembatalan opname.                                                                                                                                                                                               |

## 2. Ringkasan API (Tahap 10.1)

- `GET /stock-movements` — parameter sesuai R-2; setiap baris berisi data R-4 sampai R-7.
- `POST /stock-movements/{id}/reverse` — tidak berubah: `{ notes }`, khusus izin `stock.reverse`.
- Jenis yang dapat dibatalkan dipindah ke `MovementType::isReversibleFromHistory()` agar endpoint pembatalan dan `can_reverse` memakai aturan yang sama.

## 3. Pengujian

`tests/Feature/StockMovementHistoryTest.php` (13 test): urutan dan isi baris, isolasi toko, batasan staff, filter pencatat, filter jenis/produk/tanggal, pencarian (termasuk produk diarsipkan dan karakter `%`), validasi filter, dokumen asal pembelian/penjualan, status pembatalan, `can_reverse`, pagination, jumlah query tetap (tanpa N+1), dan akses tanpa login. Total test backend: 153.
