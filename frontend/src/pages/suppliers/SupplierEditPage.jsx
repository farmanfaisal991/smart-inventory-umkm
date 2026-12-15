import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams } from "react-router";
import { fetchSupplier, supplierDetailKey } from "../../api/suppliers";
import BackLink from "../../components/ui/BackLink";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import SupplierForm from "./SupplierForm";

function SupplierEditPage() {
  const { supplierId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const detailUrl = `/suppliers/${supplierId}`;
  // Daftar supplier asal (beserta pencariannya), diteruskan ke halaman detail.
  const listUrl = location.state?.from ?? "/suppliers";

  const supplierQuery = useQuery({
    queryKey: supplierDetailKey(supplierId),
    queryFn: ({ signal }) => fetchSupplier(supplierId, signal),
  });

  // 404: supplier tidak ada, milik toko lain, atau sudah diarsipkan.
  const notFound = supplierQuery.error?.response?.status === 404;
  const supplier = supplierQuery.data;

  function handleSaved(savedSupplier, message) {
    navigate(`/suppliers/${savedSupplier.id}`, {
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
        Detail supplier
      </BackLink>
      <PageHeader title="Ubah supplier" description={supplier?.name} />

      {supplierQuery.isPending && <LoadingState label="Memuat supplier..." />}

      {notFound && (
        <EmptyState>Supplier tidak ditemukan atau sudah diarsipkan.</EmptyState>
      )}

      {supplierQuery.isError && !notFound && (
        <ErrorState
          error={supplierQuery.error}
          retrying={supplierQuery.isFetching}
          onRetry={() => supplierQuery.refetch()}
        />
      )}

      {/* key: form dibuat ulang jika berpindah ke supplier lain */}
      {supplierQuery.isSuccess && (
        <SupplierForm
          key={supplier.id}
          supplier={supplier}
          onCancel={handleCancel}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}

export default SupplierEditPage;
