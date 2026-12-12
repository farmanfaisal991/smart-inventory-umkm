import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams } from "react-router";
import { fetchProduct, productDetailKey } from "../../api/products";
import BackLink from "../../components/ui/BackLink";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import ProductForm from "./ProductForm";

function ProductEditPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const detailUrl = `/products/${productId}`;
  // Daftar produk asal (beserta filternya), diteruskan ke halaman detail.
  const listUrl = location.state?.from ?? "/products";

  const productQuery = useQuery({
    queryKey: productDetailKey(productId),
    queryFn: ({ signal }) => fetchProduct(productId, signal),
  });

  // 404: produk tidak ada, milik toko lain, atau sudah diarsipkan.
  const notFound = productQuery.error?.response?.status === 404;
  const product = productQuery.data;


  function handleSaved(savedProduct, message) {
    navigate(`/products/${savedProduct.id}`, {
      replace: true,
      state: { from: listUrl, notice: message },
    });
  }

  function handleCancel() {
    navigate(detailUrl, { replace: true, state: { from: listUrl } });
  }

  return (
    <>
      <BackLink to={detailUrl} state={{ from: listUrl }} replace>
        Detail produk
      </BackLink>
      <PageHeader
        title="Ubah produk"
        description={product && `${product.name} · ${product.sku}`}
      />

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

      {/* key: form dibuat ulang jika berpindah ke produk lain */}
      {productQuery.isSuccess && (
        <ProductForm
          key={product.id}
          product={product}
          onCancel={handleCancel}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}

export default ProductEditPage;