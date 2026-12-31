import { Link } from "react-router";
import Badge from "../../components/ui/Badge";
import TextLink from "../../components/ui/TextLink";
import { formatQuantity } from "../../utils/format";

const STOCK_TONES = { low: "warning", out: "danger" };
const HEAD_CELL = "px-4 py-2.5 font-medium";
const CELL = "px-4 py-3";

function ProductLink({ product }) {
  return (
    <Link
      to={`/products/${product.id}`}
      className="font-medium text-stone-900 underline-offset-2 wrap-anywhere hover:text-blue-700 hover:underline"
    >
      {product.name}
    </Link>
  );
}

/**
 * Produk aktif yang habis atau hampir habis (maks. 5 dari API, paling mendesak dulu).
 * total: jumlah semua produk yang perlu diisi ulang, untuk keterangan sisanya.
 * Tabel jika panelnya selebar minimal 32rem (container query), selain itu daftar kartu.
 */
function RestockList({ products, total, className = "" }) {
  const others = total - products.length;

  return (
    <section className={`@container ${className}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-stone-900">
          Perlu diisi ulang
        </h2>
        {total > 0 && (
          <TextLink
            to="/products?status=active&stock_status=low"
            className="shrink-0 text-sm"
          >
            Lihat semua
          </TextLink>
        )}
      </div>

      {products.length === 0 ? (
        <p className="mt-3 text-sm text-stone-500">
          Tidak ada produk yang perlu diisi ulang.
        </p>
      ) : (
        <>
          <div className="mt-4 hidden overflow-hidden rounded-xl border border-stone-200 @lg:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-xs text-stone-500">
                <tr>
                  <th className={HEAD_CELL}>Produk</th>
                  <th className={`${HEAD_CELL} text-right`}>Sisa stok</th>
                  <th className={`${HEAD_CELL} text-right`}>Minimum</th>
                  <th className={HEAD_CELL}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-stone-50/70">
                    <td className={CELL}>
                      <ProductLink product={product} />
                    </td>
                    <td className={`${CELL} text-right whitespace-nowrap`}>
                      {formatQuantity(product.current_stock)} {product.unit}
                    </td>
                    <td
                      className={`${CELL} text-right whitespace-nowrap text-stone-500`}
                    >
                      {formatQuantity(product.minimum_stock)} {product.unit}
                    </td>
                    <td className={CELL}>
                      <Badge tone={STOCK_TONES[product.stock_status.value]}>
                        {product.stock_status.label}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="mt-1 divide-y divide-stone-200 @lg:hidden">
            {products.map((product) => (
              <li
                key={product.id}
                className="flex items-start justify-between gap-3 py-3 last:pb-0"
              >
                <div className="min-w-0 text-sm">
                  <ProductLink product={product} />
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
        </>
      )}

      {others > 0 && (
        <p className="mt-3 text-xs text-stone-500">
          {others} produk lain juga perlu diisi ulang.
        </p>
      )}
    </section>
  );
}

export default RestockList;
