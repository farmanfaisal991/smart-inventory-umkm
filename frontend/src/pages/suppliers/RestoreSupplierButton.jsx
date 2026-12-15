import { useMutation, useQueryClient } from "@tanstack/react-query";
import { SUPPLIERS_QUERY_KEY, restoreSupplier } from "../../api/suppliers";
import Button from "../../components/ui/Button";
import { getErrorMessage } from "../../utils/apiErrors";

// Setiap baris punya tombol sendiri agar status "Memproses..." hanya muncul di baris yang diklik.
function RestoreSupplierButton({ supplier, onRestored }) {
  const queryClient = useQueryClient();

  const restoreMutation = useMutation({
    mutationFn: () => restoreSupplier(supplier.id),
    // await: tombol tetap "Memproses..." sampai daftar selesai dimuat ulang.
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: SUPPLIERS_QUERY_KEY });
      onRestored(result.message);
    },
  });

  return (
    <div>
      <Button
        variant="secondary"
        className="md:w-auto"
        aria-label={`Pulihkan ${supplier.name}`}
        loading={restoreMutation.isPending}
        onClick={() => restoreMutation.mutate()}
      >
        Pulihkan
      </Button>
      {restoreMutation.isError && (
        <p className="mt-1 text-xs text-red-700">
          {getErrorMessage(restoreMutation.error)}
        </p>
      )}
    </div>
  );
}

export default RestoreSupplierButton;
