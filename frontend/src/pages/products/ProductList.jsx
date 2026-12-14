import { Link, useLocation } from "react-router";
import EmptyState from "../../components/ui/EmptyState";
import { formatCurrency, formatQuantity } from "../../utils/format";
import ProductStatusBadges from "./ProductStatusBadges";
import ProductThumbnail from "./ProductThumbnail";
import RestoreProductButton from "./RestoreProductButton";

const HEAD_CELL = "px-4 py-3 font-medium";
const CELL = "px-4 py-3";
const NAME_CLASS = "line-clamp-2 font-medium text-stone-900 wrap-anywhere";

function stockText(product) {
  return `${formatQuantity(product.current_stock)} ${product.unit}`;
}

function ProductCard({ product, archived }) {
  return (
    <div className="flex gap-3">
      <ProductThumbnail src={product.image_url} className="size-12" />

      <div className="min-w-0 flex-1">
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
            archived={archived}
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
      </div>
    </div>
  );
}

// showCost: tampilkan harga beli (hanya role dengan izin products.view_cost).
// archived: daftar produk arsip. Baris tidak ditautkan ke detail karena detail produk arsip
// menghasilkan 404; tombol Pulihkan tampil jika canRestore.
function ProductList({
  products,
  showCost,
  archived = false,
  canRestore = false,
  onRestored,
  emptyMessage = "Belum ada produk.",
}) {
  const location = useLocation();
  // Alamat daftar beserta filternya; dipakai tombol kembali di halaman detail.
  const listUrl = `${location.pathname}${location.search}`;
  const showRestore = archived && canRestore;

  if (products.length === 0) {
    return <EmptyState>{emptyMessage}</EmptyState>;
  }

  return (
    <>
      {/* HP: daftar kartu; kartu produk menjadi tautan agar mudah disentuh */}
      <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 md:hidden">
        {products.map((product) => (
          <li key={product.id}>
            {archived ? (
              <div className="px-4 py-3">
                <ProductCard product={product} archived />
                {showRestore && (
                  <div className="mt-3">
                    <RestoreProductButton
                      product={product}
                      onRestored={onRestored}
                    />
                  </div>
                )}
              </div>
            ) : (
              <Link
                to={`/products/${product.id}`}
                state={{ from: listUrl }}
                className="block px-4 py-3 transition-colors hover:bg-stone-200/40"
              >
                <ProductCard product={product} />
              </Link>
            )}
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
              {showRestore && (
                <th scope="col" className={HEAD_CELL}>
                  <span className="sr-only">Aksi</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {products.map((product) => (
              <tr key={product.id}>
                <td className={CELL}>
                  <div className="flex items-center gap-3">
                    <ProductThumbnail
                      src={product.image_url}
                      className="size-10"
                    />
                    <div className="min-w-0">
                      {archived ? (
                        <p title={product.name} className={NAME_CLASS}>
                          {product.name}
                        </p>
                      ) : (
                        <Link
                          to={`/products/${product.id}`}
                          state={{ from: listUrl }}
                          title={product.name}
                          className={`${NAME_CLASS} underline-offset-2 hover:underline`}
                        >
                          {product.name}
                        </Link>
                      )}
                      <p className="text-xs text-stone-500 wrap-anywhere">
                        {product.sku}
                      </p>
                    </div>
                  </div>
                </td>
                <td className={`${CELL} text-stone-700  wrap-anywhere`}>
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
                  <ProductStatusBadges product={product} archived={archived} />
                </td>
                <td className={`${CELL} text-right text-stone-900`}>
                  {formatCurrency(product.selling_price)}
                </td>
                {showCost && (
                  <td className={`${CELL} text-right text-stone-700`}>
                    {formatCurrency(product.purchase_price)}
                  </td>
                )}
                {showRestore && (
                  <td className={`${CELL} text-right`}>
                    <RestoreProductButton
                      product={product}
                      onRestored={onRestored}
                    />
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
