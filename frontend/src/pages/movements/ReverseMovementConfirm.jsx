import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PRODUCTS_QUERY_KEY } from "../../api/products";
import {
  reverseStockMovement,
  STOCK_MOVEMENTS_QUERY_KEY,
} from "../../api/stock";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import TextareaField from "../../components/ui/TextareaField";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { formatDate } from "../../utils/date";
import { formatQuantity } from "../../utils/format";
import MovementChange from "./MovementChange";

// Isi dialog Batalkan transaksi stok. Stok dikembalikan lewat baris pembalikan.
function ReverseMovementConfirm({ movement, onCancel, onReversed }) {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState("");
  const [notesError, setNotesError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const { product } = movement;
  const stockNow = Number(product.current_stock);
  const stockAfter = stockNow - Number(movement.quantity_change);
  // Cek awal saja; backend tetap memeriksa ulang saat menyimpan.
  const wouldBeNegative = stockAfter < 0;

  const reverseMutation = useMutation({
    mutationFn: () => reverseStockMovement(movement.id, notes.trim()),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: STOCK_MOVEMENTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });

      const { stock_before: before, stock_after: after } = result.data;
      onReversed(
        `${result.message} Stok ${product.name}: ${formatQuantity(before)} → ${formatQuantity(after)} ${product.unit}.`,
      );
    },
    onError: (error) => {
      // Transaksi bisa sudah dibatalkan orang lain atau stoknya berubah; muat ulang daftar.
      queryClient.invalidateQueries({ queryKey: STOCK_MOVEMENTS_QUERY_KEY });

      const fieldErrors = getFieldErrors(error);

      if (fieldErrors.notes) {
        setNotesError(fieldErrors.notes);
      } else {
        setErrorMessage(getErrorMessage(error));
      }
    },
  });

  function handleNotesChange(event) {
    setNotes(event.target.value);
    setNotesError("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (!notes.trim()) {
      setNotesError("Alasan pembatalan wajib diisi.");
      return;
    }

    reverseMutation.mutate();
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="rounded-md border border-stone-200 px-3 py-2.5 text-sm">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 font-medium text-stone-900 wrap-anywhere">
            {product.name}
          </p>
          <MovementChange
            quantity={movement.quantity_change}
            unit={product.unit}
          />
        </div>
        <p className="mt-0.5 text-xs text-stone-500">
          {movement.type.label} · {formatDate(movement.movement_date)}
        </p>
      </div>

      {wouldBeNegative ? (
        <Alert type="error">
          Transaksi tidak dapat dibatalkan karena stok {product.name} tinggal{" "}
          {formatQuantity(stockNow)} {product.unit} sehingga akan menjadi minus.
        </Alert>
      ) : (
        <p className="text-sm text-stone-700">
          Stok saat ini {formatQuantity(stockNow)} {product.unit}, menjadi{" "}
          <span className="font-medium text-stone-900">
            {formatQuantity(stockAfter)} {product.unit}
          </span>{" "}
          setelah dibatalkan.
        </p>
      )}

      {/* Stok akan minus: alasan tidak diminta, cukup peringatan di atas. */}
      {!wouldBeNegative && (
        <>
          <TextareaField
            label="Alasan pembatalan"
            name="notes"
            value={notes}
            onChange={handleNotesChange}
            error={notesError}
            placeholder="Mis. salah catat jumlah."
            maxLength={255}
            rows={3}
          />

          <Alert type="error">{errorMessage}</Alert>
        </>
      )}

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={reverseMutation.isPending}
        >
          Kembali
        </Button>
        <Button
          type="submit"
          variant="danger"
          loading={reverseMutation.isPending}
          disabled={!movement.can_reverse || wouldBeNegative}
        >
          Batalkan
        </Button>
      </div>
    </form>
  );
}

export default ReverseMovementConfirm;
