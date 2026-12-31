import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ClipboardCheck,
  PackagePlus,
  ReceiptText,
  ShoppingCart,
} from "lucide-react";
import { Link } from "react-router";
import useAuth from "../../hooks/useAuth";

// Hanya aksi yang diizinkan untuk role pengguna yang tampil.
const ACTIONS = [
  {
    to: "/stock/in",
    label: "Stok masuk",
    icon: ArrowDownToLine,
    permission: "stock.record",
    tile: "bg-emerald-50 text-emerald-600",
  },
  {
    to: "/stock/out",
    label: "Stok keluar",
    icon: ArrowUpFromLine,
    permission: "stock.record",
    tile: "bg-orange-50 text-orange-600",
  },
  {
    to: "/sales/new",
    label: "Catat penjualan",
    icon: ReceiptText,
    permission: "sales.record",
    tile: "bg-blue-50 text-blue-600",
  },
  {
    to: "/purchases/new",
    label: "Buat pembelian",
    icon: ShoppingCart,
    permission: "purchases.manage",
    tile: "bg-violet-50 text-violet-600",
  },
  {
    to: "/opname/new",
    label: "Stock opname",
    icon: ClipboardCheck,
    permission: "opname.manage",
    tile: "bg-teal-50 text-teal-600",
  },
  {
    to: "/products/new",
    label: "Tambah produk",
    icon: PackagePlus,
    permission: "products.manage",
    tile: "bg-sky-50 text-sky-600",
  },
];

function QuickActions({ className = "" }) {
  const { can } = useAuth();
  const actions = ACTIONS.filter((action) => can(action.permission));

  if (actions.length === 0) {
    return null;
  }

  return (
    <section className={className}>
      <h2 className="text-base font-semibold text-stone-900">Aksi cepat</h2>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {actions.map(({ to, label, icon: Icon, tile }) => (
          <Link
            key={to}
            to={to}
            className="flex flex-col items-center gap-2 rounded-xl border border-stone-200 bg-stone-50/60 px-2 py-3 text-center text-xs font-medium text-stone-700 transition-colors hover:border-blue-200 hover:bg-blue-50/60"
          >
            <span
              className={`flex size-9 items-center justify-center rounded-lg ${tile}`}
            >
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
            </span>
            {label}
          </Link>
        ))}
      </div>
    </section>
  );
}

export default QuickActions;
