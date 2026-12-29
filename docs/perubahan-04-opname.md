# Perubahan Rencana 04 — Stock Opname

Melengkapi rancangan stock opname di `tahap-0-analisis-perencanaan.md` (tabel `stock_opnames`, `stock_opname_items`, dan jenis pergerakan `adjustment`). Jika berbeda, dokumen ini yang berlaku. Tidak ada migration baru; tabel dari Tahap 2 sudah cukup.

## 1. Keputusan

| Kode | Keputusan |
| ---- | --------- |
| O-1  | Dua langkah: hasil hitung disimpan sebagai **draft** (stok belum berubah), lalu **Sesuaikan stok** (status `completed`). Tersedia juga "Simpan & sesuaikan stok" dalam satu permintaan. Draft boleh diubah atau dihapus; opname selesai permanen sebagai jejak. Koreksi atas opname selesai dilakukan dengan opname baru. |
| O-2  | `system_stock` adalah stok yang dilihat pengguna saat menghitung (dikirim frontend), bukan stok saat disimpan. Saat penyesuaian, produk dikunci berurutan menurut id lalu stoknya dibandingkan lagi. Jika ada yang berubah (ada transaksi di antaranya), seluruh penyesuaian ditolak 409 dan tidak ada stok yang berubah. Frontend lalu memuat stok terbaru, menandai produk yang berubah, dan mengosongkan stok fisiknya untuk dihitung ulang. |
| O-3  | Selisih = stok fisik − stok sistem, dihitung server dengan BigDecimal (2 desimal). Selisih ≠ 0 dicatat sebagai pergerakan `adjustment` melalui `StockService` (`stock_opname_id`, catatan = alasan, tanggal = hari ini menurut zona waktu toko). Produk yang sesuai tidak membuat pergerakan. |
| O-4  | Alasan wajib untuk setiap produk yang stoknya berbeda saat menyesuaikan (divalidasi di request dan diperiksa ulang di service untuk draft lama). Draft boleh disimpan tanpa alasan. |
| O-5  | Nomor `OPN-YYYYMM-NNNN`, urut per toko per bulan menurut zona waktu toko. Baris bisnis dikunci saat membuat nomor agar dua permintaan bersamaan tidak mendapat nomor yang sama. |
| O-6  | 1–200 produk per opname, tanpa produk ganda, hanya produk toko sendiri yang tidak diarsipkan. Produk yang diarsipkan setelah dihitung membuat penyesuaian ditolak 422 dengan nama produknya. |
| O-7  | Izin `opname.manage` (owner dan admin). Staff tidak melihat menu, halamannya ditolak, dan API membalas 403. Opname toko lain menghasilkan 404. |
| O-8  | Riwayat Stok menampilkan sumber "Opname OPN-…" yang menuju detail opname; laporan pergerakan menulis nomor opname di kolom "Alasan / sumber". |
| O-9  | Form: tambah semua produk aktif sekaligus (atau per kategori) maupun dicari satu per satu. Stok fisik kosong di awal agar benar-benar dihitung. Kolom alasan baru muncul jika stok berbeda. Progres tampil sebagai "Sudah diisi X dari Y produk · Z berbeda". |
| O-10 | Log aktivitas: `opname.created`, `opname.updated`, `opname.completed`, `opname.deleted`. |

## 2. Ringkasan API

Semua endpoint memerlukan izin `opname.manage`.

| Method | Endpoint | Keterangan |
| ------ | -------- | ---------- |
| GET | `/stock-opnames?status=&search=&per_page=` | Daftar terbaru dulu, beserta `items_count`, `difference_count`, pembuat, dan penyesuai. |
| POST | `/stock-opnames` | Body: `notes?`, `items[]` (`product_id`, `system_stock`, `physical_stock`, `reason?`), `complete?`. 201. |
| GET | `/stock-opnames/{id}` | Detail beserta produk (`current_stock`, `is_archived`), stok sistem, stok fisik, selisih, alasan. |
| PUT | `/stock-opnames/{id}` | Khusus draft; daftar produk diganti seluruhnya. Bisa sekaligus `complete`. |
| POST | `/stock-opnames/{id}/complete` | Menyesuaikan stok draft. |
| DELETE | `/stock-opnames/{id}` | Khusus draft. |

Penolakan aturan bisnis (`OpnameException`): 409 opname sudah selesai; 409 stok berubah sejak dihitung (pesan menyebut produk dan stok sistem terbarunya); 422 alasan belum diisi; 422 produk sudah diarsipkan.

## 3. File

- Backend baru: `backend/app/Services/StockOpnameService.php`, `backend/app/Exceptions/OpnameException.php`, `backend/app/Http/Controllers/Api/V1/StockOpnameController.php`, `backend/app/Http/Requests/StockOpnameRequest.php`, `backend/app/Http/Requests/StockOpnameIndexRequest.php`, `backend/app/Http/Resources/StockOpnameResource.php`, `backend/app/Http/Resources/StockOpnameItemResource.php`, `backend/tests/Feature/StockOpnameTest.php`.
- Backend diubah: `backend/routes/api.php`, `backend/app/Http/Resources/StockMovementResource.php` (sumber `opname`), `backend/app/Http/Controllers/Api/V1/StockMovementController.php`.
- Frontend baru: `frontend/src/api/opname.js` dan folder `frontend/src/pages/opname/` (`OpnamesPage`, `OpnameList`, `OpnameCreatePage`, `OpnameEditPage`, `OpnameDetailPage`, `OpnameForm`, `OpnameItemRow`, `OpnameAdjustments`, `OpnameDifference`, `OpnameStatusBadge`, `CompleteOpnameConfirm`, `DeleteOpnameConfirm`, `opnameStock.js`).
- Frontend diubah: `frontend/src/App.jsx` (route), `frontend/src/pages/movements/MovementList.jsx` (sumber Opname).

## 4. Pengujian

- PHPUnit `tests/Feature/StockOpnameTest.php` (12 test): draft tidak mengubah stok; penyesuaian hanya untuk produk berbeda; draft disesuaikan belakangan; alasan wajib; stok berubah ditolak 409; opname selesai tidak bisa diubah/dihapus; draft diganti/dihapus; produk arsip menolak penyesuaian; staff 403 dan toko lain 404; sumber di riwayat; filter dan penomoran; input tidak valid.
- Uji browser 53 cek (draft → sesuaikan, stok berubah di detail dan form, 409 saat menyimpan, tambah sekaligus/per kategori, hapus draft, hak akses, 320–1280 px).
- Postman: 7 request `Opname …` (stok produk diambil dulu agar request tetap valid berapa pun stoknya).
