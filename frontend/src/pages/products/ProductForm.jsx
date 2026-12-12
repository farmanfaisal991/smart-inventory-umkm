import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";
import { CATEGORIES_QUERY_KEY, fetchCategories } from "../../api/categories";
import {
  createProduct,
  PRODUCTS_QUERY_KEY,
  productDetailKey,
} from "../../api/products";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import SelectField from "../../components/ui/SelectField";
import TextareaField from "../../components/ui/TextareaField";
import TextField from "../../components/ui/TextField";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { formatQuantity, parseNumberInput } from "../../utils/format";

// Urutan kunci = urutan kolom di layar; dipakai untuk fokus ke kolom salah yang paling atas.
const EMPTY_FORM = {
  name: "",
  sku: "",
  unit: "",
  category_id: "",
  description: "",
  purchase_price: "",
  selling_price: "",
  initial_stock: "",
  minimum_stock: "",
};

const NUMBER_FIELDS = [
  "purchase_price",
  "selling_price",
  "initial_stock",
  "minimum_stock",
];

const UNIT_SUGGESTIONS = [
  "pcs",
  "kg",
  "gram",
  "liter",
  "botol",
  "dus",
  "pack",
  "pouch",
  "karung",
  "lusin",
];

const SECTION_CLASS = "space-y-4 rounded-lg border border-stone-200 p-4";
const SECTION_TITLE_CLASS = "text-sm font-medium text-stone-900";

function validate(form) {
  const errors = {};

  if (!form.name.trim()) {
    errors.name = "Nama produk wajib diisi.";
  }

  const sku = form.sku.trim();
  if (!sku) {
    errors.sku = "SKU wajib diisi.";
  } else if (!/^[A-Za-z0-9_-]+$/.test(sku)) {
    errors.sku = "SKU hanya boleh berisi huruf, angka, tanda - dan _.";
  }

  if (!form.unit.trim()) {
    errors.unit = "Satuan wajib diisi.";
  }

  if (!form.purchase_price.trim()) {
    errors.purchase_price = "Harga beli wajib diisi.";
  }

  NUMBER_FIELDS.forEach((field) => {
    if (!errors[field] && parseNumberInput(form[field]) === null) {
      errors[field] = "Isi dengan angka 0 atau lebih, mis. 15.000 atau 12,5.";
    }
  });

  return errors;
}

// Angka dikirim sebagai teks ("12.5") agar presisinya tidak berubah; kolom opsional yang kosong menjadi null.
function toPayload(form) {
  return {
    name: form.name.trim(),
    sku: form.sku.trim().toUpperCase(),
    unit: form.unit.trim(),
    category_id: form.category_id ? Number(form.category_id) : null,
    description: form.description.trim() || null,
    purchase_price: parseNumberInput(form.purchase_price),
    selling_price: parseNumberInput(form.selling_price) || null,
    initial_stock: parseNumberInput(form.initial_stock) || null,
    minimum_stock: parseNumberInput(form.minimum_stock) || null,
  };
}

// Dirapikan saat pindah kolom agar pengguna melihat nilai yang akan disimpan.
function tidyValue(name, value) {
  if (name === "sku") {
    return value.trim().toUpperCase();
  }

  if (NUMBER_FIELDS.includes(name)) {
    const number = parseNumberInput(value);
    return number ? formatQuantity(number) : value;
  }

  return value;
}

function ProductForm({ onCancel, onSaved }) {
  const queryClient = useQueryClient();
  const { business } = useAuth();
  const formRef = useRef(null);
  const unitListId = useId();
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");

  const categoriesQuery = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: ({ signal }) => fetchCategories(signal),
  });

  const categoryOptions = [
    { value: "", label: "Tanpa kategori" },
    ...(categoriesQuery.data ?? []).map((category) => ({
      value: String(category.id),
      label: category.name,
    })),
  ];

  // Di HP, kolom yang salah bisa berada di luar layar; fokus membuatnya terlihat.
  function focusFirstError(errors) {
    const firstField = Object.keys(EMPTY_FORM).find((field) => errors[field]);

    if (firstField) {
      formRef.current?.elements.namedItem(firstField)?.focus();
    }
  }

  const createMutation = useMutation({
    mutationFn: createProduct,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      // Halaman detail langsung tampil tanpa memuat ulang dari server.
      queryClient.setQueryData(productDetailKey(result.data.id), result.data);
      onSaved(result.data, result.message);
    },
    onError: (error) => {
      const serverErrors = getFieldErrors(error);
      setFieldErrors(serverErrors);

      if (Object.keys(serverErrors).length === 0) {
        setErrorMessage(getErrorMessage(error));
      }

      focusFirstError(serverErrors);
    },
  });

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleBlur(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: tidyValue(name, value) }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const errors = validate(form);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      focusFirstError(errors);
      return;
    }

    createMutation.mutate(toPayload(form));
  }

  const unit = form.unit.trim();
  const unitPrefix = unit ? `${unit}, ` : "";
  const defaultMinimum = formatQuantity(business.default_minimum_stock);

  const numberProps = {
    inputMode: "decimal",
    autoComplete: "off",
    onChange: handleChange,
    onBlur: handleBlur,
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="max-w-2xl space-y-4"
    >
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Informasi produk</h2>

        <TextField
          label="Nama produk"
          name="name"
          value={form.name}
          onChange={handleChange}
          error={fieldErrors.name}
          maxLength={150}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="SKU"
            name="sku"
            value={form.sku}
            onChange={handleChange}
            onBlur={handleBlur}
            error={fieldErrors.sku}
            hint="Kode unik barang, mis. BRS-5."
            maxLength={50}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
          />
          <TextField
            label="Satuan"
            name="unit"
            value={form.unit}
            onChange={handleChange}
            error={fieldErrors.unit}
            hint="Pilih dari saran atau ketik sendiri."
            list={unitListId}
            maxLength={20}
            autoComplete="off"
          />
          <datalist id={unitListId}>
            {UNIT_SUGGESTIONS.map((suggestion) => (
              <option key={suggestion} value={suggestion} />
            ))}
          </datalist>
        </div>

        <SelectField
          label="Kategori"
          name="category_id"
          value={form.category_id}
          onChange={handleChange}
          error={fieldErrors.category_id}
          options={categoryOptions}
        />

        <TextareaField
          label="Deskripsi (opsional)"
          name="description"
          value={form.description}
          onChange={handleChange}
          error={fieldErrors.description}
          maxLength={1000}
          rows={3}
        />
      </section>

      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Harga</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Harga beli (Rp)"
            name="purchase_price"
            value={form.purchase_price}
            error={fieldErrors.purchase_price}
            {...numberProps}
          />
          <TextField
            label="Harga jual (Rp, opsional)"
            name="selling_price"
            value={form.selling_price}
            error={fieldErrors.selling_price}
            {...numberProps}
          />
        </div>
      </section>

      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Stok</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={`Stok awal (${unitPrefix}opsional)`}
            name="initial_stock"
            value={form.initial_stock}
            error={fieldErrors.initial_stock}
            hint="Setelah disimpan, stok hanya berubah lewat menu Stok."
            {...numberProps}
          />
          <TextField
            label={`Stok minimum (${unitPrefix}opsional)`}
            name="minimum_stock"
            value={form.minimum_stock}
            error={fieldErrors.minimum_stock}
            hint={`Batas stok hampir habis. Jika kosong, memakai default toko (${defaultMinimum}).`}
            {...numberProps}
          />
        </div>
      </section>

      <Alert type="error">{errorMessage}</Alert>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <Button
          variant="secondary"
          className="sm:w-32"
          onClick={onCancel}
          disabled={createMutation.isPending}
        >
          Batal
        </Button>
        <Button
          type="submit"
          className="sm:w-32"
          loading={createMutation.isPending}
        >
          Simpan
        </Button>
      </div>
    </form>
  );
}

export default ProductForm;