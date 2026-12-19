# Perubahan Rencana 01 — Penjualan dan Alasan Stok

**Tanggal:** 11 Des 2026
**Asal perubahan:** masukan pembimbing PKL — stok bertambah lewat pembelian, maka stok berkurang terutama lewat penjualan.
**Mengubah:** `docs/tahap-0-analisis-perencanaan.md` bagian 3.2 (hak akses), 4 (fitur), 5.2 (alur harian), 9–10 (ERD dan tabel), 12 (endpoint), 13 (halaman dan dashboard), 15 (pengujian), dan 18 (urutan tahap). Jika isinya berbeda, dokumen ini yang berlaku.
**Belum mengubah kode.** Perubahan diterapkan saat tahap terkait dikerjakan (Tahap 7 dan Tahap 9).

---

## 1. Model barang masuk dan keluar

| | Barang **masuk** (+) | Barang **keluar** (−) |
|---|---|---|
| Transaksi dengan pihak luar | **Pembelian** (dari supplier) | **Penjualan** (ke pembeli) — *modul baru* |
| Pencatatan manual | **Stok masuk** + alasan (bagian 2) | **Stok keluar** + alasan (bagian 3) |
| Pemeriksaan fisik | **Stock opname** — selisih bisa + atau − | |
| Membatalkan catatan yang salah | **Pembalikan** — transaksi lama tidak dihapus | |

Aturan agar satu kejadian tidak tercatat dua kali:

- Penjualan **hanya** dicatat lewat menu Penjualan. Alasan "Terjual" dihapus dari Stok keluar.
- Pembelian (termasuk belanja tunai di pasar) dicatat lewat menu Pembelian agar harga beli ikut tersimpan. Supplier boleh dikosongkan untuk belanja tanpa supplier tetap; kolom `purchase_orders.supplier_id` dibuat nullable lewat migration baru di Tahap 8.
- Tidak ada alasan "Koreksi". Salah input diperbaiki dengan **pembalikan**; selisih hitung fisik diperbaiki dengan **stock opname**. Dengan begitu jejak audit tetap jelas.
- Alasan wajib dipilih pada stok masuk dan stok keluar. Alasan **Lainnya** wajib disertai catatan.

## 2. Alasan stok masuk (baru: enum `StockInReason`)

| Kode | Label | Contoh |
|---|---|---|
| `production` | Hasil produksi sendiri | UMKM membuat kue, sambal, kerajinan |
| `supplier_bonus` | Bonus dari supplier | beli 10 gratis 1 |
| `customer_return` | Retur dari pembeli | barang dikembalikan dan masih layak jual |
| `consignment_in` | Barang titipan (konsinyasi) | kue titipan tetangga untuk dijual |
| `gift` | Hadiah / pemberian | sampel gratis, hibah |
| `found` | Barang ditemukan kembali | sebelumnya tercatat hilang |
| `other` | Lainnya | catatan wajib diisi |

## 3. Alasan stok keluar (enum `StockOutReason` diperbarui)

| Kode | Label | Contoh |
|---|---|---|
| `damaged` | Rusak / cacat | kemasan sobek, pecah |
| `expired` | Kedaluwarsa | melewati tanggal kedaluwarsa |
| `lost` | Hilang | tidak ditemukan saat dicari |
| `own_use` | Dipakai sendiri | keperluan toko atau pribadi |
| `production_material` | Bahan produksi | tepung dipakai membuat kue |
| `free_giveaway` | Diberikan gratis | sampel, promosi, donasi |
| `return_supplier` | Retur ke supplier | barang cacat dikembalikan |
| `consignment_return` | Titipan dikembalikan ke penitip | kue titipan yang tidak laku |
| `other` | Lainnya | catatan wajib diisi |

`sold` (Terjual) **dihapus**. Belum ada data stok keluar yang memakai kode ini, jadi aman diubah saat Tahap 7.

Catatan barang titipan: nilai persediaan dihitung dari harga beli produk. Untuk titipan, isi harga beli dengan harga setor ke penitip.

Dampak ke kode yang sudah ada (dikerjakan di Tahap 7):

- Kolom `stock_movements.reason` (VARCHAR 30) tetap dipakai untuk alasan masuk maupun keluar, jadi struktur tabel tidak berubah.
- Cast `'reason' => StockOutReason::class` di model `StockMovement` harus diganti. Nilai alasan masuk (mis. `production`) bukan anggota `StockOutReason`, sehingga akan error saat data dibaca.

## 4. Modul Penjualan

### 4.1 Ruang lingkup

**Termasuk:**

- Satu nota berisi satu atau beberapa barang.
- Tanggal, nama pembeli (opsional), dan catatan.
- Harga jual terisi otomatis dari produk dan boleh diubah per barang.
- Subtotal dan total dihitung otomatis.
- Pembatalan (owner/admin) yang mengembalikan stok lewat pembalikan.
- Laporan penjualan: jumlah terjual, omzet, dan perkiraan laba.

**Tidak termasuk (bisa menjadi pengembangan lanjutan):** cetak struk, pembayaran dan kembalian, diskon nota, pajak, data pelanggan, piutang, retur sebagian dari satu nota.

Sementara itu, barang yang dikembalikan pembeli dicatat lewat Stok masuk → Retur dari pembeli. Stok kembali, tetapi omzet di laporan penjualan tidak berkurang. Jika seluruh nota batal, gunakan Batalkan penjualan.

### 4.2 Aturan bisnis

1. Penjualan langsung berstatus **selesai** (tanpa draft) karena terjadi saat itu juga.
2. Disimpan dalam **satu database transaction**. Jika stok salah satu barang tidak cukup, seluruh nota ditolak dan tidak ada stok yang berubah.
3. Setiap barang dicatat sebagai pergerakan stok bertipe `sale` lewat `StockService`, dengan penguncian baris produk.
4. Produk harus milik toko sendiri, aktif, dan tidak diarsipkan. Satu produk hanya boleh muncul sekali dalam satu nota.
5. `idempotency_key` mencegah nota tersimpan dua kali saat tombol Simpan ditekan berulang atau koneksi terputus.
6. Harga beli saat transaksi disimpan (`unit_cost`) agar perkiraan laba tidak berubah ketika harga beli produk diubah kemudian.
7. Pembatalan membutuhkan alasan, membuat pergerakan `reversal` untuk setiap barang, dan hanya bisa dilakukan sekali.

### 4.3 Perubahan database (migration baru)

**`sales`**

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | PK | |
| business_id | FK | |
| sale_number | VARCHAR(30) | Nomor nota, mis. `PJ-20261211-0001`. Nomor urut per hari (pembelian per bulan: `PO-YYYYMM-NNNN`) karena penjualan jauh lebih sering. `UNIQUE(business_id, sale_number)` |
| sale_date | DATE | Tanggal transaksi |
| customer_name | VARCHAR(100) NULL | |
| notes | VARCHAR(255) NULL | |
| status | VARCHAR(20) | `completed` / `cancelled` |
| total_amount | DECIMAL(15,2) | |
| idempotency_key | CHAR(36) NULL | UUID dari frontend. `UNIQUE(business_id, idempotency_key)` |
| created_by | FK users | |
| cancelled_by | FK users NULL | |
| cancelled_at | TIMESTAMP NULL | |
| cancel_reason | VARCHAR(255) NULL | |
| created_at, updated_at | | |

**`sale_items`**

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | PK | |
| sale_id | FK sales | |
| product_id | FK products (RESTRICT) | `UNIQUE(sale_id, product_id)` |
| quantity | DECIMAL(12,2) | `CHECK (quantity > 0)` |
| unit_price | DECIMAL(15,2) | Harga jual saat transaksi |
| unit_cost | DECIMAL(15,2) | Harga beli saat transaksi |
| subtotal | DECIMAL(15,2) | quantity × unit_price |
| created_at, updated_at | | |

**`stock_movements`**

- Kolom baru `sale_id` (FK sales, nullable, RESTRICT).
- Tipe baru `sale` (enum `MovementType::Sale`, label "Penjualan").

### 4.4 Hak akses (`config/permissions.php`)

| Izin | Owner | Admin | Staff | Keterangan |
|---|---|---|---|---|
| `sales.record` | ✓ | ✓ | ✓ | Mencatat penjualan |
| `sales.view_all` | ✓ | ✓ | | Staff hanya melihat penjualan yang ia catat |
| `sales.cancel` | ✓ | ✓ | | Membatalkan penjualan |

Perkiraan laba hanya tampil untuk role dengan izin `products.view_cost`.

`sales.record` sudah ditambahkan lebih awal (11 Des 2026) agar menu Penjualan tampil. `sales.view_all` dan `sales.cancel` ditambahkan di Tahap 9 bersama endpoint-nya.

### 4.5 Endpoint API

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | /sales | Daftar (filter tanggal, status, nomor nota/pembeli; pagination) |
| POST | /sales | Simpan nota penjualan |
| GET | /sales/{id} | Detail nota |
| POST | /sales/{id}/cancel | Batalkan nota (wajib alasan) |

### 4.6 Halaman dan navigasi

| Route | Halaman |
|---|---|
| /sales | Daftar penjualan: kartu di HP, tabel di desktop |
| /sales/new | Form nota: cari produk, jumlah, harga, total berjalan |
| /sales/:id | Detail nota dan tombol Batalkan |

- Sidebar: bagian **Pembelian** diganti menjadi **Transaksi**, berisi Penjualan, Pembelian, dan Supplier.
- Navigasi bawah HP: Beranda, Produk, **Penjualan**, Stok, Menu. Laporan dibuka lewat Menu.
- Menu di atas sudah dipasang lebih awal (11 Des 2026). Route `/sales` menampilkan halaman sementara sampai Tahap 9.
- Halaman **Stok** menjadi pusat pencatatan: tombol Penjualan, Pembelian (owner/admin), Stok masuk, dan Stok keluar.
- Form Stok keluar menampilkan petunjuk "Barang terjual? Catat lewat Penjualan", dan form Stok masuk menampilkan "Barang dari supplier? Catat lewat Pembelian", masing-masing dengan tautan.

### 4.7 Dashboard dan laporan

- Dashboard: kartu **Penjualan hari ini** (jumlah nota dan nilai). "Total barang keluar" ikut menghitung penjualan.
- Laporan baru: **Laporan penjualan** per periode dan per produk — jumlah terjual, omzet, perkiraan laba.

## 5. Test case tambahan

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| SAL-01 | Nota berisi 2 barang | Stok kedua barang berkurang; 2 pergerakan `sale`; total benar |
| SAL-02 | Stok salah satu barang tidak cukup | 422; tidak ada stok yang berubah |
| SAL-03 | Kirim ulang dengan `idempotency_key` yang sama | Nota hanya tersimpan sekali |
| SAL-04 | Batalkan nota | Stok kembali; pergerakan `reversal`; status `cancelled` |
| SAL-05 | Batalkan nota yang sudah dibatalkan | Ditolak |
| SAL-06 | Staff membatalkan nota | 403; staff hanya melihat nota miliknya |
| SAL-07 | Produk toko lain, diarsipkan, atau nonaktif | 422 |
| SAL-08 | Dua penjualan bersamaan atas stok terakhir | Hanya satu yang berhasil |
| STK-11 | Stok keluar dengan alasan `sold` | 422 (tidak tersedia lagi) |
| STK-12 | Stok masuk/keluar dengan alasan "Lainnya" tanpa catatan | 422 |
| PO-08 | Pembelian tanpa supplier | Tersimpan; stok bertambah saat diselesaikan |
| RPT-03 | Laporan penjualan | Jumlah terjual, omzet, dan perkiraan laba sesuai data; nota batal tidak dihitung |

## 6. Urutan tahap terbaru

Penjualan disisipkan tepat setelah Pembelian karena polanya mirip (nota, daftar barang, batal). Tahap setelahnya bergeser satu nomor.

| Tahap | Isi |
|---|---|
| 0–4 | Selesai |
| 5 | Produk & kategori (sedang berjalan) |
| 6 | Supplier |
| 7 | Stok masuk & keluar (+ pembalikan) — **alasan diperluas** |
| 8 | Pembelian — supplier boleh dikosongkan |
| **9** | **Penjualan (baru)** |
| 10 | Riwayat pergerakan stok |
| 11 | Dashboard |
| 12 | Stock opname |
| 13 | Laporan (+ laporan penjualan) |
| 14 | Manajemen pengguna & pengaturan bisnis |
| 15 | Pengujian menyeluruh & perbaikan bug |
| 16 | Deployment (+ uji backup/restore) |
| 17 | Evaluasi & pengembangan lanjutan |

---

## 7. Keputusan Tahap 9 (disetujui 18 Des 2026)

Melengkapi bagian 4. Jika berbeda, bagian ini yang berlaku.

| Kode | Keputusan |
|---|---|
| J-1 | Nomor nota `PJ-YYYYMMDD-NNNN`, urut per toko per hari. Tanggal di nomor = tanggal nota **dicatat** (zona waktu toko), sama seperti pembelian, bukan tanggal penjualan. |
| J-2 | Tanggal penjualan: bawaan hari ini, boleh mundur paling lama 30 hari, tidak boleh tanggal depan. Dipakai sebagai `movement_date`. |
| J-3 | Harga jual bawaan dari `products.selling_price`; wajib diisi, boleh 0. Mengubah harga di nota tidak mengubah harga jual produk. |
| J-4 | Jumlah awal 1 saat produk ditambahkan di form (frontend). Desimal maksimal 2 angka. |
| J-5 | Stok diperiksa ulang di server setelah produk dikunci. Stok kurang atau produk tidak tersedia → 422 per barang (`items.N.quantity` / `items.N.product_id`); seluruh nota ditolak. |
| J-6 | Simpan tanpa dialog konfirmasi; setelah tersimpan tampil detail nota dan tombol "Catat penjualan lagi" (frontend). |
| J-7 | Tanpa `sales.view_all` (staff): daftar dan detail hanya nota yang ia catat; nota lain → 404. Staff tidak dapat membatalkan. Harga beli dan perkiraan laba tidak dikirim. |
| J-8 | Pembatalan: izin `sales.cancel` (owner, admin), alasan wajib (maks. 255). Stok dikembalikan lewat pergerakan `reversal` yang menunjuk ke pergerakan `sale` asal dan nota yang sama. Nota yang sudah dibatalkan → 409; produk yang sudah diarsipkan → 422 (pulihkan dulu). |
| J-9 | Perkiraan laba (detail, izin `products.view_cost`) = total − Σ(jumlah × `unit_cost`), memakai harga beli saat transaksi. |
| J-10 | Daftar: urut tanggal penjualan terbaru; filter `status`, `date_from`, `date_to`, `search` (nomor nota atau nama pembeli). |
| J-11 | 1–100 barang per nota, produk aktif dan tidak diarsipkan, tidak boleh dobel; nama pembeli maks. 100, catatan maks. 255 karakter. |

**Ringkasan API (Tahap 9.1):**

- `GET /sales` — parameter `status` (`completed`/`cancelled`), `date_from`, `date_to` (format `YYYY-MM-DD`), `search`, `per_page` (maks. 100).
- `POST /sales` — `{ sale_date, customer_name?, notes?, items: [{ product_id, quantity, unit_price }], idempotency_key }`. 201 untuk nota baru, 200 untuk kiriman ulang dengan `idempotency_key` yang sama.
- `GET /sales/{id}` — detail beserta barang; `estimated_profit` dan `items.*.unit_cost` hanya untuk izin `products.view_cost`.
- `POST /sales/{id}/cancel` — `{ reason }`.
- Pergerakan stok bertipe `sale` tidak dapat dibatalkan dari riwayat stok; hanya lewat pembatalan nota.

**Pengujian:** `tests/Feature/SaleTest.php` (14 test, SAL-01 s.d. SAL-07). SAL-08 diuji dengan dua server paralel: stok terakhir, kiriman ganda dengan kode sama, pembatalan ganda, dan dua nota dengan urutan barang terbalik (masing-masing 5 putaran, semua sesuai).
