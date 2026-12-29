# Tahap 17 — Evaluasi dan Persiapan Pengembangan Lanjutan

Evaluasi per 29 Desember 2026 terhadap tujuan di prompt utama proyek dan `tahap-0-analisis-perencanaan.md`, berdasarkan hasil pengujian di `tahap-15-pengujian.md`.

## 1. Capaian terhadap tujuan proyek

| No | Tujuan | Status | Bukti |
| -- | ------ | ------ | ----- |
| 1 | Mengelola barang dan kategori | Tercapai | Produk (SKU unik per toko, gambar, arsip/pulihkan), kategori |
| 2 | Stok real-time sesuai transaksi | Tercapai | Stok hanya berubah lewat `StockService`; test "stok = jumlah semua pergerakan" |
| 3 | Mencatat barang masuk dan keluar | Tercapai | Stok masuk/keluar dengan alasan, penjualan, pembatalan tercatat |
| 4 | Memantau barang hampir habis | Tercapai | Kartu dan daftar perlu diisi ulang di Beranda, laporan stok menipis |
| 5 | Data supplier | Tercapai | CRUD supplier, arsip, riwayat pembelian per supplier |
| 6 | Pembelian dari supplier | Tercapai | Draft/selesai/batal, stok bertambah sekali, pembatalan dengan pembalikan |
| 7 | Riwayat perubahan stok | Tercapai | Halaman Riwayat Stok + sumber dokumen (pembelian, penjualan, opname) |
| 8 | Laporan persediaan | Tercapai | 7 laporan + ekspor CSV |
| 9 | Pengguna dan hak akses | Tercapai | Owner/Admin/Staf, tambah/nonaktifkan anggota, log aktivitas |
| 10 | Data tiap UMKM terpisah | Tercapai | Scope `business_id` otomatis + test isolasi di setiap modul |

## 2. Standar kualitas akhir

| Kriteria | Status | Catatan |
| -------- | ------ | ------- |
| Seluruh fitur MVP berfungsi | ✔ | Diuji otomatis dan lewat browser |
| Data stok akurat, transaksi punya riwayat | ✔ | Semua perubahan stok lewat satu service dengan database transaction |
| Tidak ada stok negatif | ✔ | Ditolak di service setelah baris produk dikunci |
| Data setiap UMKM terisolasi | ✔ | `TenantIsolationTest` + test 404 tiap modul |
| Hak akses berfungsi | ✔ | Backend (Gate) dan frontend (menu/halaman) |
| API berjalan benar, frontend terhubung | ✔ | 217 test backend, 289 cek browser, 43 `pm.test` |
| Relasi database benar | ✔ | Foreign key dengan aturan hapus yang sesuai (mis. kategori dipakai produk tidak bisa dihapus) |
| Tampilan responsif | ✔ | 320, 390, 768, 1280 px tanpa meluap |
| Validasi dan penanganan error | ✔ | Validasi di frontend dan backend, pesan bahasa Indonesia |
| Tidak ada bug kritis yang belum ditangani | ✔ | Bug B-1 s.d. B-6 di Tahap 15 sudah diperbaiki |
| Pengujian utama dilakukan | ✔ | Lihat Tahap 15 |
| Dapat dijalankan lokal | ✔ | README bagian Menjalankan secara lokal |
| Backup dan restore diuji | ✔ | `db:backup`/`db:restore` diuji pada database uji |
| Berhasil di-deploy ke lingkungan target | Belum | Menunggu akun hosting/domain pemilik proyek (Tahap 16 bagian 11) |

Aplikasi tidak diklaim bebas bug 100%. Yang belum dilakukan: uji penetrasi pihak ketiga, uji beban, dan uji di server produksi.

## 3. Yang sudah baik

- **Akurasi stok terjaga di satu tempat.** Semua jalur (stok masuk/keluar, pembelian, penjualan, opname, pembatalan) memakai `StockService`: baris produk dikunci, stok tidak boleh minus, dan setiap perubahan menghasilkan riwayat. Idempotency key mencegah transaksi tercatat dua kali saat tombol ditekan ulang atau koneksi putus.
- **Multi-tenant aman secara bawaan.** `business_id` tidak pernah diambil dari input; scope otomatis gagal tertutup (tanpa toko aktif = tidak ada data).
- **Biaya rendah.** Tanpa layanan berbayar; grafik dibuat tanpa library; laporan memakai CSV tanpa library spreadsheet.
- **Mudah dipindahkan.** Konfigurasi di `.env`, backup/restore dengan satu perintah, deploy dengan `deploy.sh`.

## 4. Keterbatasan saat ini

| Keterbatasan | Dampak | Usulan |
| ------------ | ------ | ------ |
| Belum ada lupa password lewat email | Anggota yang lupa password harus direset pemilik; pemilik yang lupa password perlu bantuan admin server | Tambahkan reset password via email setelah memilih layanan email (periksa kuota gratis terbaru) |
| Satu akun hanya memakai satu toko di aplikasi | Pemilik dengan beberapa toko perlu akun terpisah | Struktur `business_user` dan `current_business_id` sudah mendukung; tinggal endpoint dan menu ganti toko |
| Ekspor hanya CSV | Belum ada PDF siap cetak | Cetak dari browser atau tambah ekspor PDF |
| Bundle JS 588 KB (164,9 KB gzip) | Pemuatan pertama sedikit lebih lama di jaringan lambat | Pecah per halaman dengan `React.lazy` |
| Belum ada scan barcode | Input produk di penjualan/opname lewat pencarian | Scan barcode memakai kamera HP |
| Belum ada notifikasi stok menipis | Pemilik harus membuka Beranda | Notifikasi email/WhatsApp (perlu biaya layanan) |
| Uji browser dijalankan dengan skrip lokal | Belum otomatis di setiap push | CI (mis. GitHub Actions) untuk PHPUnit, lint, dan build |

## 5. Risiko dan mitigasi

| Risiko | Mitigasi |
| ------ | -------- |
| Free tier dihentikan atau berubah (contoh: Aiven MySQL dihentikan 21 Des 2026) | Pakai pilihan B1 untuk data sungguhan; aplikasi tidak terikat layanan tertentu |
| Data hilang karena server rusak | Backup harian otomatis + salinan mingguan di luar server + uji restore berkala |
| Kerentanan dependensi baru | Jalankan `composer audit` dan `npm audit` sebelum setiap deploy, perbarui dalam versi mayor yang sama |
| Pengguna salah input stok | Pembatalan transaksi tercatat dan stock opname untuk menyesuaikan stok |

## 6. Rencana pengembangan lanjutan

1. **Prioritas 1 — sebelum dipakai toko pertama:** deploy pilihan B1 dengan domain sendiri, pemantauan uptime, prosedur backup mingguan ke luar server, dan reset password lewat email.
2. **Prioritas 2 — kenyamanan harian:** code splitting, scan barcode, cetak nota dan laporan (PDF), pencarian produk lebih cepat di kasir.
3. **Prioritas 3 — menuju SaaS:** ganti toko dalam satu akun, paket langganan dan pembayaran, panel super admin, batas kuota per paket, CI otomatis, dan uji beban.

## 7. Pelajaran dari proyek

- Pengujian di browser sungguhan menemukan bug yang lolos dari test otomatis (ekspor CSV kosong), karena lingkungan console berbeda dengan request HTTP.
- Aturan penting (stok, tenant, hak akses) sebaiknya ditegakkan di satu tempat di backend; frontend hanya menyesuaikan tampilan.
- Harga dan kuota layanan harus selalu dicek ulang sebelum dipakai; layanan yang dulu gratis bisa berubah dalam hitungan bulan.
