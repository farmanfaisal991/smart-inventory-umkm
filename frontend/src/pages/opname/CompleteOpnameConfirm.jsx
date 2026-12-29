import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  completeOpname,
  OPNAME_LISTS_QUERY_KEY,
  opnameDetailKey,
} from "../../api/opname";
import { PRODUCTS_QUERY_KEY } from "../../api/products";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { getErrorMessage } from "../../utils/apiErrors";
import OpnameAdjustments from "./OpnameAdjustments";

// Isi dialog Sesuaikan stok di detail opname: produk yang stoknya berubah dan tombol konfirmasi.
function CompleteOpnameConfirm({ opname, onCancel, onCompleted }) {
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState("");
  const adjustments = opname.items.filter(
    (item) => Number(item.difference) !== 0,
  );

  const completeMutation = useMutation({
    mutationFn: () => completeOpname(opname.id),
    onSuccess: (result) => {
      queryClient.setQueryData(opnameDetailKey(opname.id), result.data);
      queryClient.invalidateQueries({ queryKey: OPNAME_LISTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      onCompleted(result.message);
    },
    onError: (error) => {
      setErrorMessage(getErrorMessage(error));
      // Stok atau status bisa sudah berubah (409); muat ulang agar tanda perubahan tampil.
      queryClient.invalidateQueries({ queryKey: opnameDetailKey(opname.id) });
    },
  });

  function handleComplete() {
    setErrorMessage("");
    completeMutation.mutate();
  }

  return (
    <div className="space-y-4">
      <OpnameAdjustments items={adjustments} />
      <p className="text-sm text-stone-500">
        Perubahan dicatat di Riwayat Stok sebagai penyesuaian. Setelah
        disesuaikan, opname tidak dapat diubah atau dihapus.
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
          disabled={opname.status.value !== "draft"}
          onClick={handleComplete}
        >
          Sesuaikan stok
        </Button>
      </div>
    </div>
  );
}

export default CompleteOpnameConfirm;
