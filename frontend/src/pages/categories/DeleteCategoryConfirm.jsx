import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CATEGORIES_QUERY_KEY, deleteCategory } from "../../api/categories";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { getErrorMessage } from "../../utils/apiErrors";

function DeleteCatagoryConfirm({ category, onCancel, onDeleted }) {
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState("");

  const deleteMutation = useMutation({
    mutationFn: () => deleteCategory(category.id),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY });
      onDeleted(result.message);
    },
    onError: (error) => {
      setErrorMessage(getErrorMessage(error));
    },
  });

  function handleDelete() {
    setErrorMessage("");
    deleteMutation.mutate();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-stone-700">
        Kategori{" "}
        <strong className="font-medium text-stone-900">{category.name}</strong>{" "}
        akan dihapus permanen.
      </p>
      <Alert type="error">{errorMessage}</Alert>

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
          onClick={handleDelete}
        >
          Hapus
        </Button>
      </div>
    </div>
  );
}

export default DeleteCatagoryConfirm;
