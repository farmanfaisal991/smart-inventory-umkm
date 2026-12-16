import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import {
  fetchProduct,
  PRODUCTS_QUERY_KEY,
  productDetailKey,
} from "../../api/products";
import {
  createStockMovement,
  fetchStockReasons,
  STOCK_REASONS_QUERY_KEY,
} from "../../api/stock";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import SelectField from "../../components/ui/SelectField";
import TextareaField from "../../components/ui/TextareaField";
import TextField from "../../components/ui/TextField";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { addDays, todayInTimeZone } from "../../utils/date";
import { formatQuantity, parseNumberInput } from "../../utils/format";
import { createUuid } from "../../utils/uuid";
import ProductPicker from "./ProductPicker";

const FIELD_ORDER = [
  "product_id",
  "quantity",
  "reason",
  "movement_date",
  "notes",
];

// Sama dengan batas backend: tanggal boleh mundur paling lama 30 hari.
const MAX_DAYS_BACK = 30;

const SECTION_CLASS = "space-y-4 rounded-lg border border-stone-200 p-4";
const SECTION_TITLE_CLASS = "text-sm font-medium text-stone-900";

const NOTES_PLACEHOLDER = {
  in: "Mis. retur dari Bu Sari, kemasan masih baik.",
  out: "Mis. 2 pouch bocor saat dipindahkan.",
};

function validate(form, product, type, dateRange) {
  const errors = {};

  if (!product) {
    errors.product_id = "Pilih produk terlebih dahulu.";
  } else if (!product.is_active) {
    errors.product_id = "Produk ini nonaktif. Aktifkan produk terlebih dahulu.";
  }

  const quantity = parseNumberInput(form.quantity);
  if (form.quantity.trim() === "") {
    errors.quantity = "Jumlah wajib diisi.";
  } else if (quantity === null || Number(quantity) <= 0) {
    errors.quantity = "Isi dengan angka lebih dari 0, mis. 5 atau 2,5.";
  } else if (
    type === "out" &&
    product &&
    Number(quantity) > Number(product.current_stock)
  ) {
    errors.quantity = `Melebihi stok saat ini (${formatQuantity(product.current_stock)} ${product.unit}).`;
  }

  if (!form.reason) {
    errors.reason = "Pilih alasan.";
  } else if (form.reason === "other" && !form.notes.trim()) {
    errors.notes = 'Catatan wajib diisi jika alasan "Lainnya" dipilih.';
  }

  // Format YYYY-MM-DD dapat dibandingkan langsung sebagai teks.
  if (!form.movement_date) {
    errors.movement_date = "Tanggal wajib diisi.";
  } else if (form.movement_date > dateRange.max) {
    errors.movement_date = "Tanggal tidak boleh melewati hari ini.";
  } else if (form.movement_date < dateRange.min) {
    errors.movement_date = "Tanggal paling lama 30 hari ke belakang.";
  }

  return errors;
}

// Teks bantuan kolom jumlah, mis. "Stok saat ini 4 pouch, menjadi 3 pouch setelah disimpan."
function stockHint(product, quantityText, type) {
  if (!product) {
    return "Pilih produk terlebih dahulu.";
  }

  const current = Number(product.current_stock);
  const currentText = `Stok saat ini ${formatQuantity(current)} ${product.unit}`;
  const quantity = Number(parseNumberInput(quantityText));

  if (!(quantity > 0)) {
    return `${currentText}.`;
  }

  const after = type === "out" ? current - quantity : current + quantity;

  if (after < 0) {
    return `${currentText}. Jumlah melebihi stok.`;
  }

  return `${currentText}, menjadi ${formatQuantity(after)} ${product.unit} setelah disimpan.`;
}

function productErrorMessage(error) {
  return error.response?.status === 404
    ? "Produk tidak ditemukan atau sudah diarsipkan. Pilih produk lain."
    : getErrorMessage(error);
}

function StockMovementForm({ type, initialProductId, onCancel, onSaved }) {
  const queryClient = useQueryClient();
  const { business } = useAuth();
  const formRef = useRef(null);
  const productSectionRef = useRef(null);
  const today = todayInTimeZone(business.timezone);
  const dateRange = { min: addDays(today, -MAX_DAYS_BACK), max: today };
  const [form, setForm] = useState({
    product_id: initialProductId,
    quantity: "",
    reason: "",
    movement_date: today,
    notes: "",
  });
  // Kode unik transaksi ini. Tetap sama saat Simpan diulang setelah gagal
  // (koneksi putus), sehingga server tidak mencatatnya dua kali.
  const [idempotencyKey] = useState(createUuid);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");

  const reasonsQuery = useQuery({
    queryKey: STOCK_REASONS_QUERY_KEY,
    queryFn: ({ signal }) => fetchStockReasons(signal),
    staleTime: Infinity,
  });

  // Produk terpilih selalu dimuat dari server agar stok yang tampil adalah stok terbaru.
  const productQuery = useQuery({
    queryKey: productDetailKey(form.product_id),
    queryFn: ({ signal }) => fetchProduct(form.product_id, signal),
    enabled: form.product_id !== "",
  });

  const product = productQuery.data ?? null;
  const reasonOptions = [
    {
      value: "",
      label: reasonsQuery.isPending ? "Memuat alasan..." : "Pilih alasan",
    },
    ...(reasonsQuery.data?.[type] ?? []),
  ];

  // Di HP, kolom yang salah bisa berada di luar layar; fokus membuatnya terlihat.
  function focusFirstError(errors) {
    const firstField = FIELD_ORDER.find((field) => errors[field]);

    if (firstField === "product_id") {
      productSectionRef.current?.focus();
    } else if (firstField) {
      formRef.current?.elements.namedItem(firstField)?.focus();
    }
  }

  const saveMutation = useMutation({
    mutationFn: createStockMovement,
    onSuccess: (result) => {
      // Stok di daftar dan detail produk ikut diperbarui.
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });

      const { product: saved, stock_before, stock_after } = result.data;
      onSaved(
        `${result.message} Stok ${saved.name}: ${formatQuantity(stock_before)} → ${formatQuantity(stock_after)} ${saved.unit}.`,
      );
    },
    onError: (error) => {
      const serverErrors = getFieldErrors(error);
      setFieldErrors(serverErrors);

      if (Object.keys(serverErrors).length === 0) {
        setErrorMessage(getErrorMessage(error));
      }

      focusFirstError(serverErrors);
      // Stok bisa sudah diubah pengguna lain; muat ulang agar angka terbaru tampil.
      queryClient.invalidateQueries({
        queryKey: productDetailKey(form.product_id),
      });
    },
  });

  function handleSelectProduct(selected) {
    // Data dari daftar langsung dipakai, lalu diperbarui dari server di latar belakang.
    queryClient.setQueryData(productDetailKey(selected.id), selected);
    setForm((current) => ({ ...current, product_id: String(selected.id) }));
    setFieldErrors((current) => ({
      ...current,
      product_id: undefined,
      quantity: undefined,
    }));
  }

  function handleClearProduct() {
    setForm((current) => ({ ...current, product_id: "" }));
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  // unutk Merapikan saat pindah kolom agar pengguna melihat angka yang akan disimpan.
  function handleQuantityBlur(event) {
    const number = parseNumberInput(event.target.value);

    if (number) {
      setForm((current) => ({ ...current, quantity: formatQuantity(number) }));
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    const errors = validate(form, product, type, dateRange);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      focusFirstError(errors);
      return;
    }

    saveMutation.mutate({
      type,
      product_id: product.id,
      quantity: parseNumberInput(form.quantity),
      reason: form.reason,
      movement_date: form.movement_date,
      notes: form.notes.trim() || null,
      idempotency_key: idempotencyKey,
    });
  }

  return (
    <div className="max-w-2xl space-y-4">
      {/* Di luar <form> agar Enter di kotak pencarian tidak menyimpan form. */}
      <section
        ref={productSectionRef}
        tabIndex={-1}
        className={`${SECTION_CLASS} outline-none`}
      >
        <h2 className={SECTION_TITLE_CLASS}>Produk</h2>
        <ProductPicker
          product={product}
          loading={productQuery.isLoading}
          error={
            fieldErrors.product_id ??
            (productQuery.isError
              ? productErrorMessage(productQuery.error)
              : undefined)
          }
          onSelect={handleSelectProduct}
          onClear={handleClearProduct}
        />
      </section>

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4"
      >
        <section className={SECTION_CLASS}>
          <h2 className={SECTION_TITLE_CLASS}>Rincian</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label={product ? `Jumlah (${product.unit})` : "Jumlah"}
              name="quantity"
              value={form.quantity}
              onChange={handleChange}
              onBlur={handleQuantityBlur}
              error={fieldErrors.quantity}
              hint={stockHint(product, form.quantity, type)}
              inputMode="decimal"
              autoComplete="off"
            />
            <SelectField
              label="Alasan"
              name="reason"
              value={form.reason}
              onChange={handleChange}
              error={
                fieldErrors.reason ??
                (reasonsQuery.isError
                  ? "Pilihan alasan gagal dimuat. Muat ulang halaman."
                  : undefined)
              }
              options={reasonOptions}
            />
            <TextField
              label="Tanggal"
              type="date"
              name="movement_date"
              value={form.movement_date}
              onChange={handleChange}
              error={fieldErrors.movement_date}
              hint="Boleh diisi mundur paling lama 30 hari."
              min={dateRange.min}
              max={dateRange.max}
            />
          </div>

          <TextareaField
            label={form.reason === "other" ? "Catatan" : "Catatan (opsional)"}
            name="notes"
            value={form.notes}
            onChange={handleChange}
            error={fieldErrors.notes}
            placeholder={NOTES_PLACEHOLDER[type]}
            maxLength={255}
            rows={3}
          />
        </section>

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
    </div>
  );
}

export default StockMovementForm;
