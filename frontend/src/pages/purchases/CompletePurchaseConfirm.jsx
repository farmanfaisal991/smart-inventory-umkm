import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PRODUCTS_QUERY_KEY } from "../../api/products";
import {
  completePurchase,
  PURCHASE_LISTS_QUERY_KEY,
  purchaseDetailKey,
} from "../../api/purchases";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { getErrorMessage } from "../../utils/apiErrors";
import PurchaseStockEffects from "./PurchaseStockEffects";

// Isi dialog Selesaikan: dampak stok setiap barang dan tombol konfirmasi.
function CompletePurchaseConfirm({ purchase, onCancel, onCompleted }) {
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState("");

  const completeMutation = useMutation({
    mutationFn: () => completePurchase(purchase.id),
    onSuccess: (result) => {
      queryClient.setQueryData(purchaseDetailKey(purchase.id), result.data);
      queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_QUERY_KEY });
      // Stok dan harga beli produk ikut berubah.
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      onCompleted(result.message);
    },
    onError: (error) => {
      setErrorMessage(getErrorMessage(error));
      // Status bisa sudah diubah pengguna lain (409); muat ulang agar halaman sesuai.
      queryClient.invalidateQueries({
        queryKey: purchaseDetailKey(purchase.id),
      });
    },
  });

  function handleComplete() {
    setErrorMessage("");
    completeMutation.mutate();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-700">
        Stok barang berikut akan bertambah:
      </p>
      <PurchaseStockEffects items={purchase.items} sign="+" />
      <p className="text-sm text-stone-500">
        Harga beli produk ikut diperbarui mengikuti harga di pembelian ini.
        Setelah diselesaikan, pembelian tidak dapat diubah.
      </p>

      <Alert type="error">{errorMessage}</Alert>

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={completeMutation.isPending}
        >
          Batal
        </Button>
        <Button
          loading={completeMutation.isPending}
          disabled={purchase.status.value !== "draft"}
          onClick={handleComplete}
        >
          Selesaikan
        </Button>
      </div>
    </div>
  );
}

export default CompletePurchaseConfirm;
