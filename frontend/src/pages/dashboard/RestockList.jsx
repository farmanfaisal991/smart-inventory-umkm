import { Link } from "react-router";
import Badge from "../../components/ui/Badge";
import { formatQuantity } from "../../utils/format";

const STOCK_TONES = { low: "warning", out: "danger" };

/**
 * Produk aktif yang habis atau hampir habis (maks. 5 dari API, paling mendesak dulu).
 * total: jumlah semua produk yang perlu diisi ulang, untuk keterangan sisanya.
 */
function RestockList({ products, total, className = "" }) {
  const others = total - products.length;

  return (
    <section className={className}>
      <h2 className="text-sm text-stone-500">Perlu diisi ulang</h2>

      {products.length === 0 ? (
        <p className="mt-3 text-sm text-stone-500">
          Tidak ada produk yang perlu diisi ulang.
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-stone-200">
          {products.map((product) => (
            <li
              key={product.id}
              className="flex items-start justify-between gap-3 py-3 last:pb-0"
            >
              <div className="min-w-0 text-sm">
                <Link
                  to={`/products/${product.id}`}
                  className="font-medium text-stone-900 underline-offset-2 wrap-anywhere hover:underline"
                >
                  {product.name}
                </Link>
                <p className="mt-0.5 text-xs text-stone-500">
                  Sisa {formatQuantity(product.current_stock)} dari minimum{" "}
                  {formatQuantity(product.minimum_stock)} {product.unit}
                </p>
              </div>
              <Badge tone={STOCK_TONES[product.stock_status.value]}>
                {product.stock_status.label}
              </Badge>
            </li>
          ))}
        </ul>
      )}

      {others > 0 && (
        <p className="mt-3 border-t border-stone-200 pt-3 text-xs text-stone-500">
          {others} produk lain juga perlu diisi ulang.
        </p>
      )}
    </section>
  );
}

export default RestockList;
