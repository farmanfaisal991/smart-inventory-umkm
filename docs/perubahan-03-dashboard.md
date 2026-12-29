# Perubahan Rencana 03 — Dashboard

Melengkapi rancangan dashboard di `tahap-0-analisis-perencanaan.md` (bagian 11 teknologi, 13.4 halaman, 13.5 definisi angka) dan `perubahan-01-penjualan-dan-alasan-stok.md` (bagian 4.7). Jika berbeda, dokumen ini yang berlaku.

## 1. Keputusan Tahap 11 (disetujui 22 Des 2026)

| Kode | Keputusan                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D-1  | `GET /dashboard` mengirim angka ringkasan, data grafik, dan daftar perlu diisi ulang dalam satu respons. Aktivitas terbaru memakai `GET /stock-movements?per_page=5` agar aturan "staff hanya miliknya" tidak ditulis dua kali.                                                                                                                                                                                    |
| D-2  | Kartu stok hanya menghitung produk aktif yang tidak diarsipkan. Kartu Hampir habis/Habis membuka halaman Produk dengan filter `status=active&stock_status=low` atau `out`. Daftar perlu diisi ulang (maks. 5): habis dulu, lalu rasio stok terhadap stok minimum yang terkecil.                                                                                                                                    |
| D-3  | Total stok = jumlah gabungan semua satuan, disertai rincian per satuan (satuan yang stoknya 0 tidak dirinci). Layar menampilkan 3 satuan terbanyak dan jumlah satuan lainnya.                                                                                                                                                                                                                                      |
| D-4  | Barang masuk = stok masuk + pembelian; barang keluar = stok keluar + penjualan; 30 hari terakhir termasuk hari ini, menurut tanggal kejadian. Transaksi yang sudah dibatalkan beserta baris pembaliknya, stok awal, dan penyesuaian opname tidak dihitung. Transaksi produk yang kini nonaktif atau diarsipkan tetap dihitung. Kartu menampilkan jumlah dan banyaknya transaksi.                                   |
| D-5  | Grafik batang masuk (ke atas) vs keluar (ke bawah) per hari dibuat sendiri dengan elemen HTML + Tailwind tanpa library: tiap hari berupa tombol, sehingga angkanya bisa dilihat dengan arahkan kursor, ketuk, atau panah kiri/kanan. Menggantikan Recharts (3.11.3: ±645 KB, ±173 KB gzip — lebih besar dari seluruh aplikasi saat itu, 499 KB / 143 KB gzip); Beranda beserta grafik hanya menambah ±7,6 KB gzip. |
| D-6  | Penjualan hari ini: jumlah nota selesai dan total rupiah; nota batal tidak dihitung. Tanpa `sales.view_all`, hanya nota yang dicatat sendiri.                                                                                                                                                                                                                                                                      |
| D-7  | Ringkasan pembelian (izin `purchases.manage`): jumlah dan nilai pembelian selesai bulan ini menurut tanggal pembelian, serta jumlah draft dari semua bulan.                                                                                                                                                                                                                                                        |
| D-8  | Aktivitas terbaru: 5 riwayat stok terakhir (rencana awal 10). Log aktivitas di luar stok masuk Tahap 14.                                                                                                                                                                                                                                                                                                           |
| D-9  | Nilai persediaan (`dashboard.view_value`), arus barang dan grafik (`stock.history.view_all`), serta pembelian (`purchases.manage`) tidak dikirim tanpa izin terkait. Tidak ada izin baru.                                                                                                                                                                                                                          |
| D-10 | Data dimuat saat Beranda dibuka dan saat kembali ke tab browser; tanpa refresh berkala.                                                                                                                                                                                                                                                                                                                            |

## 2. Ringkasan API (Tahap 11.1)

`GET /dashboard` (izin `dashboard.view`) → `{ data: { today, stock, restock_products, sales_today, movements?, purchases? } }`

- `today`: tanggal hari ini menurut zona waktu toko.
- `stock`: `product_count`, `total_quantity`, `quantity_by_unit[]` (`unit`, `quantity`; terbanyak dulu), `low_stock_count`, `out_of_stock_count`, `inventory_value` (hanya `dashboard.view_value`).
- `restock_products[]` (maks. 5): `id`, `sku`, `name`, `unit`, `current_stock`, `minimum_stock`, `stock_status`.
- `sales_today`: `count`, `total_amount`.
- `movements` (hanya `stock.history.view_all`): `date_from`, `date_to`, `in` dan `out` (`quantity`, `count`), `daily[]` berisi 30 tanggal (`date`, `in`, `out`).
- `purchases` (hanya `purchases.manage`): `month_start`, `completed_count`, `completed_amount`, `draft_count`.
- Angka desimal dikirim sebagai string dengan 2 desimal, sama seperti endpoint lain.

## 3. Pengujian

`tests/Feature/DashboardTest.php` (10 test): ringkasan stok produk aktif dan nilai persediaan; urutan dan batas daftar perlu diisi ulang; barang masuk/keluar 30 hari (batas tanggal, pembatalan, stok awal); zona waktu toko; penjualan hari ini (nota batal, staff); ringkasan pembelian; isi respons sesuai izin; isolasi tenant; wajib login. Postman: `Dashboard` dan `Dashboard staff`.
