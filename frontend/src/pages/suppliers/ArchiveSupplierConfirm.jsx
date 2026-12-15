import { useMutation, useQueryClient } from "@tanstack/react-query";
import { archiveSupplier, SUPPLIER_LISTS_QUERY_KEY } from "../../api/suppliers";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { getErrorMessage } from "../../utils/apiErrors";

function ArchiveSupplierConfirm({ supplier, onCancel, onArchived }) {
  const queryClient = useQueryClient();

  const archiveMutation = useMutation({
    mutationFn: () => archiveSupplier(supplier.id),
    onSuccess: (result) => {
      // Daftar lama dibuang agar saat kembali, daftar dimuat ulang tanpa supplier ini.
      queryClient.removeQueries({ queryKey: SUPPLIER_LISTS_QUERY_KEY });
      onArchived(result.message);
    },
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-700">
        Supplier{" "}
        <strong className="font-medium text-stone-900">{supplier.name}</strong>{" "}
        akan disembunyikan dari daftar dan tidak dapat dipilih pada pembelian
        baru. Datanya tetap tersimpan dan dapat dipulihkan lewat Status:
        Diarsipkan.
      </p>

      <Alert type="error">
        {archiveMutation.isError && getErrorMessage(archiveMutation.error)}
      </Alert>

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={archiveMutation.isPending}
        >
          Batal
        </Button>
        <Button
          variant="danger"
          loading={archiveMutation.isPending}
          onClick={() => archiveMutation.mutate()}
        >
          Arsipkan
        </Button>
      </div>
    </div>
  );
}

export default ArchiveSupplierConfirm;
