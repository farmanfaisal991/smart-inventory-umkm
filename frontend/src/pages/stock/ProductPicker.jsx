import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  fetchProducts,
  findActiveProductBySku,
  productListKey,
} from "../../api/products";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import SearchField from "../../components/ui/SearchField";
import { formatQuantity } from "../../utils/format";
import ProductThumbnail from "../products/ProductThumbnail";

// Jumlah produk yang ditampilkan sekaligus; produk lain dicari lewat kotak pencarian.
const RESULT_LIMIT = 6;

const ROW_CLASS = [
  "flex w-full items-center gap-3 px-3 py-2.5 text-left",
  "transition-colors hover:bg-stone-200/40",
  "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent",
].join(" ");

const CHANGE_BUTTON_CLASS = [
  "shrink-0 rounded-md border border-stone-300 px-3 py-1.5 text-sm font-medium",
  "text-stone-800 transition-colors hover:bg-stone-200/70",
].join(" ");

function stockText(product) {
  return `${formatQuantity(product.current_stock)} ${product.unit}`;
}

// Produk yang sudah dipilih: ringkasan dan tombol Ganti.
function SelectedProduct({ product, onClear }) {
  return (
    <div className="flex items-center gap-3">
      <ProductThumbnail src={product.image_url} className="size-12" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-stone-900">
          {product.name}
        </p>
        <p className="mt-0.5 truncate text-xs text-stone-500">{product.sku}</p>
        <p className="mt-1 text-sm text-stone-600">
          Stok saat ini{" "}
          <span className="font-medium text-stone-900">
            {stockText(product)}
          </span>
        </p>
      </div>
      <button type="button" onClick={onClear} className={CHANGE_BUTTON_CLASS}>
        Ganti
      </button>
    </div>
  );
}

// Teks pengganti stok untuk produk yang tidak bisa dipilih; null jika bisa dipilih.
function unavailableLabel(product, addedIds, requireStock) {
  if (addedIds.includes(product.id)) {
    return "Sudah ditambahkan";
  }

  if (requireStock && Number(product.current_stock) <= 0) {
    return "Stok habis";
  }

  return null;
}

// Kotak pencarian dan daftar produk aktif (produk nonaktif dan arsip tidak ditampilkan).
// Dipakai juga di form pembelian dan penjualan: produk di addedIds sudah ada di daftar
// barang; requireStock membuat produk berstok 0 tidak bisa dipilih (penjualan).
// Scan barcode: scanner mengetik kode lalu Enter. SKU yang sama persis langsung dipilih
// lewat onSelect(product, { scanned: true }); repeatable membuat produk yang sudah ada di
// daftar boleh di-scan lagi (form menambah jumlahnya).
export function ProductSearch({
  onSelect,
  addedIds = [],
  requireStock = false,
  repeatable = false,
}) {
  const [search, setSearch] = useState("");
  const [scanMessage, setScanMessage] = useState("");
  const params = { status: "active", per_page: RESULT_LIMIT };

  if (search) {
    params.search = search;
  }

  const productsQuery = useQuery({
    queryKey: productListKey(params),
    queryFn: ({ signal }) => fetchProducts(params, signal),
    placeholderData: keepPreviousData,
  });

  const products = productsQuery.data?.data ?? [];
  const total = productsQuery.data?.meta.total ?? 0;

  function handleSearch(value) {
    setSearch(value);
    setScanMessage("");
  }

  // Tanpa SKU yang sama persis, Enter berarti "cari sekarang" seperti kotak pencarian biasa.
  async function handleEnter(query, clearText) {
    setScanMessage("");

    if (!query) {
      setSearch("");
      return;
    }

    let product = null;

    try {
      product = await findActiveProductBySku(query);
    } catch {
      product = null;
    }

    if (!product) {
      setSearch(query);
      return;
    }

    clearText();
    setSearch("");

    const unavailable = unavailableLabel(
      product,
      repeatable ? [] : addedIds,
      requireStock,
    );

    if (unavailable) {
      setScanMessage(`${product.name}: ${unavailable.toLowerCase()}.`);
      return;
    }

    onSelect(product, { scanned: true });
  }

  return (
    <div className="space-y-3">
      <SearchField
        value={search}
        onSearch={handleSearch}
        onEnter={handleEnter}
        placeholder="Cari nama atau SKU, atau scan barcode"
        label="Cari produk"
      />

      {scanMessage && (
        <p role="status" className="text-sm text-amber-700">
          {scanMessage}
        </p>
      )}

      {productsQuery.isPending && <LoadingState label="Memuat produk..." />}

      {productsQuery.isError && (
        <ErrorState
          error={productsQuery.error}
          retrying={productsQuery.isFetching}
          onRetry={() => productsQuery.refetch()}
        />
      )}

      {productsQuery.isSuccess && products.length === 0 && (
        <p className="text-sm text-stone-500">
          {search
            ? "Tidak ada produk aktif yang cocok."
            : "Belum ada produk aktif."}
        </p>
      )}

      {products.length > 0 && (
        <ul
          aria-label="Pilih produk"
          className={`divide-y divide-stone-200 rounded-md border border-stone-200 transition-opacity ${productsQuery.isPlaceholderData ? "opacity-60" : ""}`}
        >
          {products.map((product) => {
            const unavailable = unavailableLabel(
              product,
              addedIds,
              requireStock,
            );

            return (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => onSelect(product)}
                  disabled={unavailable !== null}
                  className={ROW_CLASS}
                >
                  <ProductThumbnail
                    src={product.image_url}
                    className="size-10"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-stone-900">
                      {product.name}
                    </span>
                    <span className="block truncate text-xs text-stone-500">
                      {product.sku}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm text-stone-600">
                    {unavailable ?? stockText(product)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {total > products.length && (
        <p className="text-xs text-stone-500">
          Menampilkan {products.length} dari {total} produk. Ketik nama atau SKU
          untuk mencari produk lain.
        </p>
      )}
    </div>
  );
}

/**
 * Pemilih produk untuk form stok.
 * Tampilan: kotak pencarian dan daftar produk, atau kartu produk terpilih dengan tombol Ganti.
 */
function ProductPicker({ product, loading, error, onSelect, onClear }) {
  return (
    <div>
      {loading && <LoadingState label="Memuat produk..." />}
      {!loading && product && (
        <SelectedProduct product={product} onClear={onClear} />
      )}
      {!loading && !product && <ProductSearch onSelect={onSelect} />}
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

export default ProductPicker;
