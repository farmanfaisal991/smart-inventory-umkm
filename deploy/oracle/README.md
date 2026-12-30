# Deploy ke Oracle Cloud Always Free (demo)

Tujuan: aplikasi bisa dibuka siapa saja lewat internet tanpa biaya, dengan satu alamat HTTPS,
misalnya `https://smartinventory-faisal.duckdns.org`.

Pilihan ini untuk **demo**, bukan untuk data toko sungguhan (lihat bagian Batasan).
Ketentuan Always Free diperiksa pada 29 Desember 2026; periksa ulang saat mendaftar.

## Gambaran

```
https://NAMA.duckdns.org/            -> frontend React (frontend/dist)
https://NAMA.duckdns.org/api/...     -> backend Laravel (backend/public)
https://NAMA.duckdns.org/storage/... -> gambar produk dan logo
MySQL 8.0 di VM yang sama, hanya bisa diakses dari dalam VM
```

Frontend dan API berada di domain yang sama, jadi frontend cukup memanggil alamat relatif `/api/v1`.

Server demo memakai `APP_ENV=staging` karena `DemoSeeder` sengaja menolak berjalan di `production`.
`APP_DEBUG=false` tetap dipakai sehingga detail error tidak tampil ke pengunjung.
Untuk server tanpa data demo, jalankan script dengan `SEED_DEMO=no` (hasilnya `APP_ENV=production`).

File pendukung:

- `deploy/oracle/setup-server.sh` — memasang dan mengatur semua kebutuhan server (Nginx, PHP 8.4, MySQL, Composer, `.env`, migrasi, data demo, HTTPS, cron).
- `deploy/oracle/nginx-smart-inventory.conf` — konfigurasi Nginx yang dipakai script.
- `frontend/.env.production.local` — `VITE_API_URL=/api/v1` untuk build frontend (tidak ikut ke Git).

## Yang perlu disiapkan

- Email dan nomor HP aktif.
- Kartu debit/kredit untuk verifikasi pendaftaran Oracle (baca ketentuannya saat mendaftar).
- Akun GitHub (untuk login DuckDNS).
- Laptop Windows dengan PowerShell; `ssh` dan `scp` sudah tersedia di Windows 10/11.

## Langkah 1 — Daftar Oracle Cloud Free Tier

1. Buka https://signup.cloud.oracle.com dan isi data diri sampai verifikasi selesai.
2. Pilih **Home Region** terdekat (mis. Singapore, atau region Indonesia bila tersedia di daftar). Home region tidak bisa diganti, dan sumber daya Always Free hanya ada di home region.
3. Tidak perlu upgrade ke paket berbayar.

## Langkah 2 — Buat VM

1. Menu ☰ → **Compute** → **Instances** → **Create instance**.
2. Name: `smart-inventory`.
3. Image: **Canonical Ubuntu 24.04** (bukan yang Minimal).
4. Shape: **Ampere** → `VM.Standard.A1.Flex`, **1 OCPU** dan **6 GB** memory (bertanda *Always Free-eligible*).
   - Jika muncul *Out of capacity*, coba lagi beberapa saat kemudian atau pilih availability domain lain.
   - Alternatif: `VM.Standard.E2.1.Micro` (AMD, RAM 1 GB). Script otomatis menambah swap 2 GB.
5. Networking: biarkan membuat VCN dan subnet publik baru, pastikan **Assign a public IPv4 address** aktif.
6. Add SSH keys: pilih **Generate a key pair for me** → **Download private key**.
   Simpan sebagai `C:\Users\<nama-user>\.ssh\oracle-smart-inventory.key`. Jangan simpan di folder proyek.
7. Klik **Create**, tunggu status **Running**, lalu catat **Public IP address**.

## Langkah 3 — Buka port 80 dan 443 di Oracle

1. Di halaman instance, bagian **Primary VNIC**, klik nama **Subnet**.
2. Buka **Security Lists** (atau tab **Security**) → **Default Security List** → **Add Ingress Rules**.
3. Isi: Source CIDR `0.0.0.0/0`, IP Protocol `TCP`, Destination Port Range `80` → **Add Ingress Rules**.
4. Ulangi untuk port `443`.

Firewall di dalam VM (iptables) dibuka otomatis oleh script.

## Langkah 4 — Buat alamat gratis di DuckDNS

1. Buka https://www.duckdns.org dan login dengan GitHub.
2. Ketik nama subdomain (mis. `smartinventory-faisal`) → **add domain**.
3. Isi kolom **current ip** dengan Public IP VM → **update ip**.

Alamat aplikasi menjadi `smartinventory-faisal.duckdns.org`.

## Langkah 5 — Push kode terbaru ke GitHub (laptop)

Script deploy harus sudah ada di GitHub sebelum di-clone di VM. Repository harus **public** agar bisa di-clone tanpa login.

## Langkah 6 — Masuk ke VM lewat SSH (PowerShell laptop)

```
ssh -i $HOME\.ssh\oracle-smart-inventory.key ubuntu@IP_PUBLIK
```

Ketik `yes` saat ditanya pertama kali. Jika muncul *UNPROTECTED PRIVATE KEY FILE*, jalankan lalu coba lagi:

```
icacls $HOME\.ssh\oracle-smart-inventory.key /inheritance:r /grant:r "$($env:USERNAME):(R)"
```

## Langkah 7 — Jalankan script setup (di VM)

Ganti nama domain dan email dengan milik Anda:

```
sudo apt-get update && sudo apt-get install -y git
sudo mkdir -p /var/www && sudo chown ubuntu:ubuntu /var/www
git clone https://github.com/farmanfaisal991/smart-inventory-umkm.git /var/www/smart-inventory-umkm
cd /var/www/smart-inventory-umkm
DOMAIN=smartinventory-faisal.duckdns.org EMAIL=email@anda.com bash deploy/oracle/setup-server.sh
```

Proses sekitar 10–20 menit. Berhasil jika di bagian akhir muncul
`{"status":"ok",...,"database":"ok",...}` dan `Alamat aplikasi: https://...`.

Jika berhenti di tengah, perbaiki penyebabnya lalu jalankan perintah terakhir lagi; script aman diulang.
Password database dibuat acak dan disimpan di `/home/ubuntu/.smart-inventory-db-password`.

## Langkah 8 — Build dan unggah frontend (laptop)

```
cd E:\Projects\peoject-baru\frontend
npm run build
scp -i $HOME\.ssh\oracle-smart-inventory.key -r dist ubuntu@IP_PUBLIK:/var/www/smart-inventory-umkm/frontend/
```

`npm run build` memakai `frontend/.env.production.local` (`VITE_API_URL=/api/v1`).

## Langkah 9 — Uji setelah deploy

- [ ] `https://NAMA.duckdns.org/api/v1/health` menampilkan `"status":"ok"` dan `"database":"ok"`.
- [ ] Alamat utama bergembok HTTPS; `http://` dialihkan ke `https://`.
- [ ] Login `owner@berkah.test` / `password` masuk ke Beranda.
- [ ] Buka dari HP memakai data seluler.
- [ ] Tambah produk bergambar, lalu gambarnya tampil.
- [ ] Catat stok masuk/keluar, penjualan, dan pembelian; ekspor satu laporan CSV.

Akun demo (password `password`): `owner@berkah.test`, `admin@berkah.test`, `staff@berkah.test`,
dan toko kedua `owner@ceria.test`.

## Setelah ada perubahan kode

- Backend (di VM): `cd /var/www/smart-inventory-umkm && git pull && cd backend && bash deploy.sh`
- Frontend (di laptop): `npm run build`, lalu jalankan ulang perintah `scp` di Langkah 8.
- Setelah mengubah `backend/.env`, jalankan `php artisan config:cache`.

## Mengembalikan data demo

Data yang diubah pengunjung bisa dikembalikan ke data demo awal (menghapus semua data di server):

```
cd /var/www/smart-inventory-umkm/backend
php artisan migrate:fresh --seed --force
```

## Batasan dan keamanan

- Akun demo memakai password `password` dan alamatnya publik: siapa pun yang tahu alamatnya bisa login.
  Jangan memasukkan data asli. Setelah demo, reset data atau hentikan instance (Stop).
- Oracle dapat mengambil kembali VM Always Free yang dianggap idle (CPU, jaringan, dan memori di bawah 20% selama 7 hari).
- Ubuntu 24.04 menyediakan MySQL 8.0 (aplikasi dikembangkan dengan 8.4 dan membutuhkan MySQL ≥ 5.7).
- PHP 8.4 dipasang dari packages.sury.org karena beberapa paket di `composer.lock` membutuhkan PHP ≥ 8.4.
- Sertifikat HTTPS diperpanjang otomatis oleh Certbot; backup database berjalan setiap hari pukul 23.30 WIB.

## Jika ada masalah

| Gejala | Penyebab umum | Solusi |
| ------ | ------------- | ------ |
| `ssh` tidak dikenali, atau koneksi SSH timeout | OpenSSH Client belum aktif, atau port 22 diblokir jaringan kantor | Aktifkan OpenSSH Client (Settings → Optional features), atau coba lewat hotspot HP |
| Situs tidak bisa dibuka (timeout) | Port 80/443 belum dibuka di Security List | Ulangi Langkah 3 |
| Script berhenti di langkah HTTPS | IP di DuckDNS belum sama dengan IP VM, atau port belum dibuka | Perbaiki, tunggu 1–2 menit, jalankan ulang script |
| Alamat utama 404/kosong, tetapi `/api/v1/health` normal | Folder `dist` belum diunggah | Ulangi Langkah 8 |
| Login menampilkan "Tidak dapat terhubung" | Backend error | Buka `/api/v1/health`, lihat `backend/storage/logs/laravel.log` |
| Gambar produk tidak tampil | `APP_URL` tidak sesuai domain | Perbaiki `APP_URL` di `backend/.env`, lalu `php artisan config:cache` |
