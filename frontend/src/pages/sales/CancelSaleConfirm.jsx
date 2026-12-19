import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PRODUCTS_QUERY_KEY } from "../../api/products";
import {
  cancelSale,
  SALE_LISTS_QUERY_KEY,
  saleDetailKey,
} from "../../api/sales";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import TextareaField from "../../components/ui/TextareaField";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import PurchaseStockEffects from "../purchases/PurchaseStockEffects";

// Isi dialog Batalkan penjualan: stok setiap barang dikembalikan dan alasan wajib diisi.
function CancelSaleConfirm({ sale, onCancel, onCancelled }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const cancelMutation = useMutation({
    mutationFn: () => cancelSale(sale.id, reason.trim()),
    onSuccess: (result) => {
      queryClient.setQueryData(saleDetailKey(sale.id), result.data);
      queryClient.invalidateQueries({ queryKey: SALE_LISTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      onCancelled(result.message);
    },
    onError: (error) => {
      // Nota bisa sudah dibatalkan pengguna lain atau produknya diarsipkan; muat ulang
      // agar status dan badge di halaman sesuai data terbaru.
      queryClient.invalidateQueries({ queryKey: saleDetailKey(sale.id) });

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

    if (!reason.trim()) {
      setReasonError("Alasan pembatalan wajib diisi.");
      return;
    }

    cancelMutation.mutate();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <p className="text-sm text-stone-700">
        Stok barang berikut akan dikembalikan:
      </p>
      <PurchaseStockEffects items={sale.items} sign="+" />
      <p className="text-sm text-stone-500">
        Nota tetap tersimpan dengan status Dibatalkan dan tidak dapat diaktifkan
        kembali.
      </p>

      <TextareaField
        label="Alasan pembatalan"
        name="reason"
        value={reason}
        onChange={handleReasonChange}
        error={reasonError}
        placeholder="Mis. pembeli membatalkan pesanan."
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
          disabled={sale.status.value === "cancelled"}
        >
          Batalkan
        </Button>
      </div>
    </form>
  );
}

export default CancelSaleConfirm;
