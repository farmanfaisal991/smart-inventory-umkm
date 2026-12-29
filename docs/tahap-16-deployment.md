# Tahap 16 — Deployment

Harga dan kuota di dokumen ini diperiksa dari situs resmi masing-masing layanan pada **29 Desember 2026**. Harga hosting sering berubah dan banyak yang berupa harga promo, jadi periksa kembali halaman resminya sebelum membeli.

## 1. Ringkasan

- **Untuk dipakai UMKM sungguhan (disarankan): Pilihan B1** — shared hosting berbayar murah yang menyediakan SSH, Composer, cron, MySQL, dan SSL gratis, mis. DomaiNesia Nimbus Go (Rp32.000/bulan, harga perpanjangan sama) atau Hostinger Premium (Rp24.900/bulan jika membayar 48 bulan di muka).
- **Untuk demo atau tugas tanpa biaya: Pilihan A** — jalankan lokal, atau di VM Oracle Cloud Always Free.
- **Status:** semua artefak deploy sudah siap dan diuji di lokal. Deploy ke server nyata belum dilakukan karena memerlukan akun, pembayaran, atau verifikasi kartu atas nama pemilik proyek (lihat bagian 11).

## 2. Kebutuhan aplikasi di server

| Komponen | Kebutuhan |
| -------- | --------- |
| Backend | PHP ≥ 8.3 (syarat Laravel 13) dengan ekstensi ctype, curl, dom, fileinfo, filter, hash, mbstring, openssl, pcre, pdo, pdo_mysql, session, tokenizer, xml; Composer. |
| Database | MySQL ≥ 5.7 (dikembangkan dengan 8.4) dan program `mysqldump`/`mysql` untuk backup. |
| Akses | SSH sangat disarankan (menjalankan `composer`, `artisan migrate`, `storage:link`). |
| Penjadwal | Cron tiap menit untuk `php artisan schedule:run` (backup harian dan pembersihan token). |
| File | Folder `storage/app/public` yang bisa ditulis + symlink `public/storage` (gambar produk dan logo). |
| HTTPS | Sertifikat SSL (Let's Encrypt/AutoSSL), wajib karena token login dikirim di setiap permintaan. |
| Frontend | Hosting file statis hasil `npm run build` dengan aturan rewrite SPA (sudah disediakan `.htaccess`). |

## 3. Hasil riset layanan

| Layanan | Yang didapat | Batasan dan risiko | Sumber |
| ------- | ------------ | ------------------ | ------ |
| Oracle Cloud Always Free | VM Ampere A1 total 4 OCPU dan 24 GB RAM (3.000 OCPU-jam dan 18.000 GB-jam per bulan), 2 VM AMD micro (1/8 OCPU, 1 GB), block storage 200 GB, transfer keluar 10 TB/bulan, 1 MySQL HeatWave (50 GB). | Instans dapat diambil kembali bila CPU, jaringan, dan memori (A1) di bawah 20% selama 7 hari. Server dikelola sendiri. Pendaftaran meminta verifikasi identitas/kartu (periksa saat mendaftar). | docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm |
| Cloudflare Pages (free) | Hosting statis, permintaan aset statis gratis dan tanpa batas, 500 build/bulan, 100 project, 20.000 file per situs. | Hanya frontend (backend Laravel tidak bisa). | developers.cloudflare.com/pages/platform/limits/ |
| Netlify (free) | 300 kredit/bulan (deploy produksi 15 kredit, bandwidth 20 kredit per GB). | Kuota berbasis kredit; hanya frontend. | netlify.com/pricing |
| InfinityFree | Gratis, PHP 8.4, disk 5 GB, MySQL. | Tanpa SSH, cron, dan command line (Composer/artisan dijalankan di lokal lalu unggah via FTP), 50.000 hits/hari, batas inode ketat, document root tidak bisa diubah, scheduler tidak jalan. | forum.infinityfree.com (panduan Laravel, 2026), infinityfree.com |
| Render (free) | Web service gratis. | Tidur setelah 15 menit tanpa trafik; tidak ada MySQL gratis (Postgres gratis kedaluwarsa 30 hari). | render.com/docs/free |
| Aiven for MySQL | — | **Free tier dihentikan**; layanan gratis dimatikan 21 Desember 2026. Contoh nyata layanan yang dulu gratis kini berbayar. | aiven.io/docs/products/mysql/howto/mysql-free-tier-migration-options |
| TiDB Cloud Starter | Gratis per instans 5 GiB penyimpanan baris + 5 GiB kolom + 50 juta Request Unit/bulan. | Kompatibel MySQL tetapi bukan MySQL; koneksi ditolak/dibatasi bila kuota habis. | docs.pingcap.com/tidbcloud/serverless-limitations/ |
| Hostinger web hosting | Single Rp12.900/bln (tanpa SSH); **Premium Rp24.900/bln** (bayar Rp1.195.200 untuk 48 bulan, perpanjangan Rp84.900/bln, 20 GB, RAM 2 GB, SSH dan Composer); Unlimited Rp38.900/bln. Cron, SSL gratis, pilihan versi PHP. | Harga terendah hanya untuk kontrak 48 bulan; perpanjangan jauh lebih mahal. | hostinger.com/id/harga, support Hostinger (SSH dan Composer) |
| DomaiNesia | Nimbus One Rp18.000/bln (tanpa SSH); **Nimbus Go Rp32.000/bln**, harga perpanjangan sama (15 GB NVMe, RAM 1 GB, SSH, Git, cron, MySQL, Let's Encrypt, PHP 8.x, Laravel disebut didukung, gratis domain .COM tahun pertama untuk pembelian minimal 1 tahun). | Sumber daya dibagi dengan pengguna lain. | domainesia.com/hosting/ |
| Hostinger VPS | KVM 1 Rp116.900/bln (bayar 24 bulan Rp2.805.600, perpanjangan Rp193.900/bln): 1 vCPU, 4 GB RAM, 50 GB NVMe, 4 TB bandwidth. | Server dikelola sendiri. | hostinger.com/id/vps-hosting |
| DigitalOcean Droplet | Basic US$4/bln (512 MiB, 10 GiB SSD) dan US$6/bln (1 GiB, 25 GiB SSD, 1.000 GiB transfer). | Server dikelola sendiri; ditagih dalam dolar. | digitalocean.com/pricing/droplets |

## 4. Pilihan A — Zero budget

**A1. Lokal (selalu bisa, Rp0).** Jalankan `php artisan serve` dan `npm run dev` seperti selama pengembangan. Untuk demo dari HP di Wi-Fi yang sama: `php artisan serve --host=0.0.0.0 --port=8000` dan `npm run dev -- --host`, lalu isi `VITE_API_URL=http://IP-LAPTOP:8000/api/v1` dan tambahkan `http://IP-LAPTOP:5173` ke `CORS_ALLOWED_ORIGINS`.

**A2. Oracle Cloud Always Free (dapat diakses dari internet, Rp0).** Satu VM Ampere A1 (mis. 1 OCPU, 6 GB RAM) dengan Ubuntu, Nginx, PHP-FPM, dan MySQL di VM yang sama; langkahnya sama dengan bagian 7.4. HTTPS memerlukan nama domain: domain milik sendiri (berbayar) atau subdomain dari layanan DNS gratis (periksa ketentuannya).

Batasan dan risiko A2:
- VM bertrafik rendah bisa dianggap idle dan diambil kembali (ketentuan 20%/7 hari), jadi backup rutin ke luar server wajib.
- Kapasitas Ampere A1 di sebagian region kadang tidak tersedia (laporan komunitas, bukan ketentuan resmi).
- Keamanan server (update, firewall) menjadi tanggung jawab sendiri.
- Ketentuan free tier dapat berubah kapan saja; contoh terbaru adalah Aiven yang menghentikan MySQL gratisnya.

**A3. InfinityFree — tidak disarankan.** Tanpa SSH dan cron, `migrate`, `storage:link`, backup terjadwal, dan pembersihan token tidak bisa dijalankan di server; folder `vendor` (ribuan file) harus diunggah via FTP dan berisiko melewati batas inode.

Kesimpulan: pilihan gratis cocok untuk demo dan tugas, tetapi tidak menjamin aplikasi aktif selamanya dan tidak disarankan untuk data toko sungguhan.

## 5. Pilihan B — Low budget

**B1 (disarankan): shared hosting dengan SSH.**
- DomaiNesia Nimbus Go: Rp32.000/bulan, harga perpanjangan sama, sehingga ±Rp384.000/tahun; gratis domain .COM tahun pertama untuk pembelian minimal 1 tahun.
- Hostinger Premium: Rp24.900/bulan hanya dengan membayar 48 bulan sekaligus (Rp1.195.200), lalu Rp84.900/bulan saat perpanjangan.
- Alasan: PHP, MySQL, SSH, Composer, cron, dan SSL gratis tersedia dalam satu paket; server dikelola penyedia; dukungan berbahasa Indonesia; biaya terendah yang memenuhi semua kebutuhan bagian 2.
- Batasan: sumber daya dibagi (RAM 1–2 GB), proses yang berjalan terus-menerus (queue worker) tidak didukung — aplikasi ini memang tidak memakainya.
- Estimasi biaya bulanan: **Rp24.900–Rp32.000** + domain (tahun pertama bisa gratis; tahun berikutnya sesuai harga registrar).

**B2: VPS** — DigitalOcean US$6/bulan (1 GiB) atau Hostinger KVM 1 Rp116.900/bulan (kontrak 24 bulan). Cocok bila jumlah toko pengguna sudah banyak dan perlu kendali penuh; konsekuensinya harus mengelola server sendiri.

Jika layanan di atas tidak tersedia, pilih penyedia lain dengan checklist bagian 2 (PHP ≥ 8.3, MySQL, SSH, cron, SSL) dan pastikan harga perpanjangannya, bukan hanya harga promo.

Frontend bisa ditaruh di hosting yang sama (folder domain utama) atau di Cloudflare Pages (gratis).

## 6. Arsitektur yang disarankan (B1)

```
https://tokoanda.com       -> frontend (isi folder dist/)
https://api.tokoanda.com   -> backend Laravel (document root = backend/public)
MySQL                      -> database di hosting yang sama
Cron tiap menit            -> php artisan schedule:run
                              (backup 23.30 WIB, hapus token kedaluwarsa)
```

## 7. Langkah deploy

### 7.1 Persiapan di laptop

1. Pastikan pengujian Tahap 15 lulus (`php artisan test`, `npm run lint`, `composer audit`, `npm audit`).
2. Buat `frontend/.env.production.local` (otomatis diabaikan Git) berisi `VITE_API_URL=https://api.tokoanda.com/api/v1`, lalu `npm run build`. Hasilnya folder `frontend/dist/` yang sudah berisi `.htaccess`.
3. Beri tanda versi: `git tag v1.0.0` lalu `git push --tags`.

### 7.2 Backend di shared hosting (cPanel/hPanel dengan SSH)

1. Buat database MySQL beserta user khusus yang hanya berhak atas database tersebut.
2. Masuk SSH, lalu ambil kode di luar folder publik:
   ```
   git clone https://github.com/farmanfaisal991/smart-inventory-umkm.git
   cd smart-inventory-umkm/backend
   composer install --no-dev --optimize-autoloader
   cp .env.example .env
   ```
   Di Hostinger, jika versi PHP di SSH berbeda, gunakan `/opt/alt/php84/usr/bin/php` dan `/usr/local/bin/composer2` (sesuai panduan resmi Hostinger).
3. Isi `.env` produksi:

   | Variabel | Nilai |
   | -------- | ----- |
   | `APP_ENV` / `APP_DEBUG` | `production` / `false` |
   | `APP_URL` | `https://api.tokoanda.com` |
   | `LOG_LEVEL` | `warning` |
   | `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` | sesuai database langkah 1 |
   | `CORS_ALLOWED_ORIGINS` | `https://tokoanda.com` |
   | `SANCTUM_EXPIRATION` | `10080` (7 hari) |
   | `BACKUP_MYSQLDUMP`, `BACKUP_MYSQL` | path lengkap bila tidak ada di PATH |
   | `BACKUP_KEEP` | `14` |

4. Jalankan:
   ```
   php artisan key:generate
   php artisan migrate --force
   php artisan storage:link
   php artisan config:cache
   php artisan route:cache
   ```
   Jangan menjalankan `--seed` di produksi (data demo). Pemilik toko mendaftar sendiri lewat halaman Daftar.
5. Arahkan subdomain `api.tokoanda.com` ke folder `backend/public`. Jangan menaruh seluruh folder backend di dalam folder publik.
6. Tambahkan cron: `* * * * * cd /home/USER/smart-inventory-umkm/backend && php artisan schedule:run >> /dev/null 2>&1`.
7. Aktifkan SSL gratis untuk kedua domain dan paksa HTTPS.

### 7.3 Frontend

Unggah isi `frontend/dist/` ke folder domain utama. `.htaccess` mengarahkan alamat seperti `/products/3` ke `index.html` dan mengatur cache (index.html selalu diambil ulang, file di `assets/` di-cache lama karena namanya unik).

Alternatif Cloudflare Pages: root `frontend`, build command `npm run build`, output `dist`, variabel `VITE_API_URL`; ikuti dokumentasi Cloudflare Pages untuk pengaturan aplikasi satu halaman (SPA).

### 7.4 VPS (A2 atau B2), ringkas

1. Ubuntu 24.04: pasang Nginx, MySQL, PHP-FPM (8.3 bawaan Ubuntu 24.04 sudah memenuhi syarat) beserta ekstensi di bagian 2, Composer, dan Certbot. Aktifkan firewall untuk SSH, HTTP, dan HTTPS saja.
2. Langkah backend sama dengan 7.2 nomor 1–4 dan 6.
3. Nginx: blok `api.tokoanda.com` dengan `root .../backend/public;` dan `try_files $uri $uri/ /index.php?$query_string;` (diteruskan ke PHP-FPM); blok `tokoanda.com` dengan `root .../frontend/dist;` dan `try_files $uri /index.html;`.
4. HTTPS: `certbot --nginx -d tokoanda.com -d api.tokoanda.com` (perpanjangan otomatis).

## 8. Backup dan restore database

**Perintah**
- `php artisan db:backup [--keep=N]` — membuat `storage/app/backups/backup-{database}-{YYYYmmdd-HHiiss}.sql` dengan `mysqldump --single-transaction` (snapshot konsisten tanpa mengunci tabel), lalu menyisakan N backup terbaru (bawaan `BACKUP_KEEP`=14). Password tidak ditulis di baris perintah; kredensial diberikan lewat file opsi sementara yang langsung dihapus.
- `php artisan db:restore [file] [--force]` — tanpa nama file memakai backup terbaru. Meminta konfirmasi, **membuat backup pengaman keadaan saat ini**, mengosongkan database (`db:wipe`), lalu mengimpor file. Jika backup berasal dari versi lama, lanjutkan dengan `php artisan migrate --force`.
- Terjadwal otomatis setiap hari pukul 23.30 WIB (`backend/routes/console.php`), asalkan cron bagian 7.2 nomor 6 aktif.

**Prosedur di produksi**
1. Unduh backup terbaru minimal seminggu sekali (SFTP/File Manager) ke tempat lain (laptop, Google Drive). Backup yang hanya ada di server yang sama tidak menolong bila server rusak atau akun ditutup.
2. Cadangkan juga folder `backend/storage/app/public` (gambar produk dan logo); backup database tidak memuat file gambar.
3. Fitur backup panel hosting (mis. JetBackup di DomaiNesia, backup mingguan/harian di Hostinger) menjadi lapisan tambahan, bukan pengganti.
4. Sesekali uji restore ke database cadangan (bukan database produksi).

**Hasil uji (29 Desember 2026, database uji `smart_inventory_test`)**

| Langkah | Hasil |
| ------- | ----- |
| `db:backup` | File 40,9 KB berisi `CREATE TABLE` dan `INSERT` semua tabel; password tidak tertulis di file. |
| Ubah data setelah backup | Nama produk #1 menjadi "BERAS DIUBAH" dan 1 kategori ditambahkan (5 → 6 kategori). |
| `db:restore <file> --force` | Backup pengaman dibuat otomatis; produk #1 kembali "Beras Premium 5 kg", kategori kembali 5, jumlah pergerakan stok tetap 10. |
| Restore backup pengaman | Data kembali ke keadaan sebelum restore ("BERAS DIUBAH", 6 kategori) — restore yang salah pilih file bisa dibatalkan. |
| `db:backup --keep=2` | Backup lama terhapus, tersisa 2 file terbaru. |
| Restore file yang tidak ada | Ditolak dengan pesan "File backup tidak ditemukan." (exit code 1). |
| Diulang setelah pembaruan dependensi | Backup dan restore tanpa nama file tetap berhasil. |

## 9. Memperbarui versi dan rollback

- **Update:** di server, `git pull` lalu `bash deploy.sh` dari folder backend (mode pemeliharaan, `composer install --no-dev`, `db:backup`, `migrate --force`, cache konfigurasi dan route). Lalu unggah `dist/` hasil build terbaru. Di Hostinger: `PHP_BIN=/opt/alt/php84/usr/bin/php COMPOSER_BIN=/usr/local/bin/composer2 bash deploy.sh`.
- **Rollback:** `git checkout v1.0.0` (tag sebelumnya) lalu `bash deploy.sh`. Jika migrasi baru merusak data, kembalikan dengan `php artisan db:restore <backup sebelum deploy> --force`.

## 10. Checklist setelah deploy

- [ ] `https://api.tokoanda.com/api/v1/health` membalas `status: ok` dan `database: ok`.
- [ ] Kedua domain bergembok HTTPS; alamat `http://` dialihkan ke `https://`.
- [ ] Alamat API yang tidak ada membalas JSON 404 tanpa detail error (tanda `APP_DEBUG=false`).
- [ ] Daftar toko baru, login, tambah produk dengan stok awal, stok masuk/keluar, penjualan, pembelian, opname, laporan dan ekspor CSV.
- [ ] Unggah gambar produk dan logo, lalu pastikan gambarnya tampil (menandakan `storage:link` benar).
- [ ] Coba dari HP.
- [ ] Keesokan harinya ada file backup baru di `storage/app/backups` (cron berjalan).

## 11. Status dan langkah berikutnya

Sudah siap dan diuji lokal: perintah `db:backup`/`db:restore` beserta jadwal harian, `backend/deploy.sh`, `frontend/public/.htaccess`, variabel `BACKUP_*` di `backend/.env.example`, CORS untuk nama file ekspor, serta seluruh pengujian Tahap 15.

Yang masih menunggu pemilik proyek: memilih pilihan deploy, lalu membuat akun hosting/domain (atau Oracle Cloud). Setelah itu ikuti bagian 7 dan 10, kemudian catat alamat aplikasi dan hasil checklist di dokumen ini. Kriteria "aplikasi berhasil di-deploy ke lingkungan target" baru terpenuhi setelah langkah tersebut.
