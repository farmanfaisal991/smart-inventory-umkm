import { useState } from "react";
import { createCategory, updateCategory } from "../../api/categories";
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

// null untuk tambah kategori, isi data untuk edit kategori

function CategoryForm({ category, onCancel, onSaved }) {
  const [form, setForm] = useState({
    name: category?.name ?? "",
    description: category?.description ?? "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [saving, setSaving] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const errors = validate(form);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
    };

    setSaving(true);
    try {
      const result = category
        ? await updateCategory(category.id, payload)
        : await createCategory(payload);
      onSaved(result.message);
    } catch (error) {
      const serverErrors = getFieldErrors(error);
      setFieldErrors(serverErrors);
      if (Object.keys(serverErrors).length === 0) {
        setErrorMessage(getErrorMessage(error));
      }
      setSaving(false);
    }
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
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Batal
        </Button>
        <Button type="submit" loading={saving}>
          Simpan
        </Button>
      </div>
    </form>
  );
}

export default CategoryForm;
