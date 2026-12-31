import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { CUSTOMERS_QUERY_KEY } from "../../api/customers";
import { PRODUCTS_QUERY_KEY } from "../../api/products";
import {
  createSale,
  SALE_LISTS_QUERY_KEY,
  saleDetailKey,
} from "../../api/sales";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import TextareaField from "../../components/ui/TextareaField";
import TextField from "../../components/ui/TextField";
import useAuth from "../../hooks/useAuth";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { addDays, todayInTimeZone } from "../../utils/date";
import {
  formatQuantity,
  incrementQuantity,
  parseNumberInput,
} from "../../utils/format";
import { formatCents, lineTotalCents } from "../../utils/money";
import { createUuid } from "../../utils/uuid";
import CustomerPicker from "../customers/CustomerPicker";
import { remainingLimit } from "../customers/customerText";
import { ProductSearch } from "../stock/ProductPicker";
import SaleItemRow from "./SaleItemRow";

// Sama dengan batas backend (SaleRequest).
const MAX_DAYS_BACK = 30;
const MAX_ITEMS = 100;

const SECTION_CLASS = "space-y-4 rounded-lg border border-stone-200 p-4";
const SECTION_TITLE_CLASS = "text-sm font-medium text-stone-900";

const PAYMENT_OPTIONS = [
  { value: "paid", label: "Lunas", hint: "Dibayar sekarang (tunai atau transfer)." },
  { value: "kasbon", label: "Kasbon", hint: "Dibayar nanti, dicatat sebagai utang pelanggan." },
];

// totalCents: total nota dalam sen, untuk memeriksa sisa batas kasbon pelanggan.
function validate(form, dateRange, totalCents) {
  const errors = {};

  if (form.items.length === 0) {
    errors.items = "Tambahkan minimal satu barang.";
  }

  form.items.forEach(({ product, quantity, unit_price: unitPrice }) => {
    const field = (name) => `items.${product.id}.${name}`;
    const quantityValue = parseNumberInput(quantity);
    const stock = Number(product.current_stock);

    if (quantity.trim() === "") {
      errors[field("quantity")] = "Jumlah wajib diisi.";
    } else if (quantityValue === null || Number(quantityValue) <= 0) {
      errors[field("quantity")] =
        "Isi dengan angka lebih dari 0, mis. 5 atau 2,5.";
    } else if (Number(quantityValue) > stock) {
      // Stok dicek ulang backend saat menyimpan; angka ini dari saat produk ditambahkan.
      errors[field("quantity")] =
        `Stok tidak mencukupi. Sisa ${formatQuantity(stock)} ${product.unit}.`;
    }

    // Harga 0 diperbolehkan, mis. barang bonus.
    if (unitPrice.trim() === "") {
      errors[field("unit_price")] = "Harga jual wajib diisi.";
    } else if (parseNumberInput(unitPrice) === null) {
      errors[field("unit_price")] = "Isi dengan angka, mis. 75.000.";
    }
  });

  // Format YYYY-MM-DD dapat dibandingkan langsung sebagai teks.
  if (!form.sale_date) {
    errors.sale_date = "Tanggal penjualan wajib diisi.";
  } else if (form.sale_date > dateRange.max) {
    errors.sale_date = "Tanggal penjualan tidak boleh melewati hari ini.";
  } else if (form.sale_date < dateRange.min) {
    errors.sale_date = "Tanggal penjualan paling lama 30 hari ke belakang.";
  }

  // Batas kasbon diperiksa ulang server; angka sisa batas di sini dari saat pelanggan dipilih.
  if (form.payment_method === "kasbon") {
    const available = form.customer ? remainingLimit(form.customer) : null;

    if (!form.customer) {
      errors.customer_id = "Pilih pelanggan untuk penjualan kasbon.";
    } else if (available !== null && totalCents > BigInt(Math.round(available * 100))) {
      errors.customer_id = `Melebihi batas kasbon ${form.customer.name}. Sisa batas ${formatCents(BigInt(Math.round(available * 100)))}.`;
    }
  }

  return errors;
}

// Kolom opsional yang kosong dikirim null; jumlah dan harga dikirim sebagai teks angka,
// mis. "2.5". Nota kasbon memakai nama pelanggan, jadi nama pembeli tidak dikirim.
function toPayload(form) {
  const kasbon = form.payment_method === "kasbon";

  return {
    sale_date: form.sale_date,
    customer_name: kasbon ? null : form.customer_name.trim() || null,
    payment_method: form.payment_method,
    customer_id: kasbon ? form.customer?.id : null,
    notes: form.notes.trim() || null,
    items: form.items.map((item) => ({
      product_id: item.product.id,
      quantity: parseNumberInput(item.quantity),
      unit_price: parseNumberInput(item.unit_price),
    })),
  };
}

// Backend menandai barang dengan urutannya (items.0.quantity), sedangkan form memakai
// id produk (items.12.quantity) agar error tetap menempel di baris yang benar.
function toFormErrors(serverErrors, items) {
  return Object.fromEntries(
    Object.entries(serverErrors).map(([key, message]) => {
      const match = key.match(/^items\.(\d+)\.(\w+)$/);

      if (!match) {
        return [key, message];
      }

      const item = items[Number(match[1])];
      return [item ? `items.${item.product.id}.${match[2]}` : "items", message];
    }),
  );
}

// Menghapus error milik satu baris barang, mis. saat barisnya dihapus.
function withoutItemErrors(errors, productId) {
  const prefix = `items.${productId}.`;

  return Object.fromEntries(
    Object.entries(errors).filter(([key]) => !key.startsWith(prefix)),
  );
}

// Urutan kolom di layar; dipakai untuk fokus ke kolom salah yang paling atas.
function fieldOrder(items) {
  return [
    "items",
    ...items.flatMap(({ product }) =>
      ["product_id", "quantity", "unit_price"].map(
        (field) => `items.${product.id}.${field}`,
      ),
    ),
    "customer_id",
    "customer_name",
    "sale_date",
    "notes",
  ];
}

/**
 * Form catat penjualan (nota baru).
 * Tampilan: pencarian produk, daftar barang dan total, rincian nota (cara bayar, pelanggan
 * untuk kasbon atau nama pembeli, tanggal, catatan), lalu tombol Simpan penjualan. Tidak ada
 * dialog konfirmasi; nota yang keliru dibatalkan dari halaman detail.
 * initialCustomer: pelanggan dari halaman Pelanggan; cara bayar langsung Kasbon.
 */
function SaleForm({ initialCustomer = null, onCancel, onSaved }) {
  const queryClient = useQueryClient();
  const { business, can } = useAuth();
  const formRef = useRef(null);
  const itemsSectionRef = useRef(null);
  const detailsSectionRef = useRef(null);
  const today = todayInTimeZone(business.timezone);
  const dateRange = { min: addDays(today, -MAX_DAYS_BACK), max: today };
  const [form, setForm] = useState({
    customer_name: "",
    sale_date: today,
    notes: "",
    payment_method: initialCustomer ? "kasbon" : "paid",
    customer: initialCustomer,
    items: [],
  });
  // Kode unik nota ini. Tetap sama saat Simpan diulang setelah gagal (mis. koneksi putus),
  // sehingga server tidak mencatat penjualan yang sama dua kali.
  const [idempotencyKey] = useState(createUuid);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");

  const addedIds = form.items.map((item) => item.product.id);
  const total = form.items.reduce(
    (sum, item) => sum + (lineTotalCents(item.quantity, item.unit_price) ?? 0n),
    0n,
  );

  // Di HP, kolom yang salah bisa berada di luar layar; fokus membuatnya terlihat.
  function focusFirstError(errors) {
    const firstField = fieldOrder(form.items).find((field) => errors[field]);

    if (firstField === "items") {
      itemsSectionRef.current?.focus();
    } else if (firstField === "customer_id") {
      detailsSectionRef.current?.focus();
    } else if (firstField) {
      // Error produk tidak punya kolom sendiri; fokus ke kolom jumlah di baris yang sama.
      const name = firstField.replace(/\.product_id$/, ".quantity");
      formRef.current?.elements.namedItem(name)?.focus();
    }
  }

  const saveMutation = useMutation({
    mutationFn: ({ payload }) =>
      createSale({ ...payload, idempotency_key: idempotencyKey }),
    onSuccess: (result) => {
      queryClient.setQueryData(saleDetailKey(result.data.id), result.data);
      queryClient.invalidateQueries({ queryKey: SALE_LISTS_QUERY_KEY });
      // Stok produk di daftar dan detail produk ikut berkurang.
      queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      // Sisa kasbon pelanggan bertambah.
      queryClient.invalidateQueries({ queryKey: CUSTOMERS_QUERY_KEY });
      onSaved(result.data, result.message);
    },
    onError: (error, { items }) => {
      const serverErrors = toFormErrors(getFieldErrors(error), items);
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
    setFieldErrors((current) => ({
      ...current,
      [name]: undefined,
      ...(name === "payment_method" ? { customer_id: undefined } : {}),
    }));
  }

  function handleCustomerChange(customer) {
    setForm((current) => ({ ...current, customer }));
    setFieldErrors((current) => ({ ...current, customer_id: undefined }));
  }

  // Barang yang sudah ada di nota hanya bisa ditambahkan lagi lewat scan; jumlahnya ditambah 1.
  function handleAddItem(product) {
    setForm((current) => {
      if (current.items.some((item) => item.product.id === product.id)) {
        return {
          ...current,
          items: current.items.map((item) =>
            item.product.id === product.id
              ? { ...item, quantity: incrementQuantity(item.quantity) }
              : item,
          ),
        };
      }

      return {
        ...current,
        items: [
          ...current.items,
          {
            product,
            quantity: "1",
            // Harga awal = harga jual produk; boleh diubah (mis. diskon) tanpa mengubah
            // harga di data produk.
            unit_price: product.selling_price
              ? formatQuantity(product.selling_price)
              : "",
          },
        ],
      };
    });
    setFieldErrors((current) => ({ ...current, items: undefined }));
  }

  function handleItemChange(productId, field, value) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.product.id === productId ? { ...item, [field]: value } : item,
      ),
    }));
    setFieldErrors((current) => ({
      ...current,
      [`items.${productId}.${field}`]: undefined,
    }));
  }

  function handleRemoveItem(productId) {
    setForm((current) => ({
      ...current,
      items: current.items.filter((item) => item.product.id !== productId),
    }));
    setFieldErrors((current) => withoutItemErrors(current, productId));
  }

  function handleSave() {
    setErrorMessage("");

    const errors = validate(form, dateRange, total);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      focusFirstError(errors);
      return;
    }

    saveMutation.mutate({ payload: toPayload(form), items: form.items });
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => event.preventDefault()}
      noValidate
      className="max-w-3xl space-y-4"
    >
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Tambah barang</h2>

        {form.items.length < MAX_ITEMS ? (
          <ProductSearch
            onSelect={handleAddItem}
            addedIds={addedIds}
            requireStock
            repeatable
          />
        ) : (
          <p className="text-sm text-stone-500">
            Satu nota berisi paling banyak 100 barang.
          </p>
        )}
      </section>

      <section
        ref={itemsSectionRef}
        tabIndex={-1}
        className={`${SECTION_CLASS} outline-none`}
      >
        <h2 className={SECTION_TITLE_CLASS}>Barang ({form.items.length})</h2>

        {form.items.length > 0 ? (
          <ul className="divide-y divide-stone-200">
            {form.items.map((item) => (
              <SaleItemRow
                key={item.product.id}
                item={item}
                errors={fieldErrors}
                onChange={handleItemChange}
                onRemove={handleRemoveItem}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-500">
            Belum ada barang. Cari produk di atas, lalu pilih untuk
            menambahkannya.
          </p>
        )}

        {fieldErrors.items && (
          <p className="text-sm text-red-700">{fieldErrors.items}</p>
        )}

        <div className="flex items-baseline justify-between gap-3 border-t border-stone-200 pt-3">
          <p className="text-sm text-stone-500">Total</p>
          <p className="text-lg font-semibold tracking-tight text-stone-900">
            {formatCents(total)}
          </p>
        </div>
      </section>

      <section
        ref={detailsSectionRef}
        tabIndex={-1}
        className={`${SECTION_CLASS} outline-none`}
      >
        <h2 className={SECTION_TITLE_CLASS}>Rincian nota</h2>

        {/* Kasbon perlu memilih pelanggan, jadi hanya untuk pengguna yang boleh melihat pelanggan. */}
        {can("customers.view") && (
          <fieldset>
            <legend className="text-sm font-medium text-stone-700">
              Cara bayar
            </legend>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {PAYMENT_OPTIONS.map((option) => {
                const selected = form.payment_method === option.value;

                return (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-start gap-2 rounded-xl border p-3 text-sm transition-colors ${
                      selected
                        ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
                        : "border-stone-300 bg-white hover:bg-stone-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment_method"
                      value={option.value}
                      checked={selected}
                      onChange={handleChange}
                      className="mt-0.5 accent-blue-600"
                    />
                    <span>
                      <span className="block font-medium text-stone-900">
                        {option.label}
                      </span>
                      <span className="block text-xs text-stone-500">
                        {option.hint}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}

        {form.payment_method === "kasbon" && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-stone-700">
              Pelanggan
            </p>
            <CustomerPicker
              customer={form.customer}
              onSelect={handleCustomerChange}
              onClear={() => handleCustomerChange(null)}
              error={fieldErrors.customer_id}
            />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {form.payment_method === "paid" && (
            <TextField
              label="Nama pembeli (opsional)"
              name="customer_name"
              value={form.customer_name}
              onChange={handleChange}
              error={fieldErrors.customer_name}
              hint="Kosongkan untuk pembeli umum."
              placeholder="Mis. Bu Sari"
              maxLength={100}
              autoComplete="off"
            />
          )}
          <TextField
            label="Tanggal penjualan"
            type="date"
            name="sale_date"
            value={form.sale_date}
            onChange={handleChange}
            error={fieldErrors.sale_date}
            hint="Paling lama 30 hari ke belakang."
            min={dateRange.min}
            max={dateRange.max}
          />
        </div>

        <TextareaField
          label="Catatan (opsional)"
          name="notes"
          value={form.notes}
          onChange={handleChange}
          error={fieldErrors.notes}
          placeholder="Mis. bayar tunai atau diantar sore hari."
          maxLength={255}
          rows={3}
        />
      </section>

      <Alert type="error">{errorMessage}</Alert>

      {/* Tombol bertipe button: Enter di kolom isian tidak langsung menyimpan. */}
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
          className="sm:w-48"
          loading={saveMutation.isPending}
          onClick={handleSave}
        >
          Simpan penjualan
        </Button>
      </div>
    </form>
  );
}

export default SaleForm;
