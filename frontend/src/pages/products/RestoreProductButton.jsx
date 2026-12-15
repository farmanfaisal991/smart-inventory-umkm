import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  PRODUCTS_QUERY_KEY,
  productDetailKey,
  restoreProduct,
} from "../../api/products";
import Button from "../../components/ui/Button";
import { getErrorMessage } from "../../utils/apiErrors";

// Setiap baris punya tombol sendiri agar status "Memproses..." hanya muncul di baris yang diklik.
function RestoreProductButton({ product, onRestored }) {
  const queryClient = useQueryClient();

  const restoreMutation = useMutation({
    mutationFn: () => restoreProduct(product.id),
    // await: tombol tetap "Memproses..." sampai daftar selesai dimuat ulang,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      queryClient.setQueryData(productDetailKey(product.id), result.data);
      onRestored(result.message);
    },
  });

  return (
    <div>
      <Button
        variant="secondary"
        className="md:w-auto"
        aria-label={`Pulihkan ${product.name}`}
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

export default RestoreProductButton;
