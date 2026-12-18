import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams } from "react-router";
import { fetchPurchase, purchaseDetailKey } from "../../api/purchases";
import BackLink from "../../components/ui/BackLink";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import PurchaseForm from "./PurchaseForm";

/**
 * Halaman ubah pembelian (/purchases/:purchaseId/edit). Hanya draft yang menampilkan form;
 * pembelian selesai atau dibatalkan hanya menampilkan keterangan.
 */
function PurchaseEditPage() {
  const { purchaseId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const detailUrl = `/purchases/${purchaseId}`;
  // Daftar pembelian asal (beserta filternya), diteruskan kembali ke halaman detail.
  const listUrl = location.state?.from ?? "/purchases";

  const purchaseQuery = useQuery({
    queryKey: purchaseDetailKey(purchaseId),
    queryFn: ({ signal }) => fetchPurchase(purchaseId, signal),
  });

  // 404: pembelian tidak ada atau milik toko lain.
  const notFound = purchaseQuery.error?.response?.status === 404;
  const purchase = purchaseQuery.data;

  function handleSaved(savedPurchase, message) {
    navigate(`/purchases/${savedPurchase.id}`, {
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
        Detail pembelian
      </BackLink>
      <PageHeader title="Ubah pembelian" description={purchase?.po_number} />

      {purchaseQuery.isPending && <LoadingState label="Memuat pembelian..." />}

      {notFound && <EmptyState>Pembelian tidak ditemukan.</EmptyState>}

      {purchaseQuery.isError && !notFound && (
        <ErrorState
          error={purchaseQuery.error}
          retrying={purchaseQuery.isFetching}
          onRetry={() => purchaseQuery.refetch()}
        />
      )}

      {purchase && purchase.status.value !== "draft" && (
        <EmptyState>
          Pembelian ini sudah {purchase.status.label.toLowerCase()} sehingga
          tidak dapat diubah.
        </EmptyState>
      )}

      {/* key: form dibuat ulang jika berpindah ke pembelian lain */}
      {purchase?.status.value === "draft" && (
        <PurchaseForm
          key={purchase.id}
          purchase={purchase}
          onCancel={handleCancel}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}

export default PurchaseEditPage;
