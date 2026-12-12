import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { archiveProduct, PRODUCT_LISTS_QUERY_KEY } from "../../api/products";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { getErrorMessage } from "../../utils/apiErrors";
import { formatQuantity } from "../../utils/format";

function ArchiveProductConfirm({ product, onCancel, onArchived }) {
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState("");
  // Backend menolak produk yang masih berstok,alasannya langsung terlihat.
  const hasStock = Number(product.current_stock) > 0;

  const archiveMutation = useMutation({
    mutationFn: () => archiveProduct(product.id),
    onSuccess: (result) => {
      // Cache daftar dihapus
      queryClient.removeQueries({ queryKey: PRODUCT_LISTS_QUERY_KEY });
      onArchived(result.message);
    },
    onError: (error) => {
      setErrorMessage(getErrorMessage(error));
    },
  });

  function handleArchive() {
    setErrorMessage("");
    archiveMutation.mutate();
  }

  const name = (
    <strong className="font-medium text-stone-900">{product.name}</strong>
  );

  return (
    <div className="space-y-4">
      {hasStock ? (
        <p className="text-sm text-stone-700">
          Produk {name} masih memiliki stok{" "}
          <strong className="font-medium text-stone-900">
            {formatQuantity(product.current_stock)} {product.unit}
          </strong>
          . Kosongkan stok lewat menu Stok (stok keluar atau stock opname)
          sebelum mengarsipkan.
        </p>
      ) : (
        <p className="text-sm text-stone-700">
          Produk {name} akan disembunyikan dari daftar dan tidak dapat dipakai
          pada transaksi baru. Riwayat stoknya tetap tersimpan, dan produk dapat
          dipulihkan lewat filter Status produk: Diarsipkan.
        </p>
      )}

      <Alert type="error">{errorMessage}</Alert>

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={archiveMutation.isPending}
        >
          {hasStock ? "Tutup" : "Batal"}
        </Button>
        <Button
          variant="danger"
          loading={archiveMutation.isPending}
          disabled={hasStock}
          onClick={handleArchive}
        >
          Arsipkan
        </Button>
      </div>
    </div>
  );
}

export default ArchiveProductConfirm;
