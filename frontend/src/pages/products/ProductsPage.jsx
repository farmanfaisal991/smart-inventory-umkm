import { useQuery } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { PRODUCTS_QUERY_KEY, fetchProducts } from "../../api/products";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage } from "../../utils/apiErrors";
import ProductList from "./ProductList";

function ProductsPage() {
  const { can } = useAuth();

  const productsQuery = useQuery({
    queryKey: PRODUCTS_QUERY_KEY,
    queryFn: ({ signal }) => fetchProducts({}, signal),
  });

  return (
    <>
      <PageHeader
        title="Produk"
        description="Pantau stok dan harga setiap barang di toko."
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
        <>
          <ProductList
            products={productsQuery.data.data}
            showCost={can("products.view_cost")}
          />
          {productsQuery.data.meta.total > 0 && (
            <p className="mt-3 text-sm text-stone-500">
              Menampilkan {productsQuery.data.data.length} dari{" "}
              {productsQuery.data.meta.total} produk
            </p>
          )}
        </>
      )}
    </>
  );
}

export default ProductsPage;