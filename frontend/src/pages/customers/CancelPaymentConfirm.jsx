import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  cancelPayment,
  CUSTOMERS_QUERY_KEY,
  customerLedgerKey,
} from "../../api/customers";
import { DASHBOARD_QUERY_KEY } from "../../api/dashboard";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import TextareaField from "../../components/ui/TextareaField";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { formatDate } from "../../utils/date";
import { formatCurrency } from "../../utils/format";

// Isi dialog Batalkan pembayaran kasbon: sisa kasbon bertambah kembali, alasan wajib diisi.
function CancelPaymentConfirm({ customerId, payment, onCancel, onCancelled }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const cancelMutation = useMutation({
    mutationFn: () => cancelPayment(payment.id, reason.trim()),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: CUSTOMERS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEY });
      onCancelled(result.message);
    },
    onError: (error) => {
      queryClient.invalidateQueries({ queryKey: customerLedgerKey(customerId) });
      const fieldErrors = getFieldErrors(error);

      if (fieldErrors.reason) {
        setReasonError(fieldErrors.reason);
      } else {
        setErrorMessage(getErrorMessage(error));
      }
    },
  });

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
        Pembayaran{" "}
        <strong className="font-medium text-stone-900">
          {formatCurrency(Math.abs(Number(payment.amount)))}
        </strong>{" "}
        tanggal {formatDate(payment.date)} akan dibatalkan dan sisa kasbon
        bertambah kembali. Catatannya tetap tersimpan dengan tanda Dibatalkan.
      </p>

      <TextareaField
        label="Alasan pembatalan"
        name="reason"
        value={reason}
        onChange={(event) => {
          setReason(event.target.value);
          setReasonError("");
        }}
        error={reasonError}
        placeholder="Mis. salah catat jumlah atau uang dikembalikan."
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
        <Button type="submit" variant="danger" loading={cancelMutation.isPending}>
          Batalkan
        </Button>
      </div>
    </form>
  );
}

export default CancelPaymentConfirm;
