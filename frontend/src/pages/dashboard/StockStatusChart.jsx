import { Link } from "react-router";
import { formatQuantity } from "../../utils/format";

const SEGMENTS = [
  {
    key: "available",
    label: "Aman",
    stroke: "stroke-emerald-500",
    dot: "bg-emerald-500",
  },
  {
    key: "low",
    label: "Hampir habis",
    stroke: "stroke-amber-400",
    dot: "bg-amber-400",
  },
  { key: "out", label: "Habis", stroke: "stroke-rose-500", dot: "bg-rose-500" },
];

const RADIUS = 40;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Donat jumlah produk aktif per status stok, dihitung dari ringkasan GET /dashboard.
 * Setiap baris keterangan membuka daftar produk dengan filter status yang sama.
 * Donat dan keterangan berdampingan jika panelnya selebar minimal 24rem (container
 * query), karena lebar panel berbeda-beda menurut role dan ukuran layar.
 */
function StockStatusChart({ stock, className = "" }) {
  const counts = {
    available: Math.max(
      stock.product_count - stock.low_stock_count - stock.out_of_stock_count,
      0,
    ),
    low: stock.low_stock_count,
    out: stock.out_of_stock_count,
  };
  const total = counts.available + counts.low + counts.out;

  // Setiap busur dimulai di ujung busur sebelumnya.
  const arcs = SEGMENTS.reduce((result, segment) => {
    const offset = result.reduce((sum, arc) => sum + arc.length, 0);
    const length =
      total > 0 ? (counts[segment.key] / total) * CIRCUMFERENCE : 0;
    return [...result, { ...segment, length, offset }];
  }, []);

  return (
    <section className={`@container ${className}`}>
      <h2 className="text-base font-semibold text-stone-900">Status stok</h2>
      <p className="text-xs text-stone-500">Jumlah produk aktif</p>

      {total === 0 ? (
        <p className="mt-4 text-sm text-stone-500">Belum ada produk aktif.</p>
      ) : (
        <div className="mt-4 flex flex-col items-center gap-5 @sm:flex-row @sm:justify-center">
          <div className="relative size-40 shrink-0">
            <svg
              viewBox="0 0 100 100"
              className="size-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                strokeWidth="14"
                className="stroke-stone-100"
              />
              {arcs
                .filter((arc) => arc.length > 0)
                .map((arc) => (
                  <circle
                    key={arc.key}
                    cx="50"
                    cy="50"
                    r={RADIUS}
                    fill="none"
                    strokeWidth="14"
                    className={arc.stroke}
                    strokeDasharray={`${arc.length} ${CIRCUMFERENCE - arc.length}`}
                    strokeDashoffset={-arc.offset}
                  />
                ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-stone-900">
                {formatQuantity(total)}
              </span>
              <span className="text-xs text-stone-500">jenis barang</span>
            </div>
          </div>

          <ul className="w-full space-y-1 text-sm @sm:max-w-xs">
            {SEGMENTS.map((segment) => (
              <li key={segment.key}>
                <Link
                  to={`/products?status=active&stock_status=${segment.key}`}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-stone-50"
                >
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full ${segment.dot}`}
                  />
                  <span className="flex-1 text-stone-700">{segment.label}</span>
                  <span className="font-semibold text-stone-900">
                    {formatQuantity(counts[segment.key])}
                  </span>
                  <span className="w-10 text-right text-xs text-stone-500">
                    {Math.round((counts[segment.key] / total) * 100)}%
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default StockStatusChart;
