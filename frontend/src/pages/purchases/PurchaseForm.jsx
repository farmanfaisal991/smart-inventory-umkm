import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { PRODUCTS_QUERY_KEY } from "../../api/products";
import {
  createPurchase,
  PURCHASE_LISTS_QUERY_KEY,
  purchaseDetailKey,
  updatePurchase,
} from "../../api/purchases";
import { fetchSuppliers, supplierListKey } from "../../api/suppliers";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import SelectField from "../../components/ui/SelectField";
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
import { ProductSearch } from "../stock/ProductPicker";
import PurchaseItemRow from "./PurchaseItemRow";
import PurchaseStockEffects from "./PurchaseStockEffects";

// Sama dengan batas backend (PurchaseOrderRequest).
const MAX_DAYS_BACK = 30;
const MAX_ITEMS = 100;

// Pilihan supplier urut nama; 100 = per_page maksimal API, cukup untuk toko kecil.
const SUPPLIER_PARAMS = { per_page: 100 };

const SECTION_CLASS = "space-y-4 rounded-lg border border-stone-200 p-4";
const SECTION_TITLE_CLASS = "text-sm font-medium text-stone-900";

// purchase bernilai null untuk tambah, berisi data draft untuk ubah.
function initialForm(purchase, today) {
  return {
    supplier_id: purchase?.supplier ? String(purchase.supplier.id) : "",
    purchase_date: purchase?.purchase_date ?? today,
    notes: purchase?.notes ?? "",
    items: (purchase?.items ?? []).map((item) => ({
      product: item.product,
      quantity: formatQuantity(item.quantity),
      unit_price: formatQuantity(item.unit_price),
    })),
  };
}

// "Tanpa supplier", supplier aktif, lalu supplier draft ini jika tidak ada di daftar
// (mis. sudah diarsipkan) agar pilihan lama tetap terlihat.
function supplierOptions(suppliers, currentSupplier, loading) {
  const options = suppliers.map((supplier) => ({
    value: String(supplier.id),
    label: supplier.name,
  }));

  if (
    currentSupplier &&
    !suppliers.some((supplier) => supplier.id === currentSupplier.id)
  ) {
    options.push({
      value: String(currentSupplier.id),
      label: currentSupplier.is_archived
        ? `${currentSupplier.name} (diarsipkan)`
        : currentSupplier.name,
    });
  }

  return [
    { value: "", label: loading ? "Memuat supplier..." : "Tanpa supplier" },
    ...options,
  ];
}

function validate(form, dateRange, archivedSupplierId) {
  const errors = {};

  if (archivedSupplierId && form.supplier_id === archivedSupplierId) {
    errors.supplier_id =
      "Supplier ini sudah diarsipkan. Pilih supplier lain atau Tanpa supplier.";
  }

  // Format YYYY-MM-DD dapat dibandingkan langsung sebagai teks.
  if (!form.purchase_date) {
    errors.purchase_date = "Tanggal pembelian wajib diisi.";
  } else if (form.purchase_date > dateRange.max) {
    errors.purchase_date = "Tanggal pembelian tidak boleh melewati hari ini.";
  } else if (form.purchase_date < dateRange.min) {
    errors.purchase_date = "Tanggal pembelian paling lama 30 hari ke belakang.";
  }

  if (form.items.length === 0) {
    errors.items = "Tambahkan minimal satu barang.";
  }

  form.items.forEach(({ product, quantity, unit_price: unitPrice }) => {
    const field = (name) => `items.${product.id}.${name}`;
    const quantityValue = parseNumberInput(quantity);

    if (product.is_archived) {
      errors[field("product_id")] =
        "Produk ini sudah diarsipkan. Hapus dari daftar barang.";
    }

    if (quantity.trim() === "") {
      errors[field("quantity")] = "Jumlah wajib diisi.";
    } else if (quantityValue === null || Number(quantityValue) <= 0) {
      errors[field("quantity")] =
        "Isi dengan angka lebih dari 0, mis. 5 atau 2,5.";
    }

    if (unitPrice.trim() === "") {
      errors[field("unit_price")] = "Harga wajib diisi.";
    } else if (parseNumberInput(unitPrice) === null) {
      errors[field("unit_price")] = "Isi dengan angka, mis. 70.000.";
    }
  });

  return errors;
}

// Supplier kosong dikirim null; jumlah dan harga dikirim sebagai teks angka, mis. "2.5".
function toPayload(form) {
  return {
    supplier_id: form.supplier_id ? Number(form.supplier_id) : null,
    purchase_date: form.purchase_date,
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
    "supplier_id",
    "purchase_date",
    "items",
    ...items.flatMap(({ product }) =>
      ["product_id", "quantity", "unit_price"].map(
        (field) => `items.${product.id}.${field}`,
      ),
    ),
    "notes",
  ];
}

/**
 * Form tambah pembelian dan ubah draft pembelian.
 * Tampilan: supplier dan tanggal, daftar barang dan total, pencarian produk untuk menambah
 * barang, catatan, lalu tombol Simpan draft dan Simpan & selesaikan.
 */
function PurchaseForm({ purchase = null, onCancel, onSaved }) {
  const isEdit = purchase !== null;
  const queryClient = useQueryClient();
  const { business } = useAuth();
  const formRef = useRef(null);
  const itemsSectionRef = useRef(null);
  const today = todayInTimeZone(business.timezone);
  const dateRange = { min: addDays(today, -MAX_DAYS_BACK), max: today };
  const [form, setForm] = useState(() => initialForm(purchase, today));
  // Kode unik pembelian baru. Tetap sama saat Simpan diulang setelah gagal (mis. koneksi
  // putus), sehingga server tidak membuat pembelian yang sama dua kali.
  const [idempotencyKey] = useState(createUuid);
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Barang yang terakhir ditambahkan; kolom jumlahnya langsung difokuskan.
  const [lastAddedId, setLastAddedId] = useState(null);

  const suppliersQuery = useQuery({
    queryKey: supplierListKey(SUPPLIER_PARAMS),
    queryFn: ({ signal }) => fetchSuppliers(SUPPLIER_PARAMS, signal),
  });

  const archivedSupplierId = purchase?.supplier?.is_archived
    ? String(purchase.supplier.id)
    : null;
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
    } else if (firstField) {
      // Error produk tidak punya kolom sendiri; fokus ke kolom jumlah di baris yang sama.
      const name = firstField.replace(/\.product_id$/, ".quantity");
      formRef.current?.elements.namedItem(name)?.focus();
    }
  }

  const saveMutation = useMutation({
    mutationFn: ({ payload }) =>
      isEdit
        ? updatePurchase(purchase.id, payload)
        : createPurchase({ ...payload, idempotency_key: idempotencyKey }),
    onSuccess: (result) => {
      queryClient.setQueryData(purchaseDetailKey(result.data.id), result.data);
      queryClient.invalidateQueries({ queryKey: PURCHASE_LISTS_QUERY_KEY });

      // Pembelian yang selesai mengubah stok dan harga beli produk.
      if (result.data.status.value === "completed") {
        queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      }

      onSaved(result.data, result.message);
    },
    onError: (error, { items }) => {
      setConfirmOpen(false);

      const serverErrors = toFormErrors(getFieldErrors(error), items);
      setFieldErrors(serverErrors);

      if (Object.keys(serverErrors).length === 0) {
        setErrorMessage(getErrorMessage(error));
      }

      focusFirstError(serverErrors);

      // 409: draft sudah diselesaikan atau dibatalkan pengguna lain; muat ulang statusnya.
      if (isEdit && error.response?.status === 409) {
        queryClient.invalidateQueries({
          queryKey: purchaseDetailKey(purchase.id),
        });
      }
    },
  });

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  // Dipilih dari daftar: jumlah dikosongkan dan kolomnya langsung difokuskan.
  // Dari scan: jumlah 1 dan fokus tetap di kotak pencarian agar bisa scan barang berikutnya;
  // barang yang di-scan lagi jumlahnya ditambah 1.
  function handleAddItem(product, { scanned = false } = {}) {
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
            quantity: scanned ? "1" : "",
            // Harga awal = harga beli produk saat ini; bisa diubah sesuai nota.
            unit_price: product.purchase_price
              ? formatQuantity(product.purchase_price)
              : "",
          },
        ],
      };
    });
    setLastAddedId(scanned ? null : product.id);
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

  function save(complete) {
    saveMutation.mutate({
      payload: { ...toPayload(form), complete },
      items: form.items,
    });
  }

  // Simpan & selesaikan meminta konfirmasi dulu karena stok langsung bertambah.
  function handleSave(complete) {
    setErrorMessage("");

    const errors = validate(form, dateRange, archivedSupplierId);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      focusFirstError(errors);
      return;
    }

    if (complete) {
      setConfirmOpen(true);
    } else {
      save(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => event.preventDefault()}
      noValidate
      className="max-w-3xl space-y-4"
    >
      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Supplier dan tanggal</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Supplier (opsional)"
            name="supplier_id"
            value={form.supplier_id}
            onChange={handleChange}
            error={
              fieldErrors.supplier_id ??
              (suppliersQuery.isError
                ? "Daftar supplier gagal dimuat. Muat ulang halaman."
                : undefined)
            }
            options={supplierOptions(
              suppliersQuery.data?.data ?? [],
              purchase?.supplier,
              suppliersQuery.isPending,
            )}
          />
          <TextField
            label="Tanggal pembelian"
            type="date"
            name="purchase_date"
            value={form.purchase_date}
            onChange={handleChange}
            error={fieldErrors.purchase_date}
            hint="Tanggal barang diterima, paling lama 30 hari ke belakang."
            min={dateRange.min}
            max={dateRange.max}
          />
        </div>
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
              <PurchaseItemRow
                key={item.product.id}
                item={item}
                errors={fieldErrors}
                autoFocus={item.product.id === lastAddedId}
                onChange={handleItemChange}
                onRemove={handleRemoveItem}
              />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone-500">
            Belum ada barang. Cari produk di bawah, lalu pilih untuk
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

      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Tambah barang</h2>

        {form.items.length < MAX_ITEMS ? (
          <ProductSearch
            onSelect={handleAddItem}
            addedIds={addedIds}
            repeatable
          />
        ) : (
          <p className="text-sm text-stone-500">
            Satu pembelian berisi paling banyak 100 barang.
          </p>
        )}
      </section>

      <section className={SECTION_CLASS}>
        <TextareaField
          label="Catatan (opsional)"
          name="notes"
          value={form.notes}
          onChange={handleChange}
          error={fieldErrors.notes}
          placeholder="Mis. nomor nota supplier atau cara pembayaran."
          maxLength={1000}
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
          variant="secondary"
          className="sm:w-36"
          loading={saveMutation.isPending && !confirmOpen}
          disabled={saveMutation.isPending}
          onClick={() => handleSave(false)}
        >
          Simpan draft
        </Button>
        <Button
          className="col-span-2 sm:w-48"
          disabled={saveMutation.isPending}
          onClick={() => handleSave(true)}
        >
          Simpan &amp; selesaikan
        </Button>
      </div>

      <Modal
        open={confirmOpen}
        title="Simpan dan selesaikan pembelian"
        onClose={() => setConfirmOpen(false)}
      >
        <div className="space-y-4">
          <p className="text-sm text-stone-700">
            Stok barang berikut akan bertambah:
          </p>
          <PurchaseStockEffects
            items={form.items.map((item) => ({
              id: item.product.id,
              product: item.product,
              quantity: parseNumberInput(item.quantity),
            }))}
            sign="+"
          />
          <p className="text-sm text-stone-500">
            Harga beli produk ikut diperbarui mengikuti harga di pembelian ini.
            Setelah diselesaikan, pembelian tidak dapat diubah.
          </p>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => setConfirmOpen(false)}
              disabled={saveMutation.isPending}
            >
              Kembali
            </Button>
            <Button loading={saveMutation.isPending} onClick={() => save(true)}>
              Selesaikan
            </Button>
          </div>
        </div>
      </Modal>
    </form>
  );
}

export default PurchaseForm;
