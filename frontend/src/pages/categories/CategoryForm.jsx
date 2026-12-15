import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  CATEGORIES_QUERY_KEY,
  createCategory,
  updateCategory,
} from "../../api/categories";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import TextField from "../../components/ui/TextField";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";

function validate(form) {
  const errors = {};
  const name = form.name.trim();

  if (!name) {
    errors.name = "Nama kategori wajib diisi.";
  } else if (name.length > 100) {
    errors.name = "Nama kategori maksimal 100 karakter.";
  }

  if (form.description.trim().length > 255) {
    errors.description = "Deskripsi maksimal 255 karakter.";
  }

  return errors;
}

// category bernilai null untuk tambah, berisi data kategori untuk ubah.
function CategoryForm({ category, onCancel, onSaved }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: category?.name ?? "",
    description: category?.description ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      category ? updateCategory(category.id, payload) : createCategory(payload),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: CATEGORIES_QUERY_KEY });
      onSaved(result.message);
    },
    onError: (error) => {
      const serverErrors = getFieldErrors(error);
      setFieldErrors(serverErrors);
      if (Object.keys(serverErrors).length === 0) {
        setErrorMessage(getErrorMessage(error));
      }
    },
  });

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const errors = validate(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    saveMutation.mutate({
      name: form.name.trim(),
      description: form.description.trim() || null,
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <Alert type="error">{errorMessage}</Alert>

      <TextField
        label="Nama kategori"
        name="name"
        value={form.name}
        onChange={handleChange}
        error={fieldErrors.name}
        maxLength={100}
      />

      <TextField
        label="Deskripsi (opsional)"
        name="description"
        value={form.description}
        onChange={handleChange}
        error={fieldErrors.description}
        maxLength={255}
      />

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={onCancel}
          disabled={saveMutation.isPending}
        >
          Batal
        </Button>
        <Button type="submit" loading={saveMutation.isPending}>
          Simpan
        </Button>
      </div>
    </form>
  );
}

export default CategoryForm;
