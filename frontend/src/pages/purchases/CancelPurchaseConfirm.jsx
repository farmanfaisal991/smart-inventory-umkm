import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PRODUCTS_QUERY_KEY } from "../../api/products";
import {
  cancelPurchase,
  PURCHASE_LISTS_QUERY_KEY,
  purchaseDetailKey,
} from "../../api/purchases";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import TextareaField from "../../components/ui/TextareaField";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import PurchaseStockEffects from "./PurchaseStockEffects";

// Isi dialog Batalkan. Pembelian selesai: stok dikurangi kembali dan alasan wajib diisi.
function CancelPurchaseConfirm({ purchase, onCancel, onCancelled }) {
  const queryClient = useQueryClient();
  const completed = purchase.status.value === "completed";
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const cancelMutation = useMutation({
    mutationFn: () => cancelPurchase(purchase.id, reason.trim() || null),
    onSuccess: (result) => {
      queryClient.setQueryData(purchaseDetailKey(purchase.id), result.data);
      queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      onCancelled(result.message);
    },
    onError: (error) => {
      // Status bisa sudah diubah pengguna lain; muat ulang agar isi dialog sesuai.
      queryClient.invalidateQueries({
        queryKey: purchaseDetailKey(purchase.id),
      });

      const fieldErrors = getFieldErrors(error);

      if (fieldErrors.reason) {
        setReasonError(fieldErrors.reason);
      } else {
        setErrorMessage(getErrorMessage(error));
      }
    },
  });

  function handleReasonChange(event) {
    setReason(event.target.value);
    setReasonError("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (completed && !reason.trim()) {
      setReasonError("Alasan pembatalan wajib diisi.");
      return;
    }

    cancelMutation.mutate();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {completed ? (
        <>
          <p className="text-sm text-stone-700">
            Stok barang berikut akan dikurangi kembali:
          </p>
          <PurchaseStockEffects items={purchase.items} sign="−" />
          <p className="text-sm text-stone-500">
            Pembatalan ditolak jika sebagian barang sudah terpakai sehingga
            stoknya tidak cukup.
          </p>
        </>
      ) : (
        <p className="text-sm text-stone-700">
          Draft ini akan dibatalkan. Stok tidak berubah dan pembelian tetap
          tersimpan di riwayat dengan status Dibatalkan.
        </p>
      )}

      <TextareaField
        label={completed ? "Alasan pembatalan" : "Alasan pembatalan (opsional)"}
        name="reason"
        value={reason}
        onChange={handleReasonChange}
        error={reasonError}
        placeholder="Mis. barang dikembalikan ke supplier."
        maxLength={255}
        rows={3}
      />

      <Alert type="error">{errorMessage}</Alert>

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={cancelMutation.isPending}
        >
          Kembali
        </Button>
        <Button
          type="submit"
          variant="danger"
          loading={cancelMutation.isPending}
          disabled={purchase.status.value === "cancelled"}
        >
          Batalkan
        </Button>
      </div>
    </form>
  );
}

export default CancelPurchaseConfirm;
