import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useSearchParams } from "react-router";
import { CATEGORIES_QUERY_KEY, fetchCategories } from "../../api/categories";
import { PRODUCTS_QUERY_KEY, fetchProducts } from "../../api/products";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage } from "../../utils/apiErrors";
import ProductFilters from "./ProductFilters";
import ProductList from "./ProductList";

// Filter disimpan di URL, mis. /products?search=beras&stock_status=low&page=2,
// sehingga tetap ada saat halaman dimuat ulang atau kembali dari halaman lain.
const FILTER_KEYS = ["search", "category_id", "stock_status", "status", "sort"];

// Nilai filter untuk form; parameter yang tidak ada di URL menjadi "".
function readFilters(searchParams) {
  return Object.fromEntries(
    FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]),
  );
}

// Parameter API: hanya filter yang terisi, ditambah nomor halaman bila lebih dari 1.
function buildParams(filters, page) {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== ""),
  );

  if (page > 1) {
    params.page = page;
  }

  return params;
}

function emptyMessage(meta, hasFilters) {
  if (meta.total > 0) {
    return "Tidak ada produk di halaman ini.";
  }

  return hasFilters
    ? "Tidak ada produk yang cocok dengan pencarian atau filter."
    : "Belum ada produk.";
}

function ProductsPage() {
  const { can } = useAuth();
  const showCost = can("products.view_cost");
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = readFilters(searchParams);
  const page = Number(searchParams.get("page")) || 1;
  const params = buildParams(filters, page);
  const hasFilters = ["search", "category_id", "stock_status", "status"].some(
    (key) => filters[key] !== "",
  );

  const productsQuery = useQuery({
    queryKey: [...PRODUCTS_QUERY_KEY, params],
    queryFn: ({ signal }) => fetchProducts(params, signal),
    // Data sebelumnya tetap tampil selama data untuk filter/halaman baru dimuat.
    placeholderData: keepPreviousData,
  });

  const categoriesQuery = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: ({ signal }) => fetchCategories(signal),
  });

  // replace: perubahan filter tidak menumpuk di riwayat tombol Back.
  function changeParams(update) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        update(next);
        return next;
      },
      { replace: true },
    );
  }

  function handleFilterChange(changes) {
    changeParams((next) => {
      Object.entries(changes).forEach(([key, value]) => {
        if (value) {
          next.set(key, value);
        } else {
          next.delete(key);
        }
      });

      // Hasil berubah, jadi kembali ke halaman pertama.
      next.delete("page");
    });
  }

  function handleReset() {
    setSearchParams({}, { replace: true });
  }

  function handlePageChange(nextPage) {
    changeParams((next) => {
      if (nextPage > 1) {
        next.set("page", String(nextPage));
      } else {
        next.delete("page");
      }
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <PageHeader
        title="Produk"
        description="Pantau stok dan harga setiap barang di toko."
      />

      <ProductFilters
        filters={filters}
        categories={categoriesQuery.data ?? []}
        showCost={showCost}
        onChange={handleFilterChange}
        onReset={handleReset}
      />

      {productsQuery.isPending && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-stone-500"
        >
          <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
          Memuat produk...
        </p>
      )}

      {productsQuery.isError && (
        <div className="space-y-3">
          <Alert type="error">{getErrorMessage(productsQuery.error)}</Alert>
          <div className="sm:w-40">
            <Button
              variant="secondary"
              loading={productsQuery.isFetching}
              onClick={() => productsQuery.refetch()}
            >
              Coba lagi
            </Button>
          </div>
        </div>
      )}

      {productsQuery.isSuccess && (
        <div
          aria-busy={productsQuery.isPlaceholderData}
          className={`transition-opacity ${productsQuery.isPlaceholderData ? "opacity-60" : ""}`}
        >
          <ProductList
            products={productsQuery.data.data}
            showCost={showCost}
            emptyMessage={emptyMessage(productsQuery.data.meta, hasFilters)}
          />
          {productsQuery.data.meta.total > 0 && (
            <Pagination
              meta={productsQuery.data.meta}
              itemLabel="produk"
              disabled={productsQuery.isPlaceholderData}
              onPageChange={handlePageChange}
            />
          )}
        </div>
      )}
    </>
  );
}

export default ProductsPage;