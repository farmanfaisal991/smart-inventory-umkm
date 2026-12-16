# TAHAP 0 — ANALISIS DAN PERENCANAAN
# Smart Inventory Management untuk UMKM

> Versi dokumen: 1.0 — 30 November 2026
> Status: **Disetujui 1 Desember 2026** — keputusan K-01 s.d. K-13 dan usulan urutan tahapan (bagian 18) diterima; dapat disesuaikan seiring pengembangan.
> Perubahan setelah disetujui: [Perubahan 01 — Penjualan dan alasan stok](perubahan-01-penjualan-dan-alasan-stok.md) (11 Des 2026). Jika isinya berbeda, dokumen perubahan yang berlaku.
> Diagram ditulis dalam format **Mermaid**. Diagram akan tampil sebagai gambar di GitHub, atau di VS Code dengan ekstensi *Markdown Preview Mermaid Support*. Untuk laporan/skripsi, diagram bisa digambar ulang di draw.io dengan isi yang sama.

---

## Daftar Isi

1. Analisis kebutuhan
2. Konsep sistem
3. Aktor dan hak akses
4. Fitur MVP dan fitur tahap kedua
5. Alur kerja utama
6. Use Case Diagram
7. Activity Diagram transaksi stok
8. Flowchart stok masuk dan stok keluar
9. ERD (Entity Relationship Diagram)
10. Penjelasan seluruh tabel database
11. Arsitektur frontend, backend, dan database
12. Rancangan endpoint API
13. Rancangan halaman dan UI/UX
14. Rekomendasi teknologi dan versinya
15. Rencana pengujian
16. Strategi deployment zero-budget dan low-budget
17. Keputusan teknis yang perlu disetujui
18. Penyesuaian urutan tahapan
19. Glosarium istilah teknis

---

## 1. Analisis Kebutuhan

### 1.1 Masalah yang ingin diselesaikan

Banyak toko kecil masih mencatat stok di buku tulis, Excel, atau sekadar ingatan. Akibatnya:

| Masalah | Dampak bagi toko |
|---|---|
| Stok tidak diketahui pasti | Barang ternyata habis saat pembeli datang, kehilangan penjualan |
| Tidak ada riwayat perubahan stok | Sulit melacak barang hilang, rusak, atau salah catat |
| Pembelian ke supplier tidak tercatat rapi | Lupa sudah pesan apa, harga beli berapa, ke siapa |
| Banyak orang mencatat di tempat berbeda | Data tidak sinkron antara pemilik dan pegawai |
| Tidak ada laporan | Pemilik tidak tahu nilai uang yang "tertahan" di gudang |

### 1.2 Tujuan sistem

1. Menjadi **satu sumber kebenaran** (single source of truth) untuk data stok setiap toko.
2. Setiap perubahan stok **wajib** lewat transaksi yang tercatat, sehingga stok selalu bisa ditelusuri.
3. Memberi peringatan barang hampir habis dan habis.
4. Mencatat pembelian ke supplier dan otomatis menambah stok ketika pembelian selesai.
5. Memisahkan data setiap UMKM secara ketat (multi-tenant).
6. Mudah dipakai dari HP oleh pemilik toko yang tidak berlatar belakang teknologi.
7. Murah dijalankan, dan bisa dikembangkan menjadi produk SaaS.

### 1.3 Kebutuhan fungsional (apa yang harus bisa dilakukan sistem)

| Kode | Kebutuhan |
|---|---|
| F-01 | Registrasi UMKM baru sekaligus membuat akun owner |
| F-02 | Login, logout, melihat profil, proteksi halaman |
| F-03 | Pembatasan akses berdasarkan role (owner/admin/staff) |
| F-04 | Dashboard ringkasan stok, nilai persediaan, grafik, aktivitas terbaru |
| F-05 | CRUD kategori |
| F-06 | CRUD produk + pencarian, filter, pagination, pengurutan |
| F-07 | Stok awal produk dicatat sebagai pergerakan stok |
| F-08 | Transaksi stok masuk dan stok keluar |
| F-09 | Pembatalan (pembalikan) transaksi stok tanpa menghapus riwayat |
| F-10 | CRUD supplier |
| F-11 | Pembelian barang: draft → completed / cancelled |
| F-12 | Riwayat pergerakan stok dengan filter |
| F-13 | Stock opname (penyesuaian stok fisik) |
| F-14 | Laporan + ekspor CSV |
| F-15 | Manajemen pengguna dalam bisnis (tambah, ubah role, nonaktifkan) |
| F-16 | Pengaturan profil bisnis (nama, logo, alamat, kontak) |
| F-17 | Log aktivitas penting |

### 1.4 Kebutuhan non-fungsional (kualitas yang harus dipenuhi)

| Kode | Kategori | Kebutuhan |
|---|---|---|
| NF-01 | Keamanan | Data bisnis lain tidak bisa diakses walaupun ID di URL/request diubah |
| NF-02 | Keamanan | Password di-hash (bcrypt/argon2 bawaan Laravel) |
| NF-03 | Akurasi | Stok tidak pernah negatif; dijaga di aplikasi **dan** di database (CHECK constraint) |
| NF-04 | Akurasi | Perubahan stok memakai database transaction + row locking |
| NF-05 | Akurasi | Pengiriman ulang request tidak menggandakan perubahan stok (idempotency) |
| NF-06 | Audit | Riwayat stok tidak bisa dihapus/diedit; koreksi lewat transaksi baru |
| NF-07 | Usability | Responsif; prioritas smartphone; tabel lebar berubah menjadi kartu di HP |
| NF-08 | Performa | Halaman daftar memakai pagination; kolom pencarian diberi index |
| NF-09 | Biaya | Seluruh tools gratis/open-source; bisa jalan lokal tanpa biaya |
| NF-10 | Portabilitas | Konfigurasi lewat `.env`; bisa pindah hosting; ada prosedur backup/restore |
| NF-11 | Maintainability | Kode sederhana, struktur folder jelas, ada automated test untuk fitur kritis |

### 1.5 Ruang lingkup MVP

**Termasuk MVP:** semua kebutuhan F-01 s.d. F-17.

**Tidak termasuk MVP** (sengaja dibatasi agar fokus):

- Kasir/POS dan pencatatan penjualan lengkap (stok keluar dicatat manual dengan alasan "terjual", "rusak", dll).
- Perhitungan HPP/akuntansi (FIFO, rata-rata tertimbang). Nilai persediaan = estimasi `stok × harga beli acuan`.
- Multi-gudang, barcode, notifikasi, PWA, WhatsApp, AI (lihat fitur tahap kedua).
- Langganan berbayar/billing SaaS.
- Reset password via email (butuh layanan email; lihat keputusan K-10).
- Pindah-pindah bisnis di UI (struktur database sudah mendukung, UI belum).

### 1.6 Asumsi

| Asumsi | Alasan |
|---|---|
| Satu toko = satu lokasi stok | Multi-gudang masuk tahap kedua |
| Mata uang Rupiah, zona waktu default Asia/Jakarta | Target UMKM Indonesia; zona waktu bisa diubah per bisnis |
| Satu transaksi stok masuk/keluar = satu produk | Sesuai spesifikasi; transaksi multi-produk ada di Pembelian dan Opname |
| Jumlah stok boleh desimal (misalnya 2,5 kg) | Toko sembako menjual per kg/liter (lihat keputusan K-02) |
| Pengguna punya koneksi internet saat memakai aplikasi | Mode offline masuk tahap kedua (PWA) |

---

## 2. Konsep Sistem

### 2.1 Gambaran besar

```mermaid
flowchart LR
    U["Pengguna<br/>(HP / Laptop)"] -->|"membuka"| FE["Frontend React<br/>(tampilan)"]
    FE -->|"request HTTPS + token<br/>format JSON"| BE["Backend Laravel<br/>(REST API + aturan bisnis)"]
    BE -->|"query SQL aman<br/>(Eloquent)"| DB[("MySQL<br/>database")]
    BE -->|"response JSON"| FE
```

- **Frontend** hanya menampilkan data dan mengirim permintaan. Frontend **tidak dipercaya** untuk keamanan.
- **Backend** adalah "satpam dan akuntan": memeriksa siapa pengguna, bisnisnya apa, role-nya apa, apakah datanya valid, lalu menyimpan perubahan dengan aman.
- **Database** menyimpan data dan menjadi lapisan pertahanan terakhir lewat foreign key, unique constraint, dan CHECK constraint.

### 2.2 Konsep multi-tenant (shared database + `business_id`)

Semua UMKM memakai **satu database yang sama**, tetapi setiap baris data milik UMKM diberi kolom `business_id`.

Contoh tabel `products`:

| id | business_id | sku | name |
|---|---|---|---|
| 1 | 1 (Toko A) | BRS-5 | Beras 5 kg |
| 2 | 2 (Toko B) | BRS-5 | Beras Premium 5 kg |
| 3 | 1 (Toko A) | MYK-1 | Minyak 1 L |

SKU `BRS-5` boleh sama karena berbeda bisnis (unique constraint gabungan `business_id + sku`).

**Bagaimana backend memastikan Toko A tidak melihat data Toko B?**

1. Pengguna login → mendapat token.
2. Setiap request membawa token → Laravel Sanctum tahu siapa penggunanya.
3. Middleware `EnsureActiveBusiness` menentukan **bisnis aktif** dari data server (`users.current_business_id`) lalu memastikan pengguna adalah anggota aktif bisnis itu di tabel `business_user`.
4. Semua model milik bisnis memakai **global scope** (`BelongsToBusiness`) yang otomatis menambahkan `WHERE business_id = <bisnis aktif>` ke setiap query.
5. Saat membuat data baru, `business_id` **diisi otomatis oleh server**, bukan dari request. Field `business_id` dari request diabaikan.
6. Jika pengguna mengakses `/api/v1/products/2` padahal produk 2 milik bisnis lain → query tidak menemukan data → response **404 Not Found** (bukan 403, supaya tidak membocorkan bahwa data itu ada).
7. Relasi antar data juga divalidasi: `category_id` atau `supplier_id` yang dikirim harus milik bisnis yang sama (`Rule::exists(...)->where('business_id', ...)`).

### 2.3 Konsep stok: "buku besar" pergerakan stok

Stok **tidak pernah** diubah langsung. Setiap perubahan stok = satu baris baru di `stock_movements` (seperti mutasi rekening bank).

```
Stok akhir = Stok awal + Total stok masuk − Total stok keluar (± penyesuaian ± pembalikan)
```

Contoh riwayat Beras 5 kg:

| Waktu | Jenis | Perubahan | Sebelum | Sesudah |
|---|---|---|---|---|
| 1 Des 08:00 | Stok awal | +20 | 0 | 20 |
| 1 Des 10:00 | Stok keluar (terjual) | −3 | 20 | 17 |
| 2 Des 09:00 | Pembelian PO-0001 | +10 | 17 | 27 |
| 3 Des 17:00 | Penyesuaian (opname, 1 karung sobek) | −1 | 27 | 26 |

Kolom `products.current_stock` menyimpan angka terakhir (26) agar daftar produk cepat ditampilkan. Angka ini **hanya** boleh diubah oleh satu class, `StockService`, di dalam database transaction yang sama dengan pembuatan baris `stock_movements`. Aturan konsistensinya:

```
products.current_stock = SUM(stock_movements.quantity_change) untuk produk tersebut
```

Aturan ini akan diuji otomatis (test rekonsiliasi), dan akan ada perintah `php artisan stock:verify` untuk memeriksa data nyata.

### 2.4 Konsep keamanan transaksi bersamaan (concurrency)

Masalah: dua pegawai mencatat stok keluar 4 unit secara bersamaan, padahal stok hanya 5.

```mermaid
sequenceDiagram
    participant A as Staff A
    participant B as Staff B
    participant API as Laravel (StockService)
    participant DB as MySQL
    A->>API: Keluar 4 unit
    B->>API: Keluar 4 unit
    API->>DB: BEGIN; SELECT ... FOR UPDATE (produk) [request A]
    Note over DB: Baris produk dikunci untuk A
    API->>DB: SELECT ... FOR UPDATE [request B] -> menunggu
    API->>DB: stok 5 - 4 = 1, simpan movement, COMMIT [A]
    Note over DB: Kunci dilepas, B baru membaca stok = 1
    API->>DB: stok 1 - 4 < 0 -> ROLLBACK [B]
    API-->>A: 201 Berhasil (stok 1)
    API-->>B: 422 Stok tidak mencukupi (sisa 1)
```

- `DB::transaction()` → semua langkah berhasil bersama atau batal bersama.
- `lockForUpdate()` → baris produk dikunci sampai transaksi selesai, sehingga request kedua membaca angka terbaru.
- Jika transaksi melibatkan banyak produk (pembelian, opname), produk dikunci **berurutan berdasarkan id** untuk mencegah *deadlock* (dua transaksi saling menunggu).
- Lapisan terakhir: CHECK constraint `current_stock >= 0` di MySQL.

### 2.5 Konsep idempotency (anti-dobel)

Masalah: sinyal HP lemah, pengguna menekan "Simpan" dua kali → stok berkurang dua kali.

Solusi berlapis:

1. **Frontend**: tombol dinonaktifkan selama proses simpan.
2. **Stok masuk/keluar**: setiap form membuat `idempotency_key` (UUID acak) satu kali. Kolom ini unik per bisnis di `stock_movements`. Request kedua dengan kunci sama tidak membuat baris baru; server mengembalikan transaksi yang sudah tersimpan.
3. **Pembelian & opname**: perubahan status memakai *state machine*. Saat "Selesaikan", baris pembelian dikunci lalu dicek: hanya status `draft` yang boleh menjadi `completed`. Request kedua mendapati status sudah `completed` → ditolak (409 Conflict), stok tidak bertambah lagi.

---

## 3. Aktor dan Hak Akses

### 3.1 Aktor

| Aktor | Deskripsi |
|---|---|
| Pengunjung | Belum login. Hanya bisa registrasi dan login |
| Owner | Pemilik UMKM. Akses penuh pada bisnisnya |
| Admin | Pengelola operasional. Mengelola data master dan stok |
| Staff | Pegawai. Melihat produk dan mencatat stok |
| Sistem | Proses otomatis: hitung stok, catat riwayat, catat log |
| *(Nanti)* Super Admin SaaS | Pengelola platform; **tidak dibuat di MVP** |

Role disimpan di tabel `business_user`, bukan di `users`. Artinya satu orang bisa menjadi owner di Toko A dan staff di Toko B (fondasi untuk multi-bisnis).

### 3.2 Matriks hak akses MVP

Keterangan: ✅ boleh, 👁 hanya melihat, ❌ tidak boleh.

| Fitur / Aksi | Owner | Admin | Staff |
|---|:-:|:-:|:-:|
| Dashboard | ✅ | ✅ | 👁 ringkasan stok (tanpa nilai rupiah) |
| Produk: lihat | ✅ | ✅ | ✅ (harga beli disembunyikan) |
| Produk: tambah/edit/hapus | ✅ | ✅ | ❌ |
| Kategori: lihat | ✅ | ✅ | ✅ |
| Kategori: tambah/edit/hapus | ✅ | ✅ | ❌ |
| Supplier: CRUD | ✅ | ✅ | ❌ |
| Pembelian: buat & edit draft | ✅ | ✅ | ❌ |
| Pembelian: selesaikan | ✅ | ✅ | ❌ |
| Pembelian: batalkan yang sudah selesai | ✅ | ❌ | ❌ |
| Stok masuk / keluar: catat | ✅ | ✅ | ✅ |
| Stok: batalkan (pembalikan) transaksi | ✅ | ✅ | ❌ |
| Riwayat stok: lihat | ✅ semua | ✅ semua | 👁 hanya transaksi miliknya |
| Stock opname | ✅ | ✅ | ❌ |
| Laporan + ekspor | ✅ | ✅ (tanpa laporan nilai pembelian) | ❌ |
| Manajemen pengguna | ✅ | ❌ | ❌ |
| Pengaturan bisnis | ✅ | ❌ | ❌ |
| Log aktivitas | ✅ | ❌ | ❌ |

Catatan desain:

- Spesifikasi menyebut "sesuai izin". Di MVP, izin **ditetapkan per role** (tabel di atas) agar sederhana. Pengaturan izin per pengguna/centang-centang izin adalah pengembangan lanjutan; struktur kode (satu file peta izin `config/permissions.php`) sudah disiapkan agar mudah diperluas.
- Matriks ini diterapkan **di backend** (Gate/Policy Laravel). Frontend memakai salinan matriks hanya untuk menyembunyikan tombol/menu agar tampilan rapi.
- Owner tidak bisa menurunkan role atau menonaktifkan dirinya sendiri, dan bisnis harus selalu punya minimal satu owner aktif.

---

## 4. Fitur MVP dan Fitur Tahap Kedua

### 4.1 Fitur MVP

| Modul | Fitur | Catatan penting |
|---|---|---|
| Authentication | Registrasi (buat user + bisnis + owner), login, logout, profil, ganti password | Rate limit login: 5 percobaan/menit |
| Dashboard | 10 informasi ringkasan + grafik pergerakan 30 hari + aktivitas terbaru | Semua angka dihitung dari bisnis aktif |
| Kategori | CRUD | Tidak bisa dihapus jika masih dipakai produk |
| Produk | CRUD, cari, filter kategori/status, pagination, sort, gambar opsional | SKU unik per bisnis; stok hanya lewat pergerakan |
| Stok masuk/keluar | Satu produk per transaksi; tanggal; catatan/alasan | Tidak boleh negatif; anti-dobel |
| Pembalikan stok | Membatalkan transaksi manual dengan transaksi kebalikan | Riwayat asli tetap ada |
| Supplier | CRUD | Soft delete jika sudah dipakai pembelian |
| Pembelian | Draft, multi item, subtotal/total otomatis, selesaikan, batalkan | Stok bertambah hanya saat completed |
| Riwayat stok | Daftar + filter produk/jenis/tanggal/pengguna | Read-only |
| Stock opname | Input stok fisik, hitung selisih, alasan, konfirmasi | Menghasilkan movement "adjustment" |
| Laporan | 6 laporan + filter + ekspor CSV | Excel opsional setelah CSV stabil |
| Pengguna | Tambah, ubah role, nonaktifkan, daftar | Nonaktif → token dicabut, akses ditolak |
| Pengaturan bisnis | Nama, logo, alamat, telepon, email, zona waktu, stok minimum default | Hanya owner |
| Log aktivitas | Mencatat aksi penting | Hanya owner yang melihat |

### 4.2 Fitur tahap kedua (tidak dikerjakan sekarang)

1. Barcode scanner (kamera HP).
2. QR Code produk.
3. Cetak label produk.
4. Import produk dari CSV.
5. Multi-gudang (tabel `warehouses`, stok per gudang).
6. Notifikasi stok hampir habis (email/push).
7. PWA (bisa dipasang di HP, sebagian offline).
8. Integrasi WhatsApp.
9. Analisis penjualan dan persediaan.
10. Rekomendasi stok berbasis AI.
11. *(Tambahan saran)* Pindah bisnis di UI, izin per pengguna, reset password via email, langganan SaaS & panel super admin.

---

## 5. Alur Kerja Utama

### 5.1 Alur registrasi UMKM

1. Pengunjung mengisi: nama, email, password, nama bisnis, nomor telepon (opsional).
2. Backend memvalidasi (email unik, password minimal 8 karakter, dll).
3. Dalam **satu database transaction**: buat `users` → buat `businesses` (owner_id = user) → buat `business_user` (role = owner) → isi `users.current_business_id`.
4. Buat token Sanctum → kirim ke frontend → masuk dashboard.
5. Jika salah satu langkah gagal, semua dibatalkan (tidak ada user tanpa bisnis).

### 5.2 Alur harian toko

```mermaid
flowchart TD
    A["Login"] --> B["Dashboard: cek barang hampir habis"]
    B --> C{"Perlu belanja?"}
    C -->|Ya| D["Buat Pembelian (draft) ke supplier"]
    D --> E["Barang datang & dicek"]
    E --> F["Selesaikan pembelian -> stok bertambah otomatis"]
    C -->|Tidak| G["Operasional"]
    F --> G
    G --> H["Catat stok keluar: terjual / rusak / dipakai sendiri"]
    G --> I["Catat stok masuk: retur pembeli / hadiah supplier, dll"]
    H --> J["Riwayat stok tercatat otomatis"]
    I --> J
    J --> K{"Akhir bulan?"}
    K -->|Ya| L["Stock opname: hitung fisik & sesuaikan"]
    L --> M["Lihat & ekspor laporan"]
    K -->|Tidak| B
```

### 5.3 Alur pembelian (status)

```mermaid
stateDiagram-v2
    [*] --> draft: Buat pembelian
    draft --> draft: Edit item / harga
    draft --> completed: Selesaikan (stok +)
    draft --> cancelled: Batalkan (stok tidak berubah)
    completed --> cancelled: Batalkan (stok - lewat pembalikan, khusus owner)
    cancelled --> [*]
    completed --> [*]
```

Aturan:

- Draft boleh diedit atau dibatalkan; draft tidak dihapus agar jejaknya tetap ada. Completed dan cancelled **tidak boleh diedit**.
- Supplier boleh kosong (belanja tanpa supplier tetap). Nomor `PO-YYYYMM-NNNN` dibuat server, urut per toko per bulan menurut zona waktu toko.
- Saat diselesaikan, harga beli acuan produk mengikuti harga satuan pembelian (harga 0 diabaikan). Pembatalan tidak mengembalikan harga lama.
- Membatalkan pembelian completed membuat movement `reversal` untuk setiap item. Jika stok saat ini lebih kecil dari jumlah yang harus dikurangi (barang sudah terjual), pembatalan **ditolak** dengan pesan yang jelas, karena stok tidak boleh negatif. Solusinya pengguna mencatat koreksi lain (misalnya stok keluar "retur ke supplier" sebagian).

---

## 6. Use Case Diagram

> Mermaid tidak punya notasi use case UML resmi, jadi diagram di bawah memakai flowchart. Untuk laporan, gambar ulang di draw.io dengan simbol aktor (stick figure) dan elips.

```mermaid
flowchart LR
    Pengunjung(["👤 Pengunjung"])
    Staff(["👤 Staff"])
    Admin(["👤 Admin"])
    Owner(["👤 Owner"])

    subgraph SIS["Sistem Smart Inventory UMKM"]
        UC01(["Registrasi bisnis"])
        UC02(["Login / Logout"])
        UC03(["Lihat dashboard"])
        UC04(["Lihat produk & stok"])
        UC05(["Catat stok masuk"])
        UC06(["Catat stok keluar"])
        UC07(["Lihat riwayat stok"])
        UC08(["Kelola produk"])
        UC09(["Kelola kategori"])
        UC10(["Kelola supplier"])
        UC11(["Kelola pembelian"])
        UC12(["Batalkan transaksi stok"])
        UC13(["Stock opname"])
        UC14(["Lihat & ekspor laporan"])
        UC15(["Kelola pengguna"])
        UC16(["Pengaturan bisnis"])
        UC17(["Lihat log aktivitas"])
        UC18(["Validasi stok tidak negatif"])
        UC19(["Catat pergerakan stok"])
    end

    Pengunjung --> UC01
    Pengunjung --> UC02

    Staff --> UC02
    Staff --> UC03
    Staff --> UC04
    Staff --> UC05
    Staff --> UC06
    Staff --> UC07

    Admin -. "mewarisi semua use case Staff" .-> Staff
    Admin --> UC08
    Admin --> UC09
    Admin --> UC10
    Admin --> UC11
    Admin --> UC12
    Admin --> UC13
    Admin --> UC14

    Owner -. "mewarisi semua use case Admin" .-> Admin
    Owner --> UC15
    Owner --> UC16
    Owner --> UC17

    UC05 -. "include" .-> UC19
    UC06 -. "include" .-> UC18
    UC06 -. "include" .-> UC19
    UC11 -. "include (saat selesai)" .-> UC19
    UC12 -. "include" .-> UC19
    UC13 -. "include" .-> UC19
```

Penjelasan notasi:

- **Generalisasi** (garis putus "mewarisi"): Admin bisa melakukan semua yang dilakukan Staff, Owner bisa semua yang dilakukan Admin.
- **Include**: use case yang pasti dijalankan sebagai bagian dari use case lain. Contoh: "Catat stok keluar" selalu menjalankan "Validasi stok tidak negatif" dan "Catat pergerakan stok".

---

## 7. Activity Diagram — Transaksi Stok (Masuk / Keluar)

Swimlane: Pengguna → Frontend → Backend → Database.

```mermaid
flowchart TD
    subgraph P["Pengguna"]
        P1(["Mulai"]) --> P2["Buka menu Stok, pilih Masuk atau Keluar"]
        P2 --> P3["Pilih produk, isi jumlah, tanggal, catatan/alasan"]
        P3 --> P4["Tekan Simpan"]
        P9["Melihat pesan sukses + stok terbaru"] --> P10(["Selesai"])
        P8["Melihat pesan error, memperbaiki input"] --> P3
    end

    subgraph F["Frontend React"]
        F1{"Validasi form:<br/>produk dipilih? jumlah > 0?<br/>tanggal valid?"}
        F2["Nonaktifkan tombol,<br/>kirim POST /stock-movements<br/>+ token + idempotency_key"]
        F3["Tampilkan toast sukses,<br/>perbarui data"]
        F4["Tampilkan pesan error"]
    end

    subgraph B["Backend Laravel"]
        B1{"Token valid &<br/>anggota aktif bisnis?"}
        B2{"Role boleh<br/>mencatat stok?"}
        B3{"Validasi FormRequest:<br/>produk milik bisnis ini?<br/>jumlah > 0? tipe valid?"}
        B4{"idempotency_key<br/>sudah pernah dipakai?"}
        B5["BEGIN TRANSACTION<br/>kunci baris produk (FOR UPDATE)"]
        B6{"Jenis keluar dan<br/>stok - jumlah < 0?"}
        B7["Hitung stok sesudah,<br/>simpan stock_movements,<br/>update products.current_stock,<br/>simpan activity_logs"]
        B8["COMMIT"]
        B9["ROLLBACK"]
        B10["Kembalikan transaksi lama<br/>(200, tanpa perubahan stok)"]
    end

    subgraph D["Database MySQL"]
        D1[("products<br/>stock_movements<br/>activity_logs")]
    end

    P4 --> F1
    F1 -->|Tidak valid| F4
    F1 -->|Valid| F2
    F2 --> B1
    B1 -->|Tidak| F4
    B1 -->|Ya| B2
    B2 -->|Tidak| F4
    B2 -->|Ya| B3
    B3 -->|Tidak valid / 422| F4
    B3 -->|Valid| B4
    B4 -->|Ya| B10
    B10 --> F3
    B4 -->|Belum| B5
    B5 --> B6
    B6 -->|Ya, stok kurang| B9
    B9 --> F4
    B6 -->|Tidak| B7
    B7 --> D1
    D1 --> B8
    B8 --> F3
    F3 --> P9
    F4 --> P8
```

---

## 8. Flowchart Stok Masuk dan Stok Keluar

### 8.1 Flowchart stok masuk

```mermaid
flowchart TD
    S(["Mulai"]) --> I1[/"Input: produk, jumlah, tanggal, catatan"/]
    I1 --> C1{"Produk ada & milik bisnis aktif?"}
    C1 -->|Tidak| E1[/"Error 422: produk tidak valid"/] --> X(["Selesai"])
    C1 -->|Ya| C2{"Jumlah > 0?"}
    C2 -->|Tidak| E2[/"Error 422: jumlah harus lebih dari 0"/] --> X
    C2 -->|Ya| C3{"Tanggal tidak di masa depan?"}
    C3 -->|Tidak| E3[/"Error 422: tanggal tidak valid"/] --> X
    C3 -->|Ya| T1["Mulai DB transaction"]
    T1 --> T2["Kunci baris produk, baca stok_sebelum"]
    T2 --> T3["stok_sesudah = stok_sebelum + jumlah"]
    T3 --> T4["Simpan stock_movements:<br/>type = in, quantity_change = +jumlah,<br/>stock_before, stock_after"]
    T4 --> T5["Update products.current_stock = stok_sesudah"]
    T5 --> T6{"Semua query berhasil?"}
    T6 -->|Tidak| R["Rollback: stok kembali seperti semula"] --> E4[/"Error 500: transaksi gagal, silakan coba lagi"/] --> X
    T6 -->|Ya| CM["Commit"] --> O[/"Sukses: tampilkan stok terbaru"/] --> X
```

### 8.2 Flowchart stok keluar

```mermaid
flowchart TD
    S(["Mulai"]) --> I1[/"Input: produk, jumlah, tanggal, alasan"/]
    I1 --> C1{"Produk ada & milik bisnis aktif?"}
    C1 -->|Tidak| E1[/"Error 422: produk tidak valid"/] --> X(["Selesai"])
    C1 -->|Ya| C2{"Jumlah > 0 dan alasan diisi?"}
    C2 -->|Tidak| E2[/"Error 422: lengkapi jumlah dan alasan"/] --> X
    C2 -->|Ya| T1["Mulai DB transaction"]
    T1 --> T2["Kunci baris produk, baca stok_sebelum (angka terbaru)"]
    T2 --> C3{"stok_sebelum - jumlah >= 0?"}
    C3 -->|Tidak| R1["Rollback"] --> E3[/"Error 422: stok tidak mencukupi, sisa = stok_sebelum"/] --> X
    C3 -->|Ya| T3["stok_sesudah = stok_sebelum - jumlah"]
    T3 --> T4["Simpan stock_movements:<br/>type = out, quantity_change = -jumlah"]
    T4 --> T5["Update products.current_stock"]
    T5 --> T6{"Semua query berhasil?"}
    T6 -->|Tidak| R2["Rollback"] --> E4[/"Error 500: transaksi gagal"/] --> X
    T6 -->|Ya| CM["Commit"] --> C4{"stok_sesudah <= stok minimum?"}
    C4 -->|Ya| W[/"Sukses + peringatan: stok hampir habis / habis"/] --> X
    C4 -->|Tidak| O[/"Sukses"/] --> X
```

Alasan stok keluar disediakan sebagai pilihan agar laporan rapi: **Terjual, Rusak, Kedaluwarsa, Hilang, Dipakai sendiri, Retur ke supplier, Lainnya** (+ catatan bebas).

---

## 9. ERD (Entity Relationship Diagram)

### 9.1 Diagram

```mermaid
erDiagram
    USERS ||--o{ BUSINESS_USER : "memiliki keanggotaan"
    BUSINESSES ||--o{ BUSINESS_USER : "memiliki anggota"
    USERS ||--o{ BUSINESSES : "menjadi owner"
    BUSINESSES |o--o{ USERS : "bisnis aktif"
    BUSINESSES ||--o{ CATEGORIES : "memiliki"
    BUSINESSES ||--o{ PRODUCTS : "memiliki"
    CATEGORIES |o--o{ PRODUCTS : "mengelompokkan"
    BUSINESSES ||--o{ SUPPLIERS : "memiliki"
    BUSINESSES ||--o{ PURCHASE_ORDERS : "memiliki"
    SUPPLIERS ||--o{ PURCHASE_ORDERS : "menerima"
    PURCHASE_ORDERS ||--|{ PURCHASE_ORDER_ITEMS : "berisi"
    PRODUCTS ||--o{ PURCHASE_ORDER_ITEMS : "dibeli dalam"
    BUSINESSES ||--o{ STOCK_MOVEMENTS : "memiliki"
    PRODUCTS ||--o{ STOCK_MOVEMENTS : "mengalami"
    PURCHASE_ORDERS |o--o{ STOCK_MOVEMENTS : "menghasilkan"
    STOCK_OPNAMES |o--o{ STOCK_MOVEMENTS : "menghasilkan"
    STOCK_MOVEMENTS |o--o| STOCK_MOVEMENTS : "dibalik oleh"
    USERS ||--o{ STOCK_MOVEMENTS : "mencatat"
    BUSINESSES ||--o{ STOCK_OPNAMES : "memiliki"
    STOCK_OPNAMES ||--|{ STOCK_OPNAME_ITEMS : "berisi"
    PRODUCTS ||--o{ STOCK_OPNAME_ITEMS : "diperiksa dalam"
    BUSINESSES ||--o{ ACTIVITY_LOGS : "memiliki"
    USERS ||--o{ ACTIVITY_LOGS : "melakukan"

    USERS {
        bigint id PK
        string name
        string email UK
        string password "hash"
        bigint current_business_id FK "nullable"
        timestamp last_login_at
    }
    BUSINESSES {
        bigint id PK
        bigint owner_id FK
        string name
        string phone
        string email
        text address
        string logo_path
        string timezone
        decimal default_minimum_stock
    }
    BUSINESS_USER {
        bigint id PK
        bigint business_id FK
        bigint user_id FK
        enum role "owner admin staff"
        boolean is_active
    }
    CATEGORIES {
        bigint id PK
        bigint business_id FK
        string name "unik per bisnis"
    }
    PRODUCTS {
        bigint id PK
        bigint business_id FK
        bigint category_id FK "nullable"
        string sku "unik per bisnis"
        string name
        string unit
        decimal purchase_price
        decimal selling_price "nullable"
        decimal current_stock "CHECK >= 0"
        decimal minimum_stock
        boolean is_active
        timestamp deleted_at
    }
    SUPPLIERS {
        bigint id PK
        bigint business_id FK
        string name
        string contact_name
        string phone
        timestamp deleted_at
    }
    PURCHASE_ORDERS {
        bigint id PK
        bigint business_id FK
        bigint supplier_id FK
        string po_number "unik per bisnis"
        date purchase_date
        enum status "draft completed cancelled"
        decimal total_amount
    }
    PURCHASE_ORDER_ITEMS {
        bigint id PK
        bigint purchase_order_id FK
        bigint product_id FK
        decimal quantity
        decimal unit_price
        decimal subtotal
    }
    STOCK_MOVEMENTS {
        bigint id PK
        bigint business_id FK
        bigint product_id FK
        enum type
        decimal quantity_change "plus atau minus"
        decimal stock_before
        decimal stock_after
        date movement_date
        bigint purchase_order_id FK "nullable"
        bigint stock_opname_id FK "nullable"
        bigint reversed_movement_id FK "nullable unik"
        string idempotency_key "unik per bisnis"
        bigint created_by FK
    }
    STOCK_OPNAMES {
        bigint id PK
        bigint business_id FK
        string opname_number "unik per bisnis"
        date opname_date
        enum status "draft completed"
    }
    STOCK_OPNAME_ITEMS {
        bigint id PK
        bigint stock_opname_id FK
        bigint product_id FK
        decimal system_stock
        decimal physical_stock
        decimal difference
        string reason
    }
    ACTIVITY_LOGS {
        bigint id PK
        bigint business_id FK "nullable"
        bigint user_id FK "nullable"
        string action
        string subject_type
        bigint subject_id
        json properties
    }
```

### 9.2 Primary Key dan Foreign Key

- **Primary Key (PK)**: kolom identitas unik setiap baris. Semua tabel memakai `id` BIGINT UNSIGNED AUTO_INCREMENT (standar Laravel `$table->id()`).
- **Foreign Key (FK)**: kolom yang menunjuk ke PK tabel lain, dan database **menolak** nilai yang tidak ada di tabel tujuan.

| Tabel.kolom FK | Menunjuk ke | Aksi saat data induk dihapus | Alasan |
|---|---|---|---|
| users.current_business_id | businesses.id | SET NULL | User tetap ada walau bisnis dihapus |
| businesses.owner_id | users.id | RESTRICT | Bisnis wajib punya owner |
| business_user.business_id | businesses.id | CASCADE | Keanggotaan ikut hilang jika bisnis dihapus |
| business_user.user_id | users.id | CASCADE | Keanggotaan ikut hilang jika user dihapus |
| categories.business_id | businesses.id | CASCADE | Data tenant ikut terhapus jika bisnis dihapus permanen |
| products.business_id | businesses.id | CASCADE | Idem |
| products.category_id | categories.id | RESTRICT | Kategori yang dipakai produk tidak bisa dihapus |
| suppliers.business_id | businesses.id | CASCADE | Idem |
| purchase_orders.business_id | businesses.id | CASCADE | Idem |
| purchase_orders.supplier_id | suppliers.id | RESTRICT | Supplier yang punya riwayat pembelian tidak boleh hilang (pakai soft delete) |
| purchase_orders.created_by / completed_by / cancelled_by | users.id | RESTRICT / SET NULL | Jejak siapa yang melakukan |
| purchase_order_items.purchase_order_id | purchase_orders.id | CASCADE | Item hanya bermakna bersama pembeliannya (dan hanya draft yang boleh dihapus) |
| purchase_order_items.product_id | products.id | RESTRICT | Produk di riwayat pembelian tidak boleh hilang |
| stock_movements.business_id | businesses.id | CASCADE | Idem |
| stock_movements.product_id | products.id | RESTRICT | Riwayat stok harus selalu punya produk (produk di-soft delete) |
| stock_movements.purchase_order_id | purchase_orders.id | RESTRICT | Menautkan movement ke pembelian sumbernya |
| stock_movements.stock_opname_id | stock_opnames.id | RESTRICT | Menautkan movement ke opname sumbernya |
| stock_movements.reversed_movement_id | stock_movements.id | RESTRICT | Menautkan pembalikan ke transaksi asli |
| stock_movements.created_by | users.id | RESTRICT | Jejak audit |
| stock_opnames.business_id | businesses.id | CASCADE | Idem |
| stock_opname_items.stock_opname_id | stock_opnames.id | CASCADE | Idem item pembelian |
| stock_opname_items.product_id | products.id | RESTRICT | Idem |
| activity_logs.business_id / user_id | businesses.id / users.id | SET NULL | Log tetap tersimpan |

> Catatan: "CASCADE dari businesses" hanya dipakai jika suatu saat bisnis dihapus **permanen** (misalnya permintaan penghapusan akun). Penghapusan biasa tidak disediakan di MVP.

### 9.3 Relasi One-to-One (1 : 1)

| Relasi | Penjelasan |
|---|---|
| stock_movements (asli) ↔ stock_movements (pembalikan) | Satu transaksi manual hanya boleh dibalik **satu kali**. Ditegakkan dengan UNIQUE pada `reversed_movement_id`. Ini relasi tabel ke dirinya sendiri (*self-referencing*). |

Catatan: data pengaturan bisnis sengaja **digabung** di tabel `businesses` (bukan tabel `business_settings` 1:1 terpisah) karena kolomnya sedikit dan selalu dibaca bersama.

### 9.4 Relasi One-to-Many (1 : N)

| Satu (1) | Banyak (N) | Contoh nyata |
|---|---|---|
| businesses | categories, products, suppliers, purchase_orders, stock_movements, stock_opnames, activity_logs | Toko A punya 150 produk |
| users | businesses (sebagai owner) | Satu orang bisa memiliki beberapa toko |
| businesses | users (sebagai bisnis aktif) | Banyak user sedang "berada" di Toko A |
| categories | products | Kategori "Sembako" berisi beras, gula, minyak |
| suppliers | purchase_orders | CV Maju Jaya menerima 12 pembelian |
| purchase_orders | purchase_order_items | PO-0001 berisi 3 item |
| products | stock_movements | Beras 5 kg punya 40 riwayat mutasi |
| purchase_orders | stock_movements | PO-0001 completed menghasilkan 3 movement |
| stock_opnames | stock_opname_items, stock_movements | Opname Desember memeriksa 20 produk |
| users | stock_movements, activity_logs | Staff Budi mencatat 15 transaksi |

### 9.5 Relasi Many-to-Many (N : M)

| Relasi | Tabel penghubung (pivot) | Data tambahan di pivot |
|---|---|---|
| users ↔ businesses | **business_user** | `role`, `is_active`, `joined_at` |
| products ↔ purchase_orders | **purchase_order_items** | `quantity`, `unit_price`, `subtotal` |
| products ↔ stock_opnames | **stock_opname_items** | `system_stock`, `physical_stock`, `difference`, `reason` |

Penjelasan: satu produk bisa dibeli di banyak pembelian, dan satu pembelian berisi banyak produk. Relasi seperti ini tidak bisa disimpan dengan satu FK, sehingga dibutuhkan tabel penghubung.

### 9.6 Cardinality (ringkas)

Notasi di ERD Mermaid (crow's foot):

- `||` = tepat satu, `|o` = nol atau satu, `o{` = nol atau banyak, `|{` = satu atau banyak.

| Relasi | Cardinality | Arti |
|---|---|---|
| businesses — products | 1 : 0..N | Bisnis baru boleh belum punya produk |
| categories — products | 0..1 : 0..N | Produk boleh tanpa kategori |
| purchase_orders — purchase_order_items | 1 : 1..N | Pembelian minimal punya 1 item (divalidasi aplikasi) |
| stock_opnames — stock_opname_items | 1 : 1..N | Opname minimal 1 produk |
| products — stock_movements | 1 : 0..N | Produk dengan stok awal 0 boleh belum punya movement |
| stock_movements — stock_movements (pembalikan) | 0..1 : 0..1 | Transaksi boleh tidak dibalik; jika dibalik, hanya sekali |
| users — businesses (via business_user) | M : N | User bisa di banyak bisnis; bisnis punya banyak user |

### 9.7 Alur data antar tabel

**Registrasi:** `users` → `businesses` → `business_user` → update `users.current_business_id` → `activity_logs`.

**Tambah produk dengan stok awal 20:** `products` (current_stock 0) → `StockService` → `stock_movements` (type `initial`, +20) → `products.current_stock = 20` → `activity_logs`.

**Stok keluar:** kunci `products` → `stock_movements` (type `out`, −3) → update `products.current_stock`.

**Pembelian:**
1. Draft: `purchase_orders` (draft) + `purchase_order_items`. Stok **tidak** berubah.
2. Completed: kunci `purchase_orders` → cek status draft → kunci semua `products` terkait (urut id) → satu `stock_movements` (type `purchase`) per item → update `current_stock` → status `completed`.
3. Cancel completed: kunci → cek stok cukup → `stock_movements` (type `reversal`, `purchase_order_id` terisi) per item → status `cancelled`.

**Pembalikan transaksi manual:** baca movement asli (type `in`/`out`) → buat movement `reversal` dengan nilai kebalikan dan `reversed_movement_id` = id asli.

**Stock opname:** `stock_opnames` + `stock_opname_items` → saat konfirmasi, kunci produk → bandingkan stok sistem terbaru → untuk item dengan selisih ≠ 0 buat `stock_movements` (type `adjustment`) → status `completed`.

### 9.8 Bagaimana desain database mencegah akses lintas bisnis

1. Setiap tabel tenant punya `business_id NOT NULL` + FK + index.
2. Unique constraint selalu disertai `business_id` (contoh `UNIQUE(business_id, sku)`), sehingga data bisnis lain tidak "bertabrakan".
3. Tabel anak (`purchase_order_items`, `stock_opname_items`) tidak punya `business_id`; aksesnya selalu melalui induknya yang sudah difilter `business_id`. Ini menghindari data ganda yang bisa tidak sinkron.
4. Validasi aplikasi memastikan FK silang (produk dalam PO, kategori pada produk) milik bisnis yang sama.
5. Automated test khusus multi-tenant (lihat bagian 15) menjadi "alarm" jika suatu saat ada endpoint yang lupa difilter.

> Alternatif yang **tidak** dipakai di MVP: composite foreign key `(business_id, product_id)` agar database sendiri menolak relasi lintas bisnis. Lebih kuat, tetapi membuat migration dan model Laravel jauh lebih rumit. Validasi aplikasi + test sudah memadai untuk tahap ini.

---

## 10. Penjelasan Seluruh Tabel Database

Konvensi tipe data:

- Uang: `DECIMAL(15,2)` — tepat, tidak ada pembulatan aneh seperti FLOAT.
- Jumlah stok: `DECIMAL(12,2)` — mendukung 2,5 kg (keputusan K-02).
- Teks pendek: `VARCHAR`, teks panjang: `TEXT`.
- Status/tipe: `VARCHAR` + PHP Enum di Laravel (lebih mudah diubah daripada ENUM MySQL; nilai tetap divalidasi).
- Waktu disimpan dalam UTC, ditampilkan sesuai zona waktu bisnis.

### 10.1 `users` — akun login

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGINT UNSIGNED PK | |
| name | VARCHAR(100) | |
| email | VARCHAR(150) UNIQUE | Email unik di seluruh aplikasi (dipakai login) |
| password | VARCHAR(255) | Hash bcrypt; **tidak pernah** dikirim di response |
| current_business_id | BIGINT UNSIGNED NULL FK | Bisnis yang sedang aktif |
| last_login_at | TIMESTAMP NULL | |
| remember_token, created_at, updated_at | | Bawaan Laravel |

Alasan: pemisahan akun dari bisnis memungkinkan satu orang di banyak bisnis.

### 10.2 `businesses` — identitas UMKM (tenant)

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGINT PK | Nilai inilah yang menjadi `business_id` di tabel lain |
| owner_id | BIGINT FK users | Pemilik utama |
| name | VARCHAR(150) | |
| phone, email | VARCHAR NULL | |
| address | TEXT NULL | |
| logo_path | VARCHAR NULL | Lokasi file logo di storage |
| timezone | VARCHAR(50) default `Asia/Jakarta` | WIB/WITA/WIT |
| currency | CHAR(3) default `IDR` | Persiapan SaaS |
| default_minimum_stock | DECIMAL(12,2) default 5 | Nilai awal stok minimum produk baru |
| is_active | BOOLEAN default true | Untuk penonaktifan oleh platform kelak |
| created_at, updated_at | | |

### 10.3 `business_user` — keanggotaan dan role

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | BIGINT PK | |
| business_id | FK businesses | |
| user_id | FK users | |
| role | VARCHAR(20) | `owner`, `admin`, `staff` |
| is_active | BOOLEAN default true | Nonaktif → tidak bisa mengakses bisnis |
| invited_by | FK users NULL | |
| joined_at | TIMESTAMP | |
| created_at, updated_at | | |

Constraint: `UNIQUE(business_id, user_id)`. Index: `user_id`.

### 10.4 `categories`

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | PK | |
| business_id | FK, index | |
| name | VARCHAR(100) | `UNIQUE(business_id, name)` |
| description | VARCHAR(255) NULL | |
| created_at, updated_at | | |

Hapus kategori: ditolak (pesan "Kategori masih dipakai oleh N produk. Pindahkan produk terlebih dahulu.") — dijaga oleh FK RESTRICT + pengecekan di controller agar pesannya ramah.

### 10.5 `products`

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | PK | |
| business_id | FK | |
| category_id | FK NULL | |
| sku | VARCHAR(50) | `UNIQUE(business_id, sku)` |
| name | VARCHAR(150) | Index `(business_id, name)` untuk pencarian |
| description | TEXT NULL | |
| unit | VARCHAR(20) | pcs, kg, liter, pack, dus, lusin, dll |
| purchase_price | DECIMAL(15,2) default 0 | Harga beli acuan (untuk estimasi nilai persediaan) |
| selling_price | DECIMAL(15,2) NULL | Opsional |
| current_stock | DECIMAL(12,2) default 0 | **Hanya diubah oleh StockService**; `CHECK (current_stock >= 0)` |
| minimum_stock | DECIMAL(12,2) default 0 | Batas "hampir habis" |
| image_path | VARCHAR NULL | |
| is_active | BOOLEAN default true | Status produk aktif/nonaktif |
| created_at, updated_at, deleted_at | | Soft delete |

Index tambahan: `(business_id, category_id)`, `(business_id, is_active)`.

Mengapa soft delete? Produk yang sudah punya riwayat stok/pembelian tidak boleh hilang dari laporan. "Hapus" di UI = mengarsipkan. SKU produk yang diarsipkan tetap terpakai (tidak bisa dipakai ulang) agar laporan lama tidak ambigu.

`current_stock` **tidak ada** di form edit produk. Mengubah stok hanya lewat stok masuk/keluar/opname.

### 10.6 `suppliers`

| Kolom | Tipe | Keterangan |
|---|---|---|
| id, business_id | PK, FK | |
| name | VARCHAR(150) | Index `(business_id, name)` |
| contact_name | VARCHAR(100) NULL | |
| phone | VARCHAR(30) NULL | |
| email | VARCHAR(150) NULL | |
| address | TEXT NULL | |
| notes | TEXT NULL | |
| created_at, updated_at, deleted_at | | Soft delete (sudah dipakai pembelian) |

### 10.7 `purchase_orders`

| Kolom | Tipe | Keterangan |
|---|---|---|
| id, business_id | PK, FK | |
| supplier_id | FK RESTRICT | |
| po_number | VARCHAR(30) | Contoh `PO-202612-0001`; `UNIQUE(business_id, po_number)` |
| purchase_date | DATE | |
| status | VARCHAR(20) | `draft`, `completed`, `cancelled` |
| total_amount | DECIMAL(15,2) | Dihitung ulang server dari item, bukan dari frontend |
| notes | TEXT NULL | |
| created_by | FK users | |
| completed_by, completed_at | NULL | |
| cancelled_by, cancelled_at, cancel_reason | NULL | |
| created_at, updated_at | | |

Index: `(business_id, status, purchase_date)`, `(business_id, supplier_id)`.

### 10.8 `purchase_order_items`

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | PK | |
| purchase_order_id | FK CASCADE | |
| product_id | FK RESTRICT | Divalidasi milik bisnis yang sama |
| quantity | DECIMAL(12,2) | > 0 |
| unit_price | DECIMAL(15,2) | Harga beli aktual transaksi ini (bisa beda dari harga acuan produk) |
| subtotal | DECIMAL(15,2) | quantity × unit_price, dihitung server |
| created_at, updated_at | | |

`UNIQUE(purchase_order_id, product_id)` agar satu produk tidak muncul dua baris di PO yang sama.

### 10.9 `stock_movements` — jantung sistem (buku besar stok)

| Kolom | Tipe | Keterangan |
|---|---|---|
| id, business_id | PK, FK | |
| product_id | FK RESTRICT | |
| type | VARCHAR(20) | `initial`, `in`, `out`, `purchase`, `adjustment`, `reversal` |
| reason | VARCHAR(30) NULL | Untuk `out`: sold, damaged, expired, lost, own_use, return_supplier, other |
| quantity_change | DECIMAL(12,2) | Positif = menambah, negatif = mengurangi; tidak boleh 0 |
| stock_before | DECIMAL(12,2) | |
| stock_after | DECIMAL(12,2) | `CHECK (stock_after >= 0)` |
| movement_date | DATE | Tanggal kejadian (diisi pengguna) |
| notes | VARCHAR(255) NULL | |
| purchase_order_id | FK NULL | Sumber jika dari pembelian |
| stock_opname_id | FK NULL | Sumber jika dari opname |
| reversed_movement_id | FK NULL, UNIQUE | Diisi pada movement pembalikan |
| idempotency_key | CHAR(36) NULL | `UNIQUE(business_id, idempotency_key)` |
| created_by | FK users | |
| created_at | TIMESTAMP | **Tidak ada `updated_at`**: baris tidak pernah diubah |

Index: `(business_id, product_id, created_at)`, `(business_id, type, movement_date)`, `(business_id, movement_date)`.

Jenis pergerakan:

| type | Arti | Tanda | Dibuat oleh |
|---|---|---|---|
| initial | Stok awal saat produk dibuat | + | Form produk |
| in | Stok masuk manual | + | Menu stok |
| out | Stok keluar manual | − | Menu stok |
| purchase | Pembelian diselesaikan | + | Pembelian |
| adjustment | Penyesuaian hasil opname | + / − | Stock opname |
| reversal | Pembalikan transaksi/pembelian | kebalikan asal | Pembatalan |

Mengapa pakai FK eksplisit (`purchase_order_id`, `stock_opname_id`) dan bukan relasi polimorfik Laravel (`reference_type` + `reference_id`)? Karena FK eksplisit bisa dijaga database (foreign key sungguhan) dan lebih mudah dipahami saat belajar.

### 10.10 `stock_opnames`

| Kolom | Tipe | Keterangan |
|---|---|---|
| id, business_id | PK, FK | |
| opname_number | VARCHAR(30) | `UNIQUE(business_id, opname_number)` |
| opname_date | DATE | |
| status | VARCHAR(20) | `draft`, `completed` |
| notes | TEXT NULL | |
| created_by, completed_by, completed_at | | |
| created_at, updated_at | | |

### 10.11 `stock_opname_items`

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | PK | |
| stock_opname_id | FK CASCADE | |
| product_id | FK RESTRICT | |
| system_stock | DECIMAL(12,2) | Stok menurut aplikasi **saat dikonfirmasi** |
| physical_stock | DECIMAL(12,2) | Hasil hitung fisik, ≥ 0 |
| difference | DECIMAL(12,2) | physical − system |
| reason | VARCHAR(255) NULL | Wajib jika difference ≠ 0 |
| created_at, updated_at | | |

`UNIQUE(stock_opname_id, product_id)`.

Penanganan stok berubah saat opname: frontend mengirim `expected_system_stock` (angka yang dilihat pengguna). Saat konfirmasi, server mengunci produk dan membandingkan. Jika berbeda (ada transaksi lain di antaranya), server menolak dengan 409 dan meminta pengguna memuat ulang. Ini mencegah penyesuaian yang salah hitung.

### 10.12 `activity_logs`

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | PK | |
| business_id | FK NULL | |
| user_id | FK NULL | |
| action | VARCHAR(50) | Contoh: `product.created`, `user.role_changed`, `purchase.cancelled`, `auth.login` |
| subject_type, subject_id | NULL | Data yang dikenai aksi (polimorfik boleh di sini karena hanya log) |
| description | VARCHAR(255) | Kalimat yang mudah dibaca |
| properties | JSON NULL | Nilai lama/baru (tanpa password/token) |
| ip_address | VARCHAR(45) NULL | |
| user_agent | VARCHAR(255) NULL | |
| created_at | TIMESTAMP | |

Perbedaan dengan `stock_movements`: `stock_movements` adalah data bisnis (dipakai menghitung stok), `activity_logs` adalah jejak audit umum (siapa mengubah apa).

### 10.13 Tabel bawaan Laravel

`personal_access_tokens` (token Sanctum), `password_reset_tokens`, `sessions`, `cache`, `jobs`, `failed_jobs`. Tidak diubah, hanya dipahami fungsinya.

---

## 11. Arsitektur Frontend, Backend, dan Database

### 11.1 Arsitektur berlapis

```mermaid
flowchart TB
    subgraph FE["FRONTEND — React + Vite (SPA)"]
        PG["Pages (halaman)"] --> CMP["Components (UI)"]
        PG --> SVC["API services (axios)"]
        CTX["AuthContext (user, role, token)"] --> PG
        RT["Router + ProtectedRoute + RoleRoute"] --> PG
    end
    SVC -->|"HTTPS JSON<br/>Authorization: Bearer token"| R
    subgraph BE["BACKEND — Laravel REST API"]
        R["routes/api.php (/api/v1/...)"] --> MW["Middleware:<br/>auth:sanctum → EnsureActiveBusiness → throttle"]
        MW --> FR["Form Request (validasi + authorize role)"]
        FR --> C["Controller (tipis)"]
        C --> S["Service: StockService, PurchaseService,<br/>StockOpnameService, ReportService"]
        C --> M["Eloquent Model + global scope business_id"]
        S --> M
        C --> RS["API Resource (format response, sembunyikan data sensitif)"]
    end
    M --> DB[("MySQL 8.4")]
    BE --> ST["storage/app/public<br/>(gambar produk, logo)"]
```

Peran tiap lapisan backend:

| Lapisan | Tugas | Contoh |
|---|---|---|
| Route | Memetakan URL ke controller | `POST /api/v1/stock-movements` |
| Middleware | Pemeriksaan sebelum masuk controller | Sudah login? Anggota aktif bisnis? |
| Form Request | Validasi input + izin role | `jumlah > 0`, produk milik bisnis ini |
| Controller | Mengatur alur, tetap tipis | Panggil service, kembalikan response |
| Service | Aturan bisnis yang rumit/kritis | Kunci stok, hitung, simpan movement |
| Model | Representasi tabel + relasi | `Product::with('category')` |
| Resource | Bentuk JSON keluar | Sembunyikan `purchase_price` untuk staff |

Mengapa ada **Service**? Logika stok dipakai di banyak tempat (stok manual, pembelian, opname, pembalikan). Jika ditulis di setiap controller, mudah tidak konsisten. Satu `StockService` = satu tempat yang dipercaya untuk mengubah stok. Fitur sederhana (kategori, supplier) **tidak** memakai service, cukup controller + model.

### 11.2 Struktur folder (monorepo)

Satu repository Git berisi backend, frontend, dan dokumentasi:

```
peoject-baru/
├── backend/                 # Laravel 13
├── frontend/                # React + Vite
├── docs/                    # Dokumen perencanaan, diagram, test case
├── .gitignore
└── README.md
```

**Backend (Laravel):**

```
backend/
├── app/
│   ├── Enums/                    # Role, MovementType, PurchaseStatus, OpnameStatus
│   ├── Http/
│   │   ├── Controllers/Api/V1/   # AuthController, ProductController, ...
│   │   ├── Middleware/           # EnsureActiveBusiness
│   │   ├── Requests/             # StoreProductRequest, StoreStockMovementRequest, ...
│   │   └── Resources/            # ProductResource, StockMovementResource, ...
│   ├── Models/
│   │   └── Concerns/             # BelongsToBusiness (trait global scope)
│   ├── Policies/                 # Hanya jika aturan per data dibutuhkan
│   ├── Services/                 # StockService, PurchaseService, StockOpnameService,
│   │                             # ReportService, ActivityLogger
│   └── Support/                  # CurrentBusiness (menyimpan bisnis aktif per request)
├── config/
│   ├── cors.php
│   └── permissions.php           # Peta role → izin
├── database/
│   ├── migrations/
│   ├── factories/
│   └── seeders/                  # Data demo: 2 bisnis, 3 user per bisnis, produk contoh
├── routes/api.php
└── tests/
    ├── Feature/                  # AuthTest, TenantIsolationTest, StockMovementTest, ...
    └── Unit/
```

**Frontend (React):**

```
frontend/src/
├── main.jsx
├── App.jsx
├── index.css                     # @import "tailwindcss"
├── api/                          # client.js (axios + interceptor), auth.js, products.js, ...
├── context/AuthContext.jsx
├── hooks/                        # useAuth, useDebounce, usePermission
├── routes/                       # AppRouter, ProtectedRoute, RoleRoute
├── layouts/                      # AppLayout (sidebar/bottom nav), AuthLayout
├── components/
│   ├── ui/                       # Button, Input, Select, Modal, ConfirmDialog, Badge,
│   │                             # Card, EmptyState, Spinner, Pagination, Toast
│   └── layout/                   # Sidebar, Topbar, BottomNav
├── pages/
│   ├── auth/  dashboard/  products/  categories/  suppliers/  stock/
│   ├── purchases/  opname/  movements/  reports/  users/  settings/
│   └── NotFound.jsx
└── utils/                        # format.js (Rupiah, tanggal), permissions.js
```

### 11.3 Format response API yang konsisten

```json
// Sukses (daftar dengan pagination)
{ "data": [ ... ], "meta": { "current_page": 1, "last_page": 5, "per_page": 15, "total": 68 } }

// Sukses (satu data)
{ "data": { ... }, "message": "Produk berhasil disimpan." }

// Error validasi (422)
{ "message": "Data tidak valid.", "errors": { "sku": ["SKU sudah dipakai produk lain."] } }

// Error lain
{ "message": "Stok tidak mencukupi. Sisa stok: 1 pcs." }
```

Kode status yang dipakai: 200 OK, 201 Created, 204 No Content, 401 belum login, 403 tidak punya izin, 404 tidak ditemukan (termasuk data bisnis lain), 409 konflik status, 422 validasi gagal, 429 terlalu banyak percobaan, 500 kesalahan server (detail error tidak ditampilkan di production; `APP_DEBUG=false`).

---

## 12. Rancangan Endpoint API

Semua di bawah prefix `/api/v1`. Semua kecuali register/login wajib token.

| Method | Endpoint | Fungsi | Role |
|---|---|---|---|
| POST | /auth/register | Daftar user + bisnis | Publik |
| POST | /auth/login | Login, dapat token | Publik |
| POST | /auth/logout | Cabut token aktif | Semua |
| GET | /auth/me | Profil + bisnis aktif + role | Semua |
| PUT | /auth/password | Ganti password | Semua |
| GET | /dashboard | Ringkasan + grafik + aktivitas | Semua (isi sesuai role) |
| GET/POST | /categories | Daftar / tambah | Lihat: semua; tambah: owner, admin |
| GET/PUT/DELETE | /categories/{id} | Detail / ubah / hapus | owner, admin |
| GET/POST | /products | Daftar (search, category_id, status, sort, page) / tambah | Lihat: semua |
| GET/PUT/DELETE | /products/{id} | Detail / ubah / arsipkan | Ubah: owner, admin |
| POST | /products/{id}/image | Unggah gambar | owner, admin |
| DELETE | /products/{id}/image | Hapus gambar | owner, admin |
| POST | /products/{id}/restore | Pulihkan produk dari arsip | owner, admin |
| GET/POST | /suppliers | Daftar (search nama/kontak/telepon, status=archived, page) / tambah | owner, admin |
| GET/PUT/DELETE | /suppliers/{id} | Detail / ubah / arsipkan | owner, admin |
| POST | /suppliers/{id}/restore | Pulihkan supplier dari arsip | owner, admin |
| GET | /stock-reasons | Pilihan alasan stok masuk dan stok keluar (`in`, `out`) | Semua |
| GET | /stock-movements | Riwayat (filter product_id, type, date_from, date_to, user_id) | Semua (staff: milik sendiri) |
| POST | /stock-movements | Stok masuk/keluar (`type: in/out`, `idempotency_key`) | Semua |
| POST | /stock-movements/{id}/reverse | Pembalikan stok awal/masuk/keluar (wajib `notes`; sekali saja) | owner, admin |
| GET/POST | /purchase-orders | Daftar (filter status, supplier_id, search, page) / buat (`complete: true` = langsung selesai; wajib `idempotency_key`) | owner, admin |
| GET/PUT | /purchase-orders/{id} | Detail / ubah draft (daftar barang diganti seluruhnya). Draft tidak dihapus, cukup dibatalkan | owner, admin |
| POST | /purchase-orders/{id}/complete | Selesaikan (stok +, harga beli produk mengikuti harga pembelian) | owner, admin |
| POST | /purchase-orders/{id}/cancel | Batalkan (`reason` wajib untuk pembelian yang sudah selesai) | draft: owner, admin; completed: owner |
| GET/POST | /stock-opnames | Daftar / buat | owner, admin |
| GET | /stock-opnames/{id} | Detail | owner, admin |
| POST | /stock-opnames/{id}/complete | Konfirmasi penyesuaian | owner, admin |
| GET | /reports/{type} | `inventory`, `stock-in`, `stock-out`, `low-stock`, `purchases`, `movements` | owner, admin |
| GET | /reports/{type}/export?format=csv | Unduh CSV | owner, admin |
| GET/POST | /users | Daftar / tambah anggota | owner |
| PUT | /users/{id} | Ubah role / aktif-nonaktif | owner |
| GET/PUT | /business | Lihat / ubah profil bisnis | Lihat: semua; ubah: owner |
| POST | /business/logo | Unggah logo | owner |
| GET | /activity-logs | Log aktivitas | owner |

Tidak ada endpoint yang menerima `business_id` dari klien.

---

## 13. Rancangan Halaman dan UI/UX

### 13.1 Prinsip desain

| Aspek | Keputusan |
|---|---|
| Warna utama | Emerald/teal (kesan "stok aman, segar"); netral slate untuk teks dan latar |
| Warna status | Hijau = aman, Kuning/amber = hampir habis, Merah = habis/error, Biru = info |
| Tipografi | Font sistem (system-ui) — cepat dimuat, tidak perlu unduh font; ukuran dasar 16px di HP |
| Ikon | lucide-react (satu set ikon, gaya garis konsisten) |
| Komponen | Kartu dengan sudut membulat, bayangan tipis, jarak lega |
| Bahasa | Bahasa Indonesia sehari-hari: "Stok Masuk", bukan "Inbound Transaction" |
| Animasi | Minimal: transisi halus pada modal/toast saja |
| Target sentuh | Tombol minimal tinggi 44px di HP |
| Angka | Format Indonesia: `Rp 1.250.000`, `2,5 kg`, `30 Nov 2026` |

### 13.2 Layout responsif

```
DESKTOP (≥ 1024px)                        SMARTPHONE (< 768px)
┌────────┬──────────────────────────┐     ┌──────────────────────┐
│ LOGO   │ Topbar: judul | user ▾   │     │ ☰  Judul halaman  👤 │
│        ├──────────────────────────┤     ├──────────────────────┤
│ Dashbd │                          │     │                      │
│ Produk │   Konten halaman         │     │   Konten (kartu)     │
│ Stok   │   (kartu statistik,      │     │                      │
│ Pembel │    tabel, form)          │     │                [ + ] │ ← tombol aksi cepat
│ Riwayat│                          │     ├──────────────────────┤
│ Opname │                          │     │ 🏠  📦  ⇅  📊  ☰    │ ← bottom navigation
│ Laporan│                          │     └──────────────────────┘
│ ...    │                          │
└────────┴──────────────────────────┘
TABLET (768–1023px): sidebar menyempit jadi ikon saja (bisa dibuka).
```

Bottom navigation HP: **Beranda, Produk, Stok, Laporan, Menu** (Menu berisi Supplier, Pembelian, Opname, Riwayat, Pengguna, Pengaturan, Logout). Untuk staff, item yang tidak diizinkan tidak muncul.

### 13.3 Solusi tabel di smartphone

Tabel tidak diperkecil. Di HP, setiap baris berubah menjadi **kartu**:

```
┌───────────────────────────────┐
│ Beras Premium 5 kg     [Aman] │
│ SKU BRS-5 · Sembako           │
│ Stok: 26 karung   Min: 5      │
│ Rp 68.000 / karung        ⋮   │
└───────────────────────────────┘
```

Di desktop tetap tabel dengan kolom yang bisa diurutkan. Implementasinya: komponen yang sama menampilkan `<table>` pada `md:` ke atas dan daftar kartu di bawahnya (Tailwind `hidden md:table` / `md:hidden`). Filter di HP masuk ke panel "Filter" yang bisa dibuka-tutup.

### 13.4 Daftar halaman

| Route | Halaman | Role | Isi utama |
|---|---|---|---|
| /login | Login | Publik | Email, password, tampilkan/sembunyikan password |
| /register | Registrasi | Publik | Data diri + nama bisnis |
| / | Dashboard | Semua | 8 kartu statistik, grafik 30 hari, barang hampir habis, aktivitas terbaru, ringkasan pembelian |
| /products | Daftar produk | Semua | Cari, filter kategori/status, sort, pagination, badge status stok |
| /products/new, /products/:id/edit | Form produk | owner, admin | Termasuk stok awal (hanya saat tambah) |
| /products/:id | Detail produk | Semua | Info, stok, 10 riwayat terakhir, tombol cepat Masuk/Keluar |
| /categories | Kategori | Semua (ubah: owner, admin) | Daftar + modal tambah/edit |
| /suppliers, /suppliers/:id | Supplier | owner, admin | Daftar, form, riwayat pembelian supplier |
| /stock/in, /stock/out | Form stok masuk/keluar | Semua | Pilih produk (pencarian), stok sekarang tampil, jumlah, tanggal, catatan |
| /movements | Riwayat stok | Semua | Filter; tombol "Batalkan" (owner, admin) dengan konfirmasi |
| /purchases, /purchases/new, /purchases/:id | Pembelian | owner, admin | Form multi-item dengan subtotal/total otomatis; tombol Selesaikan/Batalkan |
| /opname, /opname/new, /opname/:id | Stock opname | owner, admin | Daftar produk, input stok fisik, selisih berwarna, alasan, konfirmasi |
| /reports | Laporan | owner, admin | Tab 6 laporan, filter, tombol Ekspor CSV |
| /users | Pengguna | owner | Daftar, tambah, ubah role, nonaktifkan |
| /settings | Pengaturan bisnis | owner | Profil bisnis, logo, zona waktu, stok minimum default |
| /profile | Profil saya | Semua | Nama, ganti password |
| * | 404 | — | "Halaman tidak ditemukan" |
| /forbidden | 403 | — | "Anda tidak punya akses ke halaman ini" |

### 13.5 Definisi angka dashboard

| Kartu | Rumus |
|---|---|
| Total jenis barang | Jumlah produk aktif |
| Total kuantitas stok | Σ current_stock produk aktif (dikelompokkan per satuan bila perlu) |
| Estimasi nilai persediaan | Σ (current_stock × purchase_price) — **estimasi**, bukan HPP; disembunyikan untuk staff |
| Barang hampir habis | 0 < current_stock ≤ minimum_stock |
| Barang habis | current_stock = 0 |
| Total barang masuk (30 hari) | Σ quantity_change tipe `in` + `purchase` |
| Total barang keluar (30 hari) | Σ |quantity_change| tipe `out` |
| Grafik pergerakan | Masuk vs keluar per hari, 30 hari terakhir |
| Aktivitas terbaru | 10 stock_movements/activity_logs terakhir |
| Ringkasan pembelian | Jumlah & nilai pembelian completed bulan ini, jumlah draft |

Penyesuaian (opname) dan pembalikan ditampilkan terpisah di laporan agar angka masuk/keluar tidak menyesatkan. Catatan: menjumlahkan kg dan pcs sekaligus tidak bermakna; kartu "total kuantitas" akan diberi keterangan atau dirinci per satuan (diputuskan saat Tahap Dashboard).

### 13.6 Pola feedback

- **Loading**: skeleton (kotak abu-abu berdenyut) untuk daftar; spinner di tombol saat menyimpan.
- **Sukses**: toast hijau di pojok ("Stok keluar tersimpan. Sisa: 17 karung").
- **Error**: pesan di bawah field yang salah + toast merah untuk error umum.
- **Empty state**: ilustrasi ikon + kalimat + tombol aksi ("Belum ada produk. **Tambah produk pertama**").
- **Konfirmasi**: dialog untuk hapus, arsipkan, batalkan transaksi, selesaikan pembelian, konfirmasi opname — menampilkan dampaknya ("Stok Beras akan bertambah 10 karung").

> Wireframe detail per halaman bisa dibuat di Figma pada tahap frontend; dokumen ini menjadi acuannya.

---

## 14. Rekomendasi Teknologi dan Versinya

Diverifikasi pada 30 November 2026 dari dokumentasi/rilis resmi. **Nomor versi persis akan dicek ulang saat Tahap 1** dengan `php -v`, `composer show`, `npm view <paket> version`, karena rilis minor terus bertambah.

| Teknologi | Versi rekomendasi | Alasan |
|---|---|---|
| PHP | **8.4** | Didukung Laravel 13 (yang mendukung PHP 8.3–8.5); 8.4 sudah matang dan didukung luas oleh hosting. 8.5 masih lebih baru sehingga dukungan hosting belum merata |
| Laravel | **13.x** | Versi mayor terbaru (rilis Q1 2026), perbaikan keamanan sampai sekitar Q1 2028 — cukup panjang untuk proyek ini |
| Laravel Sanctum | Versi yang kompatibel dengan Laravel 13 (dipasang via `php artisan install:api`) | Paket resmi, ringan, cocok untuk token API SPA/mobile |
| Testing backend | **PHPUnit** (bawaan Laravel) | Gaya class dan method mudah dibaca untuk yang baru belajar OOP; dokumentasi melimpah. Pest juga bagus, tetapi menambah sintaks baru yang perlu dipelajari |
| Composer | 2.x terbaru | Package manager PHP |
| MySQL | **8.4 LTS** | Long Term Support; mendukung CHECK constraint, JSON, row locking InnoDB. Hindari MariaDB untuk konsistensi dengan target hosting |
| Node.js | **24 LTS** | Versi LTS aktif; memenuhi syarat Vite terbaru (Node 20.19+/22.12+) |
| React | **19.x** | Versi stabil terbaru |
| Vite | Versi mayor stabil terbaru (saat ini 8.x) via `npm create vite@latest` | Build tool cepat, template React resmi |
| Tailwind CSS | **4.x** dengan `@tailwindcss/vite` | Instalasi v4 lebih sederhana: plugin Vite + `@import "tailwindcss";`, tanpa file konfigurasi wajib |
| React Router | Versi mayor stabil terbaru, **mode deklaratif/data sederhana** untuk SPA | Tidak memakai mode framework/SSR agar tetap sederhana |
| Axios | 1.x | Interceptor memudahkan menyisipkan token dan menangani 401 secara terpusat |
| Recharts | Terbaru | Grafik berbasis komponen React, MIT, cukup untuk grafik garis/batang sederhana |
| lucide-react | Terbaru | Ikon open-source konsisten |
| Ekspor CSV | Tanpa library (fitur bawaan PHP `fputcsv` + streamed response) | Sesuai prinsip "jangan pasang library yang tidak perlu" |
| Ekspor Excel (opsional) | `openspout/openspout` atau `maatwebsite/excel` | Diputuskan setelah CSV stabil; keduanya open-source |
| Format tanggal/angka | `Intl` bawaan JavaScript | Tidak perlu library tambahan |
| Validasi form frontend | Validasi manual sederhana di komponen | Menghindari library form yang menambah konsep baru; backend tetap sumber validasi utama |

Library yang **sengaja tidak dipakai**: Redux/Zustand (Context API cukup), React Query (bisa dipertimbangkan nanti), UI kit besar (Material UI, dll), Inertia/Livewire (karena frontend dan backend sengaja dipisah sebagai API untuk SaaS dan aplikasi mobile kelak), paket multi-tenancy pihak ketiga (pendekatan `business_id` cukup ditulis sendiri dan lebih mudah dipahami).

---

## 15. Rencana Pengujian

### 15.1 Strategi

| Jenis | Alat | Kapan |
|---|---|---|
| Automated feature test backend | PHPUnit (`php artisan test`) + database testing (MySQL khusus test) | Setiap tahap backend; wajib lulus sebelum lanjut |
| Pengujian API manual | Postman (koleksi disimpan di `docs/postman/`) | Setiap endpoint baru |
| Pengujian UI manual | Browser + DevTools device mode (iPhone SE, Pixel, iPad, desktop) | Setiap tahap frontend |
| Pengujian perangkat nyata | HP Android/iOS di jaringan lokal | Tahap 14 |
| Uji backup/restore | `mysqldump` → restore ke database kosong → `stock:verify` | Tahap 15 |

Setiap tahap akan punya tabel hasil: **ID, skenario, langkah, hasil yang diharapkan, hasil aktual, status (Lulus/Gagal/Belum diuji)**. Status "Lulus" hanya diberikan setelah benar-benar dijalankan.

### 15.2 Daftar test case minimum

**Authentication**

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| AUTH-01 | Registrasi data valid | 201; user, bisnis, keanggotaan owner terbuat; token dikembalikan |
| AUTH-02 | Registrasi email sudah dipakai | 422, pesan email sudah terdaftar |
| AUTH-03 | Registrasi gagal di tengah (simulasi) | Tidak ada user/bisnis setengah jadi |
| AUTH-04 | Login benar | 200 + token; response tanpa password |
| AUTH-05 | Login password salah | 422 pesan umum "Email atau password salah" |
| AUTH-06 | Login 6× salah dalam 1 menit | 429 |
| AUTH-07 | Logout | Token dicabut; request berikut dengan token itu → 401 |
| AUTH-08 | Akses endpoint tanpa token | 401 |
| AUTH-09 | User dinonaktifkan mencoba akses | 403, token dicabut |

**Multi-tenant (paling penting)**

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| MT-01 | User A melihat daftar produk | Hanya produk bisnis A |
| MT-02 | User B melihat daftar produk | Hanya produk bisnis B |
| MT-03 | User A GET /products/{id produk B} | 404 |
| MT-04 | User A PUT/DELETE produk B | 404, data B tidak berubah |
| MT-05 | User A kirim `business_id` = B saat tambah produk | Produk tetap tersimpan di bisnis A |
| MT-06 | User A buat stok keluar untuk produk B | 422 produk tidak valid; stok B tidak berubah |
| MT-07 | User A buat PO dengan supplier/produk milik B | 422 |
| MT-08 | User A pakai kategori B pada produknya | 422 |
| MT-09 | Laporan & dashboard A | Tidak memuat angka dari B |
| MT-10 | Semua endpoint daftar diuji otomatis dengan 2 bisnis | Tidak ada kebocoran |

**Role**

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| ROLE-01 | Staff tambah produk | 403 |
| ROLE-02 | Staff catat stok keluar | 201 |
| ROLE-03 | Staff lihat produk | Tanpa `purchase_price` |
| ROLE-04 | Admin buka manajemen pengguna | 403 |
| ROLE-05 | Admin batalkan PO completed | 403 |
| ROLE-06 | Owner menonaktifkan dirinya sendiri | 422 |

**Produk & kategori**

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| PRD-01 | Tambah produk dengan stok awal 20 | Produk tersimpan; movement `initial` +20; current_stock 20 |
| PRD-02 | SKU duplikat di bisnis yang sama | 422 |
| PRD-03 | SKU sama di bisnis berbeda | Berhasil |
| PRD-04 | Edit produk mencoba mengubah current_stock | Field diabaikan; stok tetap |
| PRD-05 | Cari "beras", filter kategori, sort harga, halaman 2 | Hasil sesuai |
| PRD-06 | Arsipkan produk | Hilang dari daftar aktif; riwayat stok tetap ada |
| PRD-07 | Upload gambar > 2 MB / bukan gambar | 422 |
| CAT-01 | Hapus kategori yang masih dipakai | 422 dengan pesan jumlah produk |
| CAT-02 | Nama kategori duplikat dalam bisnis | 422 |

**Supplier**

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| SUP-01 | Tambah supplier (owner/admin) | 201; tersimpan di bisnis aktif; log `supplier.created` |
| SUP-02 | Nama supplier duplikat dalam bisnis (beda huruf besar/kecil, termasuk yang diarsipkan) | 422 |
| SUP-03 | Nama supplier sama di bisnis berbeda | Berhasil |
| SUP-04 | Nama kosong, telepon berisi huruf, atau email tidak valid | 422 |
| SUP-05 | Cari berdasarkan nama, nama kontak, atau telepon | Hasil sesuai; `%` tidak dianggap wildcard |
| SUP-06 | Arsipkan lalu pulihkan supplier | Hilang dari daftar aktif, muncul di `status=archived`, kembali setelah dipulihkan |
| SUP-07 | Staff membuka atau mengubah supplier | 403 |
| SUP-08 | User A GET/PUT/DELETE/restore supplier milik B | 404; data B tidak berubah |

**Stok**

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| STK-01 | Stok masuk 10 | current_stock +10; movement tercatat dengan before/after benar |
| STK-02 | Stok keluar 3 | current_stock −3 |
| STK-03 | Stok keluar melebihi stok | 422; stok tidak berubah; tidak ada movement |
| STK-04 | Jumlah 0 atau negatif | 422 |
| STK-05 | Kirim request sama 2× (idempotency_key sama) | Hanya 1 movement; stok berubah sekali |
| STK-06 | Simulasi error database di tengah transaksi | Rollback; stok & movement tidak berubah |
| STK-07 | Pembalikan stok keluar | Movement `reversal` +3; transaksi asli tetap ada |
| STK-08 | Membalik transaksi yang sama 2× | Ditolak (409) |
| STK-09 | Rekonsiliasi: current_stock = Σ quantity_change untuk semua produk | Sama |
| STK-10 | Dua transaksi keluar bersamaan melebihi stok | Satu berhasil, satu ditolak; stok tidak negatif |

**Pembelian**

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| PO-01 | Buat draft 2 item | Total = Σ subtotal (dihitung server); stok tidak berubah |
| PO-02 | Selesaikan draft | Status completed; stok tiap produk bertambah; movement `purchase` tercatat |
| PO-03 | Selesaikan 2× | Request kedua 409; stok tidak bertambah lagi |
| PO-04 | Edit PO completed | Ditolak |
| PO-05 | Batalkan draft | Status cancelled; stok tidak berubah |
| PO-06 | Batalkan completed, stok cukup | Movement `reversal` tercatat; stok kembali |
| PO-07 | Batalkan completed, stok sudah terpakai | 422; tidak ada perubahan |
| PO-08 | Pembelian tanpa supplier | Tersimpan; stok bertambah saat diselesaikan |
| PO-09 | Nomor pembelian | Urut per toko per bulan (zona waktu toko), tidak kembar walau dibuat bersamaan |
| PO-10 | Admin membatalkan pembelian completed | 403; owner wajib mengisi alasan |
| PO-11 | Produk dinonaktifkan/diarsipkan setelah draft dibuat, lalu diselesaikan | 422 menyebut nama produk; status tetap draft |
| PO-12 | "Simpan & selesaikan" dikirim ulang dengan `idempotency_key` sama | Hanya 1 pembelian; stok bertambah sekali |

**Opname, dashboard, laporan**

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| OPN-01 | Stok sistem 26, fisik 25 | Selisih −1; movement `adjustment` −1; alasan wajib |
| OPN-02 | Selisih 0 | Tidak membuat movement |
| OPN-03 | Stok berubah sebelum konfirmasi | 409, minta muat ulang |
| DSH-01 | Angka kartu dashboard | Sama dengan query manual di database |
| RPT-01 | Filter tanggal/produk/kategori/jenis | Data sesuai filter |
| RPT-02 | Ekspor CSV | Isi file sama dengan tabel laporan; terbuka benar di Excel (UTF-8 BOM, pemisah sesuai) |

**Responsivitas & keamanan umum**

| ID | Skenario | Hasil yang diharapkan |
|---|---|---|
| UI-01 | Lebar 360px, 768px, 1280px | Semua halaman bisa dipakai tanpa scroll horizontal yang mengganggu |
| UI-02 | Daftar produk di HP | Tampil sebagai kartu |
| SEC-01 | Input `<script>alert(1)</script>` pada nama produk | Tampil sebagai teks biasa, tidak dieksekusi |
| SEC-02 | Input `' OR 1=1 --` pada pencarian | Tidak ada error SQL; hasil wajar |
| SEC-03 | Request dari origin yang tidak diizinkan | Ditolak CORS |
| SEC-04 | Response API mana pun | Tidak berisi password, token lain, atau stack trace (production) |

---

## 16. Strategi Deployment

> **Penting:** Informasi harga dan kuota di bawah diperiksa pada **30 November 2026** dari halaman resmi/rilis yang tersedia. Layanan gratis bisa berubah atau dihentikan kapan saja. **Semua angka akan diverifikasi ulang di Tahap 15 sebelum benar-benar dipakai.** Item bertanda ⚠ belum bisa saya pastikan dari sumber resmi dan wajib dicek ulang.

### 16.1 Kebutuhan minimum agar aplikasi layak berjalan

- PHP 8.3+ dengan ekstensi standar Laravel, Composer, akses menjalankan `php artisan migrate`.
- MySQL 8 (atau kompatibel dengan dukungan foreign key dan transaksi InnoDB).
- HTTPS (wajib karena token dikirim di header).
- Penyimpanan file **persisten** untuk gambar produk/logo.
- Request JSON dari frontend tidak diblokir oleh "browser check" hosting.
- Cron job (untuk backup otomatis).

**Pekerjaan aplikasi yang wajib selesai sebelum deployment** (dicatat selama pengembangan):

- Thumbnail gambar produk berukuran kecil (±240 px, kolom baru `thumbnail_path`) agar daftar produk tidak mengunduh gambar ukuran penuh. Temuan Tahap 5.6c: lazy loading saja hanya sedikit menghemat kuota.

### 16.2 Hasil pemeriksaan layanan

| Layanan | Laravel? | MySQL? | Sleep? | Catatan & risiko | Kelayakan |
|---|---|---|---|---|---|
| **Cloudflare Pages** (frontend) | — (static) | — | Tidak | Gratis, HTTPS otomatis, boleh komersial; cocok untuk build React | ✅ Sangat layak untuk frontend |
| Netlify (frontend) | — | — | Tidak | Free tier dengan batas bandwidth/kredit | ✅ Alternatif frontend |
| Vercel Hobby (frontend) | — | — | Tidak | **Hanya untuk penggunaan non-komersial** | ⚠ Tidak cocok untuk produk SaaS |
| **Oracle Cloud Always Free** (VM) | Ya (pasang sendiri Nginx + PHP) | Ya (pasang MySQL di VM, atau MySQL HeatWave Always Free 50 GB) | Tidak | Butuh kartu kredit untuk verifikasi; kapasitas region kadang penuh; instance yang menganggur bisa diklaim kembali (reclaimed) oleh Oracle; perlu belajar administrasi server Linux | ✅ Satu-satunya opsi gratis yang benar-benar "always on" untuk Laravel + MySQL, tetapi paling teknis |
| Render Free | Ya (via Docker) | Tidak ada MySQL gratis (database gratis Render adalah PostgreSQL dan kedaluwarsa 30 hari) | Ya, tidur setelah 15 menit tidak aktif | Disk tidak persisten → gambar upload hilang saat redeploy; request pertama lambat | ⚠ Hanya untuk demo sementara |
| Railway Free | Ya | Ya | Ya (sleep saat idle) | Kredit hanya sekitar US$1/bulan → sangat cepat habis | ❌ Tidak cukup |
| Koyeb | — | — | — | Tidak lagi menyediakan instance compute gratis ⚠ | ❌ |
| Aiven MySQL Free | — | Tidak lagi | — | Paket MySQL gratis sudah dihentikan | ❌ |
| TiDB Cloud Starter | — | Kompatibel MySQL (gratis dengan kuota bulanan) | — | Bukan MySQL asli; perilaku foreign key/locking perlu diuji; data di luar negeri | ⚠ Cadangan database untuk demo |
| InfinityFree | PHP ada | MySQL ada | Tidak | Menerapkan pemeriksaan keamanan berbasis browser yang umumnya memblokir request API dari aplikasi SPA; tanpa SSH ⚠ | ❌ Tidak cocok untuk REST API |
| Alwaysdata Free | PHP + MySQL + SSH ⚠ | Ya ⚠ | Tidak ⚠ | Kuota kecil (perlu dicek); detail belum terverifikasi | ⚠ Kandidat demo, wajib dicek |

**Kesimpulan:** frontend React bisa di-host gratis dengan baik. Backend Laravel + MySQL yang **gratis, selalu aktif, dan layak** praktis hanya Oracle Cloud Always Free, dengan risiko dan beban teknis yang cukup tinggi. Untuk dipakai UMKM sungguhan, low-budget VPS jauh lebih realistis.

### 16.3 Pilihan A — Zero Budget

**A1. Pengembangan lokal (selalu Rp 0)**

| Komponen | Tool |
|---|---|
| PHP + Composer | Laravel Herd untuk Windows (versi gratis) **atau** instalasi PHP manual |
| MySQL | MySQL Community Server 8.4 LTS (installer resmi, gratis) |
| Node.js | Node 24 LTS |
| Editor & tools | VS Code, Git, GitHub (repo privat gratis), Postman, MySQL Workbench |

Pilihan final ditentukan di Tahap 1 setelah memeriksa laptop Anda (apa yang sudah terpasang, spesifikasi, versi Windows).

**A2. Demo online gratis**

```
[Browser] ──HTTPS──> Cloudflare Pages (React build)
          ──HTTPS──> Oracle Cloud Always Free VM
                     (Nginx + PHP-FPM 8.4 + Laravel + MySQL 8.4 + Let's Encrypt SSL)
Domain: subdomain gratis bawaan (*.pages.dev) + IP/subdomain gratis untuk API
```

Batasan & risiko:

- Tidak ada jaminan layanan (SLA); Oracle bisa mengubah kebijakan atau mengklaim instance yang dianggap idle.
- Butuh kartu kredit/debit untuk verifikasi akun Oracle (tidak ditagih selama memakai resource Always Free).
- Anda bertanggung jawab atas update keamanan server.
- Backup wajib disalin ke luar server (misalnya diunduh ke laptop atau ke Google Drive pribadi).
- **Tidak direkomendasikan untuk data bisnis pelanggan yang membayar.**

Cadangan jika Oracle tidak tersedia: backend demo di Render Free (Docker) + database TiDB Cloud Starter — hanya untuk presentasi, karena tidur setelah 15 menit dan file upload tidak persisten.

### 16.4 Pilihan B — Low Budget (rekomendasi untuk dipakai UMKM nyata)

**Rekomendasi utama: satu VPS kecil menjalankan semuanya**

```
Domain sendiri (mis. stokku.my.id) → Cloudflare DNS (gratis)
  app.domain → Cloudflare Pages (frontend, gratis)  ATAU  dilayani Nginx di VPS
  api.domain → VPS: Nginx + PHP-FPM 8.4 + Laravel + MySQL 8.4 + Let's Encrypt (gratis)
Backup harian mysqldump → disimpan 7 harian + 4 mingguan, salinan ke luar VPS
```

| Opsi VPS | Spesifikasi | Harga (dicek 30 Nov 2026) | Catatan |
|---|---|---|---|
| Hostinger VPS KVM 1 (Indonesia) | 1 vCPU, 4 GB RAM | ± Rp 116.900/bulan (kontrak 24 bulan, promo); perpanjangan ± Rp 193.900/bulan | Server dekat pengguna Indonesia; harga promo perlu diperhatikan saat perpanjangan |
| Contabo Cloud VPS (entry) | 4 vCPU, 8 GB RAM | ± €4,40/bulan (± Rp 75.000–85.000) + biaya lokasi Asia bila dipilih ⚠ | Spesifikasi besar, murah; dukungan & performa I/O bervariasi |
| DigitalOcean Droplet | 512 MB – 1 GB RAM | mulai US$4/bulan (512 MB); disarankan minimal paket 1 GB ⚠ | 512 MB terlalu kecil untuk PHP + MySQL; dokumentasi sangat bagus; ada region Singapura |
| Penyedia VPS lokal lain (IDCloudHost, DomaiNesia, dll) | 1–2 GB RAM | ⚠ perlu dicek | Pembayaran Rupiah, server di Indonesia |

**Estimasi biaya bulanan:**

| Komponen | Estimasi |
|---|---|
| VPS 1–2 vCPU, 2–4 GB RAM | Rp 75.000 – Rp 200.000 |
| Domain `.my.id` / `.com` (dibagi 12 bulan) | ± Rp 1.000 – Rp 15.000 ⚠ |
| SSL (Let's Encrypt), DNS (Cloudflare), hosting frontend (Cloudflare Pages) | Rp 0 |
| **Total** | **± Rp 80.000 – Rp 215.000/bulan** |

Alternatif paling hemat: **shared hosting Indonesia yang mendukung Laravel** (PHP 8.3+, MySQL, akses SSH, Composer, cron). Biasanya lebih murah dari VPS dan tanpa perlu mengurus server, tetapi sumber daya terbatas dan kadang pembatasan proses. Frontend hasil build bisa ditaruh di domain yang sama. Harga dan dukungan SSH ⚠ perlu dicek saat Tahap 15.

### 16.5 Desain agar mudah pindah hosting

- Semua konfigurasi (database, URL frontend, domain CORS, mail, disk storage) di `.env`; `.env.example` di Git tanpa nilai rahasia.
- Frontend memakai `VITE_API_URL` dari environment, bukan URL tertulis di kode.
- File upload melalui Laravel Storage (`public` disk) — nanti bisa diganti ke S3-compatible tanpa mengubah kode.
- Migration + seeder → database baru bisa dibangun ulang dengan satu perintah.
- Dokumen langkah deployment (runbook) ditulis di `docs/` pada Tahap 15.

### 16.6 Prosedur backup dan restore (garis besar)

**Backup harian (cron di server):**

1. `mysqldump --single-transaction --routines --triggers` database → file `.sql.gz` bertanggal.
2. Arsipkan folder `storage/app/public` (gambar).
3. Simpan 7 backup harian + 4 mingguan; hapus yang lebih lama.
4. Salin ke luar server (download berkala ke laptop atau sinkron ke penyimpanan cloud pribadi gratis).

**Restore:**

1. Buat database kosong.
2. Import file `.sql.gz`.
3. Kembalikan folder gambar.
4. Jalankan `php artisan stock:verify` untuk memastikan stok konsisten dengan riwayat.
5. Uji login dan beberapa halaman.

Restore **wajib diuji** minimal sekali sebelum aplikasi dipakai data nyata (Tahap 15).

---

## 17. Keputusan Teknis yang Perlu Disetujui

| Kode | Keputusan | Rekomendasi | Alasan | Dampak / alternatif |
|---|---|---|---|---|
| K-01 | Mode autentikasi Sanctum | **Token API (Bearer)** disimpan di `localStorage`, masa berlaku 7 hari, dicabut saat logout | Bekerja walaupun frontend & backend beda domain (wajib untuk opsi zero-budget: Cloudflare Pages + server lain); mudah diuji di Postman; mudah dipakai aplikasi mobile kelak | Risiko: token bisa dicuri jika ada celah XSS → dimitigasi dengan React escaping otomatis, tidak memakai `dangerouslySetInnerHTML`, CSP. Alternatif lebih aman: **Sanctum SPA cookie** (butuh frontend & API di domain induk yang sama + CSRF), bisa dipindah nanti saat sudah punya domain sendiri |
| K-02 | Tipe jumlah stok | **DECIMAL(12,2)** | Toko sembako menjual per kg/liter | Sedikit lebih rumit dari INT (format angka desimal di UI). Alternatif: INT dan menyarankan satuan terkecil (gram) |
| K-03 | Stok awal | Dicatat sebagai movement `initial` saat produk dibuat | Rumus stok tetap konsisten sejak awal | — |
| K-04 | Hapus produk/supplier | **Soft delete (arsip)** | Riwayat & laporan tetap utuh | SKU yang diarsip tidak bisa dipakai ulang (bisa dipulihkan) |
| K-05 | Multi-bisnis per akun | Struktur DB mendukung (`business_user`, `current_business_id`); UI pindah bisnis **belum** dibuat | Sesuai permintaan: siap berkembang, tidak rumit sekarang | Menambah UI pindah bisnis nanti tanpa ubah struktur tabel |
| K-06 | Izin | Matriks tetap per role (bagian 3.2) | Sederhana dan mudah diuji | Izin per pengguna menjadi pengembangan lanjutan |
| K-07 | Pembatalan PO completed saat stok sudah terpakai | **Ditolak** dengan pesan jelas | Stok tidak boleh negatif | Pengguna mencatat retur/stok keluar sebagian secara manual |
| K-08 | Struktur repository | **Monorepo** (`backend/`, `frontend/`, `docs/`) dalam satu repo GitHub | Mudah dikelola sendirian; perubahan API & UI dalam satu commit | Bisa dipecah jadi dua repo nanti |
| K-09 | Testing backend | **PHPUnit** | Lebih familiar untuk belajar OOP | Alternatif: Pest |
| K-10 | Reset password lupa | MVP: owner mereset password anggota; reset mandiri via email ditunda | Menghindari ketergantungan layanan email | Saat butuh, pakai SMTP gratis berkuota kecil |
| K-11 | Laporan Excel | CSV dulu; Excel setelah CSV stabil | Sesuai prioritas | — |
| K-12 | Versi API | Prefix `/api/v1` | Memudahkan perubahan besar di masa depan tanpa merusak klien lama | — |
| K-13 | Zona waktu | Simpan UTC, tampilkan sesuai `businesses.timezone` | Indonesia punya WIB/WITA/WIT; siap SaaS | — |

---

## 18. Penyesuaian Urutan Tahapan (usulan)

> Diperbarui oleh [Perubahan 01](perubahan-01-penjualan-dan-alasan-stok.md#6-urutan-tahap-terbaru): Penjualan menjadi Tahap 9, tahap sesudahnya bergeser satu nomor.

Usulan perubahan: **Dashboard dipindah setelah Riwayat Pergerakan Stok**, karena seluruh angka dashboard berasal dari produk, stok, dan pembelian. Jika dibuat di awal, dashboard hanya berisi angka nol atau data palsu dan harus ditulis ulang. Di Tahap 4 cukup dibuat halaman dashboard kosong (kerangka) agar layout bisa diuji.

| Tahap | Isi |
|---|---|
| 0 | Analisis & perencanaan (dokumen ini) |
| 1 | Persiapan lingkungan |
| 2 | Backend Laravel: project, MySQL, migration, model, relasi |
| 3 | Authentication & multi-tenant (+ test isolasi) |
| 4 | Frontend React: Vite, Tailwind, routing, layout, login/registrasi, kerangka dashboard |
| 5 | Produk & kategori |
| 6 | Supplier |
| 7 | Stok masuk & keluar (+ pembalikan) |
| 8 | Pembelian |
| 9 | Riwayat pergerakan stok |
| 10 | **Dashboard** (dipindah ke sini) |
| 11 | Stock opname |
| 12 | Laporan |
| 13 | Manajemen pengguna & pengaturan bisnis |
| 14 | Pengujian menyeluruh & perbaikan bug |
| 15 | Deployment (+ uji backup/restore) |
| 16 | Evaluasi & pengembangan lanjutan |

Jika Anda lebih suka urutan asli, urutan asli tetap bisa diikuti.

---

## 19. Glosarium Istilah Teknis

| Istilah | Arti sederhana | Contoh di aplikasi stok |
|---|---|---|
| API | "Pelayan" yang menerima pesanan data dari frontend dan mengantarkan hasilnya | Frontend meminta daftar produk ke API |
| Endpoint | Alamat spesifik di API untuk satu jenis permintaan | `GET /api/v1/products` = ambil daftar produk |
| REST | Gaya penamaan endpoint memakai kata benda + method HTTP | `POST` = tambah, `PUT` = ubah, `DELETE` = hapus |
| JSON | Format teks pertukaran data | `{ "name": "Beras", "current_stock": 26 }` |
| Frontend | Bagian yang dilihat pengguna | Halaman daftar produk di HP |
| Backend | Bagian di server yang memproses aturan dan data | Mengecek stok cukup sebelum stok keluar |
| Migration | File PHP yang berisi "resep" membuat/mengubah tabel | Membuat tabel `products` tanpa klik-klik di phpMyAdmin |
| Seeder | File untuk mengisi data contoh | Membuat 2 toko demo dengan 20 produk |
| Model | Class PHP yang mewakili satu tabel | `Product` mewakili tabel `products` |
| Controller | Class yang menerima request dan menentukan respons | `ProductController@store` menyimpan produk baru |
| Middleware | Pemeriksa yang berjaga sebelum request sampai ke controller | Menolak request tanpa token login |
| Form Request | Class khusus validasi input | Memastikan SKU diisi dan unik di bisnis ini |
| Primary Key | Nomor identitas unik setiap baris | `products.id = 15` |
| Foreign Key | Kolom yang menunjuk data di tabel lain dan dijaga database | `products.category_id` menunjuk `categories.id` |
| Relationship | Hubungan antar model di Laravel | `$product->category->name` |
| Index | "Daftar isi" agar pencarian di database cepat | Index pada `(business_id, sku)` |
| Unique constraint | Aturan database bahwa nilai tidak boleh kembar | SKU tidak boleh kembar dalam satu toko |
| Soft delete | Data ditandai terhapus, bukan dihapus sungguhan | Produk diarsipkan, riwayatnya tetap |
| Authentication | Memastikan **siapa** Anda | Login dengan email dan password |
| Authorization | Memastikan **apa yang boleh** Anda lakukan | Staff tidak boleh menghapus produk |
| Token | "Kartu akses" digital setelah login | Dikirim di setiap request sebagai bukti sudah login |
| Hash | Mengubah password menjadi kode acak yang tidak bisa dikembalikan | Password "rahasia123" disimpan sebagai `$2y$12$...` |
| Multi-tenant | Satu aplikasi dipakai banyak pelanggan dengan data terpisah | Toko A dan Toko B di satu aplikasi, saling tidak bisa melihat |
| Tenant | Satu pelanggan/penyewa di aplikasi multi-tenant | Satu UMKM = satu tenant |
| Global scope | Filter otomatis yang selalu ditambahkan ke query model | `WHERE business_id = 1` otomatis pada semua query produk |
| Database transaction | Kumpulan perubahan yang berhasil semua atau batal semua | Simpan riwayat + ubah stok; jika satu gagal, keduanya batal |
| Rollback / Commit | Membatalkan / mengesahkan transaction | Stok keluar ditolak → rollback |
| Row locking | Mengunci baris data agar tidak diubah dua proses bersamaan | Dua kasir mengurangi stok produk yang sama |
| Idempotency | Mengirim permintaan yang sama berkali-kali hasilnya tetap sekali | Tombol Simpan tertekan dua kali, stok tetap berkurang sekali |
| CORS | Aturan browser tentang website mana yang boleh memanggil API | Hanya domain frontend kita yang diizinkan |
| XSS | Serangan menyisipkan script berbahaya lewat input | Nama produk berisi `<script>` |
| SQL Injection | Serangan menyisipkan perintah SQL lewat input | Pencarian berisi `' OR 1=1 --` |
| Environment variable (.env) | File konfigurasi rahasia di luar kode | Password database tidak ditulis di kode |
| SPA | Single Page Application: halaman berganti tanpa memuat ulang seluruh website | Aplikasi React kita |
| Deployment | Memasang aplikasi di server agar bisa diakses via internet | Upload ke VPS |
| VPS | Server virtual yang disewa dan dikelola sendiri | Server tempat Laravel dan MySQL berjalan |

---

## Checklist Penyelesaian Tahap 0

- [ ] Analisis kebutuhan dan ruang lingkup MVP disetujui
- [ ] Matriks hak akses disetujui
- [ ] ERD dan struktur tabel disetujui
- [ ] Arsitektur dan struktur folder disetujui
- [ ] Rancangan halaman & pola UI/UX disetujui
- [ ] Daftar teknologi dan versi disetujui
- [ ] Rencana pengujian disetujui
- [ ] Strategi deployment dipahami (zero vs low budget)
- [ ] Keputusan K-01 s.d. K-13 disetujui atau diubah
- [ ] Urutan tahapan disetujui (usulan atau asli)

**Tahap 1 belum dimulai sampai Tahap 0 disetujui.**
