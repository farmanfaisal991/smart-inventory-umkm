import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { CATEGORIES_QUERY_KEY, fetchCategories } from "../../api/categories";
import { fetchProducts, productListKey } from "../../api/products";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import useAuth from "../../hooks/useAuth";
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

// Pesan saat daftar kosong, dibedakan menurut penyebabnya.
function emptyMessage(meta, hasFilters) {
  if (meta.total > 0) {
    return "Tidak ada produk di halaman ini.";
  }

  return hasFilters
    ? "Tidak ada produk yang cocok dengan pencarian atau filter."
    : "Belum ada produk.";
}

/**
 * Halaman Produk (/products).
 * Urutan tampilan: judul, pencarian & filter, daftar produk, navigasi halaman.
 */
function ProductsPage() {
  const { can } = useAuth();
  const showCost = can("products.view_cost");
  const canManage = can("products.manage");
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = readFilters(searchParams);
  const page = Number(searchParams.get("page")) || 1;
  const params = buildParams(filters, page);
  const hasFilters = ["search", "category_id", "stock_status", "status"].some(
    (key) => filters[key] !== "",
  );
  const archivedView = filters.status === "archived";
  // Pesan berhasil setelah mengarsipkan (dari halaman detail) atau memulihkan produk.
  const notice = location.state?.notice;

  // Data dari server (TanStack Query): daftar produk sesuai filter dan halaman.
  const productsQuery = useQuery({
    queryKey: productListKey(params),
    queryFn: ({ signal }) => fetchProducts(params, signal),
    // Data sebelumnya tetap tampil selama data untuk filter/halaman baru dimuat.
    placeholderData: keepPreviousData,
  });

  // Daftar kategori untuk pilihan filter (cache dipakai bersama halaman Kategori).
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

  // Pesan disimpan di state riwayat seperti setelah mengarsipkan; hilang saat filter diubah.
  function handleRestored(message) {
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: { notice: message },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      {/* Judul dan deskripsi halaman */}
      <PageHeader
        title="Produk"
        description="Pantau stok dan harga setiap barang di toko."
      />

      {/* Hanya owner dan admin (izin products.manage) */}
      {canManage && (
        <div className="mb-4 grid grid-cols-2 gap-2 sm:flex">
          <Button
            to="/products/new"
            state={{ from: `${location.pathname}${location.search}` }}
            className="sm:w-48"
          >
            Tambah produk
          </Button>
          <Button variant="secondary" to="/products/import" className="sm:w-40">
            Impor Excel
          </Button>
        </div>
      )}

      {notice && (
        <div className="mb-4">
          <Alert type="success">{notice}</Alert>
        </div>
      )}

      {/* Pencarian dan filter */}
      <ProductFilters
        filters={filters}
        categories={categoriesQuery.data ?? []}
        showCost={showCost}
        onChange={handleFilterChange}
        onReset={handleReset}
      />

      {/* Memuat data pertama kali */}
      {productsQuery.isPending && <LoadingState label="Memuat produk..." />}

      {/* Gagal memuat: pesan error dan tombol Coba lagi */}
      {productsQuery.isError && (
        <ErrorState
          error={productsQuery.error}
          retrying={productsQuery.isFetching}
          onRetry={() => productsQuery.refetch()}
        />
      )}

      {/* Daftar produk dan navigasi halaman; dibuat pudar saat data baru dimuat */}
      {productsQuery.isSuccess && (
        <div
          aria-busy={productsQuery.isPlaceholderData}
          className={`transition-opacity ${productsQuery.isPlaceholderData ? "opacity-60" : ""}`}
        >
          <ProductList
            products={productsQuery.data.data}
            showCost={showCost}
            archived={archivedView}
            canRestore={canManage}
            onRestored={handleRestored}
            emptyMessage={emptyMessage(productsQuery.data.meta, hasFilters)}
          />
          {/* Navigasi halaman; tidak tampil jika daftar kosong */}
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
