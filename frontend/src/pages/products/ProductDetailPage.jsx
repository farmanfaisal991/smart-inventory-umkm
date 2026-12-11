import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Link, useLocation, useParams } from "react-router";
import { fetchProduct, productDetailKey } from "../../api/products";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import { formatCurrency, formatQuantity } from "../../utils/format";
import ProductStatusBadges from "./ProductStatusBadges";

const NOT_FOUND_CLASS = [
  "rounded-lg border border-dashed border-stone-300",
  "px-4 py-8 text-sm text-stone-500",
].join(" ");

const SECTION_CLASS = "rounded-lg border border-stone-200 p-4";

// Satu pasang label dan nilai pada bagian Rincian.
function DetailItem({ label, children }) {
  return (
    <div>
      <dt className="text-stone-500">{label}</dt>
      <dd className="mt-0.5 font-medium text-stone-900">{children}</dd>
    </div>
  );
}

/**
 * Isi halaman detail: judul produk, kartu stok, dan rincian.
 * showCost: tampilkan harga beli (hanya role dengan izin products.view_cost).
 */
function ProductDetail({ product, showCost }) {
  return (
    <>
      {/* Judul: nama produk serta SKU · kategori */}
      <PageHeader
        title={product.name}
        description={`${product.sku} · ${product.category?.name ?? "Tanpa kategori"}`}
      />

      <div className="grid gap-4 md:grid-cols-3">
        {/* Kartu stok: jumlah saat ini, stok minimum, dan badge status */}
        <section className={SECTION_CLASS}>
          <h2 className="text-sm text-stone-500">Stok saat ini</h2>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
            {formatQuantity(product.current_stock)}{" "}
            <span className="text-base font-medium text-stone-500">
              {product.unit}
            </span>
          </p>
          <p className="mt-1 text-sm text-stone-500">
            Stok minimum {formatQuantity(product.minimum_stock)} {product.unit}
          </p>
          <ProductStatusBadges product={product} className="mt-3" />
        </section>

        {/* Rincian: kategori, satuan, harga, status, dan deskripsi */}
        <section className={`${SECTION_CLASS} md:col-span-2`}>
          <h2 className="text-sm text-stone-500">Rincian</h2>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <DetailItem label="Kategori">
              {product.category?.name ?? "Tanpa kategori"}
            </DetailItem>
            <DetailItem label="Satuan">{product.unit}</DetailItem>
            <DetailItem label="Harga jual">
              {formatCurrency(product.selling_price)}
            </DetailItem>
            {showCost && (
              <DetailItem label="Harga beli">
                {formatCurrency(product.purchase_price)}
              </DetailItem>
            )}
            <DetailItem label="Status produk">
              {product.is_active ? "Aktif" : "Nonaktif"}
            </DetailItem>
          </dl>

          {/* Deskripsi; hanya tampil jika diisi */}
          {product.description && (
            <div className="mt-4 border-t border-stone-200 pt-4 text-sm">
              <h3 className="text-stone-500">Deskripsi</h3>
              <p className="mt-1 whitespace-pre-line text-stone-800">
                {product.description}
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

/**
 * Halaman detail produk (/products/:productId).
 * Urutan tampilan: tautan kembali, lalu isi sesuai keadaan data
 * (memuat, tidak ditemukan, gagal, atau berhasil).
 */
function ProductDetailPage() {
  const { productId } = useParams();
  const location = useLocation();
  const { can } = useAuth();

  // Kembali ke daftar beserta filter terakhir; jika dibuka langsung, ke /products.
  const backTo = location.state?.from ?? "/products";

  // Data dari server (TanStack Query): satu produk sesuai ID di URL.
  const productQuery = useQuery({
    queryKey: productDetailKey(productId),
    queryFn: ({ signal }) => fetchProduct(productId, signal),
  });

  // 404: produk tidak ada, milik toko lain, atau sudah diarsipkan.
  const notFound = productQuery.error?.response?.status === 404;

  return (
    <>
      {/* Tautan kembali ke daftar produk */}
      <div className="mb-4">
        <Link
          to={backTo}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Daftar produk
        </Link>
      </div>

      {/* Memuat data */}
      {productQuery.isPending && <LoadingState label="Memuat produk..." />}

      {/* Produk tidak ditemukan */}
      {notFound && (
        <p className={NOT_FOUND_CLASS}>
          Produk tidak ditemukan atau sudah diarsipkan.
        </p>
      )}

      {/* Gagal memuat karena sebab lain, mis. server tidak terjangkau */}
      {productQuery.isError && !notFound && (
        <ErrorState
          error={productQuery.error}
          retrying={productQuery.isFetching}
          onRetry={() => productQuery.refetch()}
        />
      )}

      {/* Isi detail produk */}
      {productQuery.isSuccess && (
        <ProductDetail
          product={productQuery.data}
          showCost={can("products.view_cost")}
        />
      )}
    </>
  );
}

export default ProductDetailPage;