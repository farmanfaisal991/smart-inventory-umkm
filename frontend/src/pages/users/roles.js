// Role yang bisa diberikan pemilik toko (pemilik tidak bisa ditambahkan dari sini).
export const ROLE_OPTIONS = [
  { value: "staff", label: "Staf" },
  { value: "admin", label: "Admin" },
];

// Ringkasan izin per role, sesuai config/permissions.php di backend.
export const ROLE_DESCRIPTIONS = {
  admin:
    "Mengelola produk, kategori, supplier, stok, opname, pembelian, dan penjualan, serta melihat laporan (kecuali laporan pembelian).",
  staff:
    "Mencatat penjualan serta stok masuk dan keluar, melihat produk, dan melihat riwayat yang ia catat sendiri.",
};
