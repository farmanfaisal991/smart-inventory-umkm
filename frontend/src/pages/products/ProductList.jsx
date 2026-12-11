import { Link, useLocation } from "react-router";
import { formatCurrency, formatQuantity } from "../../utils/format";
import ProductStatusBadges from "./ProductStatusBadges";

const EMPTY_CLASS = [
  "rounded-lg border border-dashed border-stone-300",
  "px-4 py-8 text-sm text-stone-500",
].join(" ");

const HEAD_CELL = "px-4 py-3 font-medium";
const CELL = "px-4 py-3";

function stockText(product) {
  return `${formatQuantity(product.current_stock)} ${product.unit}`;
}

// showCost: tampilkan harga beli (hanya role dengan izin products.view_cost).
function ProductList({
  products,
  showCost,
  emptyMessage = "Belum ada produk.",
}) {
  const location = useLocation();
  // Alamat daftar beserta filternya; dipakai tombol kembali di halaman detail.
  const listUrl = `${location.pathname}${location.search}`;

  if (products.length === 0) {
    return <p className={EMPTY_CLASS}>{emptyMessage}</p>;
  }

  return (
    <>
      {/* HP: daftar kartu; seluruh kartu menjadi tautan agar mudah disentuh */}
      <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 md:hidden">
        {products.map((product) => (
          <li key={product.id}>
            <Link
              to={`/products/${product.id}`}
              state={{ from: listUrl }}
              className="block px-4 py-3 transition-colors hover:bg-stone-200/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-stone-900">
                    {product.name}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-stone-500">
                    {product.sku} · {product.category?.name ?? "Tanpa kategori"}
                  </p>
                </div>
                <ProductStatusBadges
                  product={product}
                  className="justify-end"
                />
              </div>

              <div className="mt-2 flex items-baseline justify-between gap-3 text-sm">
                <p className="text-stone-600">
                  Stok{" "}
                  <span className="font-medium text-stone-900">
                    {stockText(product)}
                  </span>
                  <span className="text-stone-400">
                    {" "}
                    · min. {formatQuantity(product.minimum_stock)}
                  </span>
                </p>
                <p className="shrink-0 font-medium text-stone-900">
                  {formatCurrency(product.selling_price)}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {/* Layar md (768px) ke atas: tabel */}
      <div className="hidden overflow-x-auto rounded-lg border border-stone-200 md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs text-stone-500">
            <tr>
              <th scope="col" className={HEAD_CELL}>
                Produk
              </th>
              <th scope="col" className={HEAD_CELL}>
                Kategori
              </th>
              <th scope="col" className={`${HEAD_CELL} text-right`}>
                Stok
              </th>
              <th scope="col" className={HEAD_CELL}>
                Status
              </th>
              <th scope="col" className={`${HEAD_CELL} text-right`}>
                Harga jual
              </th>
              {showCost && (
                <th scope="col" className={`${HEAD_CELL} text-right`}>
                  Harga beli
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {products.map((product) => (
              <tr key={product.id}>
                <td className={CELL}>
                  <Link
                    to={`/products/${product.id}`}
                    state={{ from: listUrl }}
                    className="font-medium text-stone-900 underline-offset-2 hover:underline"
                  >
                    {product.name}
                  </Link>
                  <p className="text-xs text-stone-500">{product.sku}</p>
                </td>
                <td className={`${CELL} text-stone-700`}>
                  {product.category?.name ?? "-"}
                </td>
                <td className={`${CELL} text-right`}>
                  <p className="font-medium text-stone-900">
                    {stockText(product)}
                  </p>
                  <p className="text-xs text-stone-500">
                    min. {formatQuantity(product.minimum_stock)}
                  </p>
                </td>
                <td className={CELL}>
                  <ProductStatusBadges product={product} />
                </td>
                <td className={`${CELL} text-right text-stone-900`}>
                  {formatCurrency(product.selling_price)}
                </td>
                {showCost && (
                  <td className={`${CELL} text-right text-stone-700`}>
                    {formatCurrency(product.purchase_price)}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default ProductList;