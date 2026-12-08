import {
  ArrowLeftRight,
  ChartColumn,
  ClipboardCheck,
  History,
  House,
  Package,
  Settings,
  ShoppingCart,
  Tags,
  Truck,
  Users,
} from "lucide-react";

//izin mengatur manu yang tamplil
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
    id: "purchasing",
    title: "Pembelian",
    items: [ITEMS.purchases,ITEMS.suppliers],
  },
  {
    id: "store",
    title: "Toko",
    items: [ITEMS.users, ITEMS.settings],
  },
];

//urutan menu navigasi bawah pada layar kecil

export const BOTTOM_NAV_ITEMS = [
  ITEMS.dashboard,
  ITEMS.products,
  ITEMS.stock,
  ITEMS.reports,
];

//menu yang boleh dilihat pengguna;bagia tanpa item tidak di tampilkan

export function getVisibleSections(can, excludedItems = []) {
  const section = NAV_SECTIONS.map((sections) => ({
    ...sections,
    items: sections.items.filter(
      (item) => can(item.permission) && !excludedItems.includes(item),
    ),
  }));
  
  return section.filter((section) => section.items.length > 0);
}
