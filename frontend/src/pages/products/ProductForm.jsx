import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";
import { CATEGORIES_QUERY_KEY, fetchCategories } from "../../api/categories";
import {
  createProduct,
  PRODUCTS_QUERY_KEY,
  productDetailKey,
  updateProduct,
} from "../../api/products";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import SelectField from "../../components/ui/SelectField";
import TextareaField from "../../components/ui/TextareaField";
import TextField from "../../components/ui/TextField";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { formatQuantity, parseNumberInput } from "../../utils/format";

// Urutan kolom di layar; dipakai untuk fokus ke kolom salah yang paling atas.
const FIELD_ORDER = [
  "name",
  "sku",
  "unit",
  "category_id",
  "description",
  "purchase_price",
  "selling_price",
  "initial_stock",
  "minimum_stock",
];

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

// Angka dari API ("15000.00") ditulis dengan format Indonesia ("15.000").
function toInputNumber(value) {
  return value === null || value === undefined ? "" : formatQuantity(value);
}

// product bernilai null untuk tambah, berisi data produk untuk ubah.
function initialForm(product) {
  return {
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    unit: product?.unit ?? "",
    category_id: product?.category ? String(product.category.id) : "",
    description: product?.description ?? "",
    purchase_price: toInputNumber(product?.purchase_price),
    selling_price: toInputNumber(product?.selling_price),
    initial_stock: "",
    minimum_stock: toInputNumber(product?.minimum_stock),
    is_active: product?.is_active ?? true,
  };
}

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
// Stok awal hanya dikirim saat tambah, status aktif hanya saat ubah.
function toPayload(form, isEdit) {
  const payload = {
    name: form.name.trim(),
    sku: form.sku.trim().toUpperCase(),
    unit: form.unit.trim(),
    category_id: form.category_id ? Number(form.category_id) : null,
    description: form.description.trim() || null,
    purchase_price: parseNumberInput(form.purchase_price),
    selling_price: parseNumberInput(form.selling_price) || null,
    minimum_stock: parseNumberInput(form.minimum_stock) || null,
  };

  if (isEdit) {
    payload.is_active = form.is_active;
  } else {
    payload.initial_stock = parseNumberInput(form.initial_stock) || null;
  }

  return payload;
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

function ProductForm({ product = null, onCancel, onSaved }) {
  const isEdit = product !== null;
  const queryClient = useQueryClient();
  const { business } = useAuth();
  const formRef = useRef(null);
  const unitListId = useId();
  const [form, setForm] = useState(() => initialForm(product));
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
    const firstField = FIELD_ORDER.find((field) => errors[field]);

    if (firstField) {
      formRef.current?.elements.namedItem(firstField)?.focus();
    }
  }

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      isEdit ? updateProduct(product.id, payload) : createProduct(payload),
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
    const { name, type, value, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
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

    saveMutation.mutate(toPayload(form, isEdit));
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
            hint="Kode unik barang, mis. BRS-5. Isi dengan nomor barcode kemasan agar bisa di-scan."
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
          {/* Saat ubah, stok hanya ditampilkan: perubahan stok wajib lewat menu Stok agar tercatat. */}
          {isEdit ? (
            <div>
              <p className="text-sm font-medium text-stone-700">
                Stok saat ini
              </p>
              <p className="mt-1.5 py-2.5 text-base text-stone-900">
                {formatQuantity(product.current_stock)} {product.unit}
              </p>
              <p className="mt-1.5 text-sm text-stone-500">
                Diubah lewat menu Stok agar tercatat di riwayat.
              </p>
            </div>
          ) : (
            <TextField
              label={`Stok awal (${unitPrefix}opsional)`}
              name="initial_stock"
              value={form.initial_stock}
              error={fieldErrors.initial_stock}
              hint="Setelah disimpan, stok hanya berubah lewat menu Stok."
              {...numberProps}
            />
          )}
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

      {isEdit && (
        <section className={SECTION_CLASS}>
          <h2 className={SECTION_TITLE_CLASS}>Status</h2>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              name="is_active"
              checked={form.is_active}
              onChange={handleChange}
              className="mt-0.5 size-4 accent-stone-900"
            />
            <span className="text-sm">
              <span className="block font-medium text-stone-700">
                Produk aktif
              </span>
              <span className="mt-0.5 block text-stone-500">
                Produk nonaktif tetap tersimpan, tetapi tidak dapat dipilih pada
                transaksi baru.
              </span>
            </span>
          </label>
        </section>
      )}

      <Alert type="error">{errorMessage}</Alert>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <Button
          variant="secondary"
          className="sm:w-32"
          onClick={onCancel}
          disabled={saveMutation.isPending}
        >
          Batal
        </Button>
        <Button
          type="submit"
          className="sm:w-32"
          loading={saveMutation.isPending}
        >
          Simpan
        </Button>
      </div>
    </form>
  );
}

export default ProductForm;
