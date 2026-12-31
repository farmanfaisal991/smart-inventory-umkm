import { formatDate } from "../../utils/date";
import { formatCurrency, formatQuantity } from "../../utils/format";

/**
 * Jenis laporan (sama dengan ReportService::TYPES di backend), urut seperti di tab.
 * dated: laporan per periode tanggal; filters: filter tambahan yang dipakai laporan ini.
 */
export const REPORT_TYPES = [
  {
    type: "inventory",
    label: "Persediaan",
    description: "Stok dan nilai persediaan produk aktif saat ini.",
    filters: ["search", "category_id", "stock_status"],
  },
  {
    type: "low-stock",
    label: "Stok menipis",
    description:
      "Produk aktif yang habis atau hampir habis, yang paling mendesak di atas.",
    filters: ["search", "category_id"],
  },
  {
    type: "stock-in",
    label: "Barang masuk",
    description:
      "Stok masuk dan pembelian selesai dalam periode. Transaksi yang dibatalkan tidak dihitung.",
    dated: true,
    filters: ["search"],
  },
  {
    type: "stock-out",
    label: "Barang keluar",
    description:
      "Stok keluar dan penjualan dalam periode. Transaksi yang dibatalkan tidak dihitung.",
    dated: true,
    filters: ["search"],
  },
  {
    type: "movements",
    label: "Pergerakan stok",
    description:
      "Semua perubahan stok dalam periode, termasuk penyesuaian opname dan pembatalan.",
    dated: true,
    filters: ["search", "type"],
  },
  {
    type: "sales",
    label: "Penjualan",
    description: "Jumlah terjual dan omzet per produk dari nota yang selesai.",
    dated: true,
    filters: ["search"],
  },
  {
    type: "purchases",
    label: "Pembelian",
    description: "Pembelian dari supplier yang selesai dalam periode.",
    dated: true,
    filters: ["search"],
    permission: "reports.purchases",
  },
];

// Tipe kolom yang berisi angka; rata kanan di tabel.
export const NUMERIC_TYPES = ["number", "quantity", "signed", "money"];

export const STOCK_STATUS_OPTIONS = [
  { value: "", label: "Semua stok" },
  { value: "available", label: "Aman" },
  { value: "low", label: "Hampir habis" },
  { value: "out", label: "Habis" },
];

// Label sama dengan MovementType di backend.
export const MOVEMENT_TYPE_OPTIONS = [
  { value: "", label: "Semua jenis" },
  { value: "initial", label: "Stok awal" },
  { value: "in", label: "Stok masuk" },
  { value: "out", label: "Stok keluar" },
  { value: "purchase", label: "Pembelian" },
  { value: "sale", label: "Penjualan" },
  { value: "adjustment", label: "Penyesuaian" },
  { value: "reversal", label: "Pembalikan" },
];

// Filter tambahan di query string halaman laporan (selain periode dan halaman).
export const FILTER_KEYS = ["search", "category_id", "stock_status", "type"];

// Nilai filter dari alamat halaman. Tanpa periode: awal bulan ini sampai hari ini
// (sama dengan bawaan backend). Dipakai halaman Laporan dan halaman cetaknya.
export function readReportFilters(searchParams, today) {
  return {
    ...Object.fromEntries(
      FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]),
    ),
    date_from: searchParams.get("date_from") || `${today.slice(0, 8)}01`,
    date_to: searchParams.get("date_to") || today,
  };
}

// Parameter API: filter yang dipakai laporan ini, periode (laporan bertanggal), dan halaman.
export function buildReportParams(report, filters, page = 1) {
  const params = {};

  report.filters.forEach((key) => {
    if (filters[key]) {
      params[key] = filters[key];
    }
  });

  if (report.dated) {
    params.date_from = filters.date_from;
    params.date_to = filters.date_to;
  }

  if (page > 1) {
    params.page = page;
  }

  return params;
}

// Nilai sel atau ringkasan menurut tipe kolom dari API.
export function formatReportValue(value, type) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  if (type === "date") {
    return formatDate(value);
  }

  if (type === "money") {
    return formatCurrency(value);
  }

  if (type === "signed") {
    const number = Number(value);
    const sign = number > 0 ? "+" : number < 0 ? "−" : "";
    return `${sign}${formatQuantity(Math.abs(number))}`;
  }

  if (type === "number" || type === "quantity") {
    return formatQuantity(value);
  }

  return String(value);
}

// Warna angka perubahan: hijau bertambah, merah berkurang.
export function signedTone(value) {
  const number = Number(value);

  if (number > 0) {
    return "text-emerald-700";
  }

  return number < 0 ? "text-red-700" : "text-stone-700";
}
