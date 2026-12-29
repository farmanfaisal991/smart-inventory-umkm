# Perubahan Rencana 06 — Pengguna, Pengaturan Toko, Profil, dan Log Aktivitas

Melengkapi rancangan hak akses di `tahap-0-analisis-perencanaan.md` (role owner/admin/staff, tabel `business_user` dan `activity_logs`). Jika berbeda, dokumen ini yang berlaku. Tidak ada migration baru.

## 1. Keputusan

| Kode | Keputusan |
| ---- | --------- |
| U-1  | Pemilik menambah anggota dengan membuat akun baru: nama, email, password awal, dan role Admin atau Staf. Belum ada layanan email (target zero budget), sehingga belum ada undangan atau reset password lewat email; pemilik memberikan password awal secara langsung. Email selalu disimpan dalam huruf kecil. |
| U-2  | Pemilik dapat mengubah role, menonaktifkan/mengaktifkan, dan mereset password anggota. Menonaktifkan atau mereset password langsung mencabut semua token anggota tersebut (keluar dari semua perangkat). Anggota nonaktif tidak bisa login (403). |
| U-3  | Role dan status pemilik terkunci (422). Anggota tidak dihapus karena riwayat transaksi tetap menunjuk ke penggunanya; cukup dinonaktifkan. |
| U-4  | Keanggotaan selalu dicari lewat toko aktif, bukan hanya id user, sehingga user toko lain menghasilkan 404. Reset password ditolak (422) untuk akun yang juga terdaftar di toko lain, agar pemilik satu toko tidak dapat mengambil alih akun yang dipakai di toko lain. |
| U-5  | Pengaturan toko (izin `business.manage`, owner): nama, telepon, email, alamat, zona waktu (WIB/WITA/WIT), dan stok minimum bawaan untuk produk baru yang stok minimumnya dikosongkan. Semua anggota boleh membaca `GET /business`. `business_id` dari input diabaikan. |
| U-6  | Logo toko: JPG/PNG/WebP maksimal 2 MB (SVG ditolak), dikecilkan di browser sebelum diunggah, disimpan di disk `public` folder `logos/{business_id}`. Logo lama dihapus setelah logo baru tersimpan. Logo tampil di sidebar dan header HP. |
| U-7  | Profil: setiap pengguna mengubah nama dan email sendiri, serta password (wajib password saat ini; password baru harus berbeda, minimal 8 karakter berisi huruf dan angka). Ganti password menutup sesi di perangkat lain; sesi yang sedang dipakai tetap berlaku. Endpoint password dibatasi 6 percobaan per menit. |
| U-8  | Log aktivitas (izin `activity_logs.view`, owner): terbaru dulu, filter pengguna, pencarian deskripsi, dan rentang tanggal menurut zona waktu toko. Deskripsi menyebut apa yang diubah, mis. "Mengubah pengaturan toko: nama, zona waktu" atau "Mengubah akses Rina Wulandari: role menjadi Admin, dinonaktifkan". Password tidak pernah dicatat. |
| U-9  | Data sesi di frontend langsung diperbarui setelah profil atau pengaturan disimpan (`updateSession`), sehingga nama di sidebar dan zona waktu berubah tanpa login ulang. |

## 2. Ringkasan API

| Method | Endpoint | Izin | Keterangan |
| ------ | -------- | ---- | ---------- |
| GET | `/users` | `users.manage` | Anggota toko: pemilik dulu, lalu yang aktif, urut nama. |
| POST | `/users` | `users.manage` | `name`, `email`, `password`, `password_confirmation`, `role` (`admin`/`staff`). 201. |
| PUT | `/users/{id}` | `users.manage` | `role?`, `is_active?`, `password?` + konfirmasi. Kolom yang tidak dikirim tidak berubah. |
| GET | `/business` | semua anggota | Profil toko aktif. |
| PUT | `/business` | `business.manage` | `name`, `phone?`, `email?`, `address?`, `timezone`, `default_minimum_stock`. |
| POST/DELETE | `/business/logo` | `business.manage` | Unggah (multipart, field `logo`) atau hapus logo. |
| PUT | `/auth/profile` | login | `name`, `email`. |
| PUT | `/auth/password` | login | `current_password`, `password`, `password_confirmation`. |
| GET | `/activity-logs` | `activity_logs.view` | Filter `user_id`, `search`, `date_from`, `date_to`, `per_page` (bawaan 20). |

## 3. File

- Backend baru: `backend/app/Exceptions/MemberException.php`, `backend/app/Http/Controllers/Api/V1/MemberController.php`, `backend/app/Http/Controllers/Api/V1/BusinessController.php`, `backend/app/Http/Controllers/Api/V1/ProfileController.php`, `backend/app/Http/Controllers/Api/V1/ActivityLogController.php`, request `MemberStoreRequest`, `MemberUpdateRequest`, `BusinessRequest`, `BusinessLogoRequest`, `ProfileRequest`, `PasswordRequest`, resource `MemberResource` dan `ActivityLogResource`, test `MemberTest`, `BusinessSettingsTest`, `ProfileTest`, `ActivityLogTest`.
- Backend diubah: `backend/routes/api.php`, `backend/app/Rules/PhoneNumber.php` (komentar pemakaian).
- Frontend baru: `frontend/src/api/users.js`, `frontend/src/api/business.js`, `frontend/src/api/activityLogs.js`, `frontend/src/utils/validation.js`, folder `frontend/src/pages/users/`, `frontend/src/pages/settings/`, `frontend/src/pages/profile/`, `frontend/src/pages/activity/`.
- Frontend diubah: `frontend/src/App.jsx`, `frontend/src/api/auth.js`, `frontend/src/context/AuthProvider.jsx`, `frontend/src/config/navigation.js`, `frontend/src/components/layout/Sidebar.jsx`, `frontend/src/layouts/AppLayout.jsx`, `frontend/src/pages/MenuPage.jsx`, `frontend/src/pages/auth/RegisterPage.jsx` dan `frontend/src/pages/suppliers/SupplierForm.jsx` (memakai `utils/validation.js`). `frontend/src/pages/PlaceholderPage.jsx` dihapus karena semua halaman sudah tersedia.

## 4. Pengujian

- PHPUnit: `MemberTest` (11), `BusinessSettingsTest` (8), `ProfileTest` (6), `ActivityLogTest` (3) — termasuk pencabutan token, akun nonaktif, pemilik terkunci, akun bersama toko lain, isolasi tenant, validasi logo, dan filter tanggal menurut zona waktu toko.
- Uji browser 57 cek: tambah/ubah anggota, sesi berakhir saat dinonaktifkan, pengaturan toko dan logo (sidebar serta header HP), stok minimum bawaan di form produk, profil dan ganti password (perangkat lain keluar), log aktivitas dan filternya, hak akses admin, 320–1280 px.
- Postman: `Daftar pengguna`, `Tambah pengguna`, `Ubah akses pengguna`, `Ubah pemilik ditolak`, `Pengaturan toko`, `Simpan pengaturan toko`, `Pengaturan toko tidak valid`, `Ubah profil`, `Ganti password salah`, `Log aktivitas`.
