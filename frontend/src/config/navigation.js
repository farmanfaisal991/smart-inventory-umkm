import {
  ArrowLeftRight,
  BookUser,
  ChartColumn,
  ClipboardCheck,
  History,
  House,
  Package,
  ReceiptText,
  ScrollText,
  Settings,
  ShoppingCart,
  Tags,
  Truck,
  Users,
} from "lucide-react";

// Menu hanya tampil jika pengguna memiliki izin pada `permission`.
const ITEMS = {
  dashboard: {
    to: "/",
    label: "Beranda",
    icon: House,
    permission: "dashboard.view",
  },
  reports: {
    to: "/reports",
    label: "Laporan",
    icon: ChartColumn,
    permission: "reports.view",
  },
  products: {
    to: "/products",
    label: "Produk",
    icon: Package,
    permission: "products.view",
  },
  categories: {
    to: "/categories",
    label: "Kategori",
    icon: Tags,
    permission: "categories.view",
  },
  stock: {
    to: "/stock",
    label: "Stok",
    icon: ArrowLeftRight,
    permission: "stock.record",
  },
  movements: {
    to: "/movements",
    label: "Riwayat Stok",
    icon: History,
    permission: "stock.record",
  },
  opname: {
    to: "/opname",
    label: "Stock Opname",
    icon: ClipboardCheck,
    permission: "opname.manage",
  },
  sales: {
    to: "/sales",
    label: "Penjualan",
    icon: ReceiptText,
    permission: "sales.record",
  },
  customers: {
    to: "/customers",
    label: "Pelanggan & Kasbon",
    icon: BookUser,
    permission: "customers.view",
  },
  purchases: {
    to: "/purchases",
    label: "Pembelian",
    icon: ShoppingCart,
    permission: "purchases.manage",
  },
  suppliers: {
    to: "/suppliers",
    label: "Supplier",
    icon: Truck,
    permission: "suppliers.manage",
  },
  users: {
    to: "/users",
    label: "Pengguna",
    icon: Users,
    permission: "users.manage",
  },
  settings: {
    to: "/settings",
    label: "Pengaturan",
    icon: Settings,
    permission: "business.manage",
  },
  activity: {
    to: "/activity",
    label: "Log Aktivitas",
    icon: ScrollText,
    permission: "activity_logs.view",
  },
};

export const NAV_SECTIONS = [
  {
    id: "main",
    title: null,
    items: [ITEMS.dashboard, ITEMS.reports],
  },
  {
    id: "inventory",
    title: "Persediaan",
    items: [
      ITEMS.products,
      ITEMS.categories,
      ITEMS.stock,
      ITEMS.movements,
      ITEMS.opname,
    ],
  },
  {
    id: "transactions",
    title: "Transaksi",
    items: [ITEMS.sales, ITEMS.customers, ITEMS.purchases, ITEMS.suppliers],
  },
  {
    id: "store",
    title: "Toko",
    items: [ITEMS.users, ITEMS.settings, ITEMS.activity],
  },
];

// Tab navigasi bawah di layar kecil; menu lainnya dibuka lewat halaman Menu.
export const BOTTOM_NAV_ITEMS = [
  ITEMS.dashboard,
  ITEMS.products,
  ITEMS.sales,
  ITEMS.stock,
];

// Bagian yang tidak punya menu tersisa tidak ditampilkan.
export function getVisibleSections(can, excludedItems = []) {
  const sections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => can(item.permission) && !excludedItems.includes(item),
    ),
  }));

  return sections.filter((section) => section.items.length > 0);
}

// Menu yang paling cocok dengan alamat halaman, mis. /products/3/edit -> Produk.
export function findNavItem(pathname) {
  if (pathname === "/") {
    return ITEMS.dashboard;
  }

  return Object.values(ITEMS)
    .filter(
      (item) =>
        item.to !== "/" &&
        (pathname === item.to || pathname.startsWith(`${item.to}/`)),
    )
    .sort((first, second) => second.to.length - first.to.length)[0];
}
