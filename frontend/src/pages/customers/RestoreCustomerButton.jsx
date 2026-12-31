import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CUSTOMERS_QUERY_KEY, restoreCustomer } from "../../api/customers";
import Button from "../../components/ui/Button";
import { getErrorMessage } from "../../utils/apiErrors";

// Setiap baris punya tombol sendiri agar status "Memproses..." hanya muncul di baris yang diklik.
function RestoreCustomerButton({ customer, onRestored }) {
  const queryClient = useQueryClient();

  const restoreMutation = useMutation({
    mutationFn: () => restoreCustomer(customer.id),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: CUSTOMERS_QUERY_KEY });
      onRestored(result.message);
    },
  });

  return (
    <div>
      <Button
        variant="secondary"
        className="md:w-auto"
        aria-label={`Pulihkan ${customer.name}`}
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

export default RestoreCustomerButton;
