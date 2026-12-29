import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  deleteOpname,
  OPNAME_LISTS_QUERY_KEY,
  opnameDetailKey,
} from "../../api/opname";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { getErrorMessage } from "../../utils/apiErrors";

// Isi dialog Hapus draft. Draft belum mengubah stok, jadi aman dihapus.
function DeleteOpnameConfirm({ opname, onCancel, onDeleted }) {
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: () => deleteOpname(opname.id),
    onSuccess: (result) => {
      queryClient.removeQueries({ queryKey: opnameDetailKey(opname.id) });
      queryClient.invalidateQueries({ queryKey: OPNAME_LISTS_QUERY_KEY });
      onDeleted(result.message);
    },
    onError: (error) => {
      // 409: sudah disesuaikan di perangkat lain; muat ulang agar statusnya tampil.
      if (error.response?.status === 409) {
        queryClient.invalidateQueries({
          queryKey: opnameDetailKey(opname.id),
        });
      }
    },
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-700">
        Draft{" "}
        <strong className="font-medium text-stone-900">
          {opname.opname_number}
        </strong>{" "}
        beserta hasil hitungnya akan dihapus. Stok produk tidak berubah.
      </p>

      <Alert type="error">
        {deleteMutation.isError && getErrorMessage(deleteMutation.error)}
      </Alert>

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={deleteMutation.isPending}
        >
          Batal
        </Button>
        <Button
          variant="danger"
          loading={deleteMutation.isPending}
          onClick={() => deleteMutation.mutate()}
        >
          Hapus draft
        </Button>
      </div>
    </div>
  );
}

export default DeleteOpnameConfirm;
