import { CircleCheck, CircleSlash, TriangleAlert } from "lucide-react";
import { Link } from "react-router";
import { formatQuantity } from "../../utils/format";

const ALERTS = [
  {
    key: "out",
    label: "Habis",
    caption: "Stok 0",
    icon: CircleSlash,
    tile: "bg-rose-50 text-rose-600",
    pill: "bg-rose-50 text-rose-700 ring-rose-200",
  },
  {
    key: "low",
    label: "Hampir habis",
    caption: "Sisa ≤ minimum",
    icon: TriangleAlert,
    tile: "bg-amber-50 text-amber-600",
    pill: "bg-amber-50 text-amber-700 ring-amber-200",
  },
];

const ZERO_PILL = "bg-stone-50 text-stone-500 ring-stone-200";

// Produk aktif yang perlu perhatian; setiap baris membuka daftar produk yang sudah difilter.
// Panel ini ada di kolom samping yang sempit, jadi jumlahnya ditulis tanpa kata "produk".
function StockAlerts({ stock, className = "" }) {
  const counts = { out: stock.out_of_stock_count, low: stock.low_stock_count };
  const total = counts.out + counts.low;

  return (
    <section className={className}>
      <h2 className="text-base font-semibold text-stone-900">
        Peringatan stok{" "}
        <span className="font-normal text-stone-400">
          ({formatQuantity(total)})
        </span>
      </h2>

      {total === 0 ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-stone-600">
          <CircleCheck
            size={18}
            aria-hidden="true"
            className="shrink-0 text-emerald-600"
          />
          Semua stok dalam kondisi aman.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {ALERTS.map(({ key, label, caption, icon: Icon, tile, pill }) => (
            <li key={key}>
              <Link
                to={`/products?status=active&stock_status=${key}`}
                className="flex items-center gap-2.5 rounded-xl border border-stone-200 px-2.5 py-2 transition-colors hover:bg-stone-50"
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${tile}`}
                >
                  <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-stone-900">
                    {label}
                  </span>
                  <span className="block truncate text-xs text-stone-500">
                    {caption}
                  </span>
                </span>
                <span
                  className={`min-w-7 shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums ring-1 ring-inset ${
                    counts[key] > 0 ? pill : ZERO_PILL
                  }`}
                >
                  {formatQuantity(counts[key])}
                  <span className="sr-only"> produk</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default StockAlerts;
