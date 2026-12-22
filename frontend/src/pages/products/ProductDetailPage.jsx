import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { fetchProduct, productDetailKey } from "../../api/products";
import Alert from "../../components/ui/Alert";
import BackLink from "../../components/ui/BackLink";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import { formatCurrency, formatQuantity } from "../../utils/format";
import ArchiveProductConfirm from "./ArchiveProductConfirm";
import ProductImageCard from "./ProductImageCard";
import ProductStatusBadges from "./ProductStatusBadges";
import ProductStockHistory from "./ProductStockHistory";

const SECTION_CLASS = "rounded-lg border border-stone-200 p-4";

function DetailItem({ label, children }) {
  return (
    <div>
      <dt className="text-stone-500">{label}</dt>
      <dd className="mt-0.5 font-medium text-stone-900">{children}</dd>
    </div>
  );
}

// actions: tombol di bawah judul (Ubah dan Arsipkan); kosong untuk staff.
// stockActions: tombol Stok masuk/keluar di kotak stok (izin stock.record).
// showHistory: riwayat stok terbaru di bawah rincian (izin stock.record).
function ProductDetail({
  product,
  showCost,
  canManage,
  actions,
  stockActions,
  showHistory,
}) {
  return (
    <>
      <PageHeader
        title={product.name}
        description={`${product.sku} · ${product.category?.name ?? "Tanpa kategori"}`}
      />

      {actions}

      <div className="grid gap-4 md:grid-cols-3">
        {/* Kolom kiri: gambar dan stok; kolom kanan (desktop): rincian dan riwayat stok */}
        <div className="space-y-4">
          <ProductImageCard product={product} canManage={canManage} />

          <section className={SECTION_CLASS}>
            <h2 className="text-sm text-stone-500">Stok saat ini</h2>

            <p className="mt-1 text-2xl font-semibold tracking-tight text-stone-900">
              {formatQuantity(product.current_stock)}{" "}
              <span className="text-base font-medium text-stone-500">
                {product.unit}
              </span>
            </p>
            <p className="mt-1 text-sm text-stone-500">
              Stok minimum {formatQuantity(product.minimum_stock)}{" "}
              {product.unit}
            </p>
            <ProductStatusBadges product={product} className="mt-3" />
            {stockActions}
          </section>
        </div>

        <div className="space-y-4 md:col-span-2">
          <section className={SECTION_CLASS}>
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

            {product.description && (
              <div className="mt-4 border-t border-stone-200 pt-4 text-sm">
                <h3 className="text-stone-500">Deskripsi</h3>
                <p className="mt-1 whitespace-pre-line text-stone-800">
                  {product.description}
                </p>
              </div>
            )}
          </section>

          {showHistory && (
            <ProductStockHistory product={product} className={SECTION_CLASS} />
          )}
        </div>
      </div>
    </>
  );
}

function ProductDetailPage() {
  const { productId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { can } = useAuth();
  const [archiveOpen, setArchiveOpen] = useState(false);

  // Kembali ke daftar beserta filter terakhir; jika dibuka langsung, ke /products.
  const backTo = location.state?.from ?? "/products";
  // Pesan berhasil yang dikirim halaman form setelah menyimpan.
  const notice = location.state?.notice;

  const productQuery = useQuery({
    queryKey: productDetailKey(productId),
    queryFn: ({ signal }) => fetchProduct(productId, signal),
  });

  // 404: produk tidak ada, milik toko lain, atau sudah diarsipkan.
  const notFound = productQuery.error?.response?.status === 404;
  const product = productQuery.data;

  // replace: detail produk yang sudah diarsipkan tidak tertinggal di riwayat browser.
  function handleArchived(message) {
    navigate(backTo, { replace: true, state: { notice: message } });
  }

  const actions = can("products.manage") && (
    <div className="mb-4 grid grid-cols-2 gap-2 sm:flex">
      <Button
        variant="secondary"
        className="sm:w-40"
        to={`/products/${productId}/edit`}
        state={{ from: backTo }}
      >
        Ubah produk
      </Button>
      <Button
        variant="secondary"
        className="sm:w-40"
        onClick={() => setArchiveOpen(true)}
      >
        Arsipkan
      </Button>
    </div>
  );
  const stockLinkState = {
    from: `/products/${productId}`,
    backState: { from: backTo },
  };
  const stockActions = can("stock.record") && product?.is_active && (
    <div className="mt-4 grid grid-cols-2 gap-2">
      <Button
        variant="secondary"
        to={`/stock/in?product=${productId}`}
        state={stockLinkState}
      >
        Stok masuk
      </Button>
      <Button
        variant="secondary"
        to={`/stock/out?product=${productId}`}
        state={stockLinkState}
      >
        Stok keluar
      </Button>
    </div>
  );

  return (
    <>
      <BackLink to={backTo}>Daftar produk</BackLink>

      {notice && (
        <div className="mb-4">
          <Alert type="success">{notice}</Alert>
        </div>
      )}

      {productQuery.isPending && <LoadingState label="Memuat produk..." />}

      {notFound && (
        <EmptyState>Produk tidak ditemukan atau sudah diarsipkan.</EmptyState>
      )}

      {/* Gagal karena sebab lain, mis. server tidak terjangkau */}
      {productQuery.isError && !notFound && (
        <ErrorState
          error={productQuery.error}
          retrying={productQuery.isFetching}
          onRetry={() => productQuery.refetch()}
        />
      )}

      {productQuery.isSuccess && (
        <ProductDetail
          product={product}
          showCost={can("products.view_cost")}
          canManage={can("products.manage")}
          actions={actions}
          stockActions={stockActions}
          showHistory={can("stock.record")}
        />
      )}

      {product && (
        <Modal
          open={archiveOpen}
          title="Arsipkan produk"
          onClose={() => setArchiveOpen(false)}
        >
          <ArchiveProductConfirm
            product={product}
            onCancel={() => setArchiveOpen(false)}
            onArchived={handleArchived}
          />
        </Modal>
      )}
    </>
  );
}

export default ProductDetailPage;
