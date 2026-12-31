import { useMutation, useQueryClient } from "@tanstack/react-query";
import { archiveCustomer, CUSTOMER_LISTS_QUERY_KEY } from "../../api/customers";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { getErrorMessage } from "../../utils/apiErrors";

// Pelanggan yang masih punya sisa kasbon ditolak server (pesan tampil di dialog).
function ArchiveCustomerConfirm({ customer, onCancel, onArchived }) {
  const queryClient = useQueryClient();

  const archiveMutation = useMutation({
    mutationFn: () => archiveCustomer(customer.id),
    onSuccess: (result) => {
      queryClient.removeQueries({ queryKey: CUSTOMER_LISTS_QUERY_KEY });
      onArchived(result.message);
    },
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-700">
        Pelanggan{" "}
        <strong className="font-medium text-stone-900">{customer.name}</strong>{" "}
        akan disembunyikan dari daftar dan tidak bisa dipilih untuk kasbon baru.
        Riwayat kasbonnya tetap tersimpan dan dapat dipulihkan lewat Tampilkan:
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

export default ArchiveCustomerConfirm;
