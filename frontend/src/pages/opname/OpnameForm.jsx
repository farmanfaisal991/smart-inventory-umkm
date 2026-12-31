import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { CATEGORIES_QUERY_KEY, fetchCategories } from "../../api/categories";
import {
  createOpname,
  OPNAME_LISTS_QUERY_KEY,
  opnameDetailKey,
  updateOpname,
} from "../../api/opname";
import {
  fetchProduct,
  fetchProducts,
  PRODUCTS_QUERY_KEY,
} from "../../api/products";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import SelectField from "../../components/ui/SelectField";
import TextareaField from "../../components/ui/TextareaField";
import { getErrorMessage, getFieldErrors } from "../../utils/apiErrors";
import { formatQuantity, parseNumberInput } from "../../utils/format";
import { ProductSearch } from "../stock/ProductPicker";
import OpnameAdjustments from "./OpnameAdjustments";
import OpnameItemRow from "./OpnameItemRow";
import { isSameStock, physicalDifference } from "./opnameStock";

// Sama dengan batas backend (StockOpnameRequest).
const MAX_ITEMS = 200;
// per_page maksimal API produk.
const PRODUCT_PAGE_SIZE = 100;

const SECTION_CLASS = "space-y-4 rounded-lg border border-stone-200 p-4";
const SECTION_TITLE_CLASS = "text-sm font-medium text-stone-900";
const WARNING_CLASS =
  "rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800";

// changed_from: stok sistem lama bila stoknya berubah sejak dihitung; null jika tidak.
function newItem(product) {
  return {
    product,
    system_stock: product.current_stock,
    physical_stock: "",
    reason: "",
    changed_from: null,
  };
}

// Stok yang berubah sejak dihitung diganti stok terbaru, dan stok fisiknya dikosongkan
// karena hasil hitung lama sudah tidak cocok.
function withLatestStock(item, product) {
  if (isSameStock(product.current_stock, item.system_stock)) {
    return { ...item, product };
  }

  return {
    ...item,
    product,
    system_stock: product.current_stock,
    physical_stock: "",
    changed_from: item.system_stock,
  };
}

// opname bernilai null untuk opname baru, berisi data draft untuk ubah.
function initialItems(opname) {
  return (opname?.items ?? []).map((item) =>
    withLatestStock(
      {
        product: item.product,
        system_stock: item.system_stock,
        physical_stock: formatQuantity(item.physical_stock),
        reason: item.reason ?? "",
        changed_from: null,
      },
      item.product,
    ),
  );
}

function validate(items, complete) {
  const errors = {};

  if (items.length === 0) {
    errors.items = "Tambahkan minimal satu produk.";
  }

  items.forEach((item) => {
    const field = (name) => `items.${item.product.id}.${name}`;
    const difference = physicalDifference(
      item.system_stock,
      item.physical_stock,
    );

    if (item.product.is_archived) {
      errors[field("product_id")] =
        "Produk ini sudah diarsipkan. Hapus dari daftar.";
    }

    if (item.physical_stock.trim() === "") {
      errors[field("physical_stock")] = "Isi stok fisik.";
    } else if (difference === null) {
      errors[field("physical_stock")] =
        "Isi dengan angka 0 atau lebih, mis. 12 atau 2,5.";
    } else if (complete && difference !== 0 && !item.reason.trim()) {
      errors[field("reason")] = "Alasan wajib diisi karena stok fisik berbeda.";
    }
  });

  return errors;
}

// Alasan hanya dikirim untuk produk yang stoknya berbeda.
function toPayload(items, notes) {
  return {
    notes: notes.trim() || null,
    items: items.map((item) => {
      const difference = physicalDifference(
        item.system_stock,
        item.physical_stock,
      );

      return {
        product_id: item.product.id,
        system_stock: item.system_stock,
        physical_stock: parseNumberInput(item.physical_stock),
        reason: difference === 0 ? null : item.reason.trim() || null,
      };
    }),
  };
}

// Produk yang stoknya berubah jika opname disesuaikan.
function adjustmentsOf(items) {
  return items
    .map((item) => ({
      id: item.product.id,
      product: item.product,
      system_stock: item.system_stock,
      physical_stock: parseNumberInput(item.physical_stock),
      difference: physicalDifference(item.system_stock, item.physical_stock),
    }))
    .filter((item) => item.difference !== 0);
}

// Backend menandai produk dengan urutannya (items.0.reason), sedangkan form memakai
// id produk (items.12.reason) agar error tetap menempel di baris yang benar.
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
      ["product_id", "physical_stock", "reason"].map(
        (field) => `items.${product.id}.${field}`,
      ),
    ),
    "notes",
  ];
}

function bulkNotice(foundCount, addedCount, freshCount, byCategory) {
  const scope = byCategory ? "di kategori ini" : "aktif";

  if (foundCount === 0) {
    return `Tidak ada produk ${scope}.`;
  }

  if (freshCount === 0) {
    return `Semua produk ${scope} sudah ada di daftar.`;
  }

  if (addedCount < freshCount) {
    return `${addedCount} produk ditambahkan. Satu opname paling banyak ${MAX_ITEMS} produk; sisanya dapat dihitung di opname berikutnya.`;
  }

  return `${addedCount} produk ditambahkan. Isi stok fisik setiap produk.`;
}

/**
 * Form mulai opname dan ubah draft opname.
 * Tampilan: daftar produk yang dihitung, tambah produk (sekaligus atau dicari satu per satu),
 * catatan, lalu tombol Simpan draft dan Simpan & sesuaikan stok.
 */
function OpnameForm({ opname = null, onCancel, onSaved }) {
  const isEdit = opname !== null;
  const queryClient = useQueryClient();
  const formRef = useRef(null);
  const itemsSectionRef = useRef(null);
  const [items, setItems] = useState(() => initialItems(opname));
  const [notes, setNotes] = useState(opname?.notes ?? "");
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Produk yang terakhir ditambahkan satu per satu; kolom stok fisiknya langsung difokuskan.
  const [lastAddedId, setLastAddedId] = useState(null);
  const [bulkCategory, setBulkCategory] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const categoriesQuery = useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: ({ signal }) => fetchCategories(signal),
  });

  const addedIds = items.map((item) => item.product.id);
  const differences = items.map((item) =>
    physicalDifference(item.system_stock, item.physical_stock),
  );
  const countedCount = differences.filter((value) => value !== null).length;
  const differentCount = differences.filter(
    (value) => value !== null && value !== 0,
  ).length;
  const changedCount = items.filter((item) => item.changed_from !== null).length;

  // Di HP, kolom yang salah bisa berada di luar layar; fokus membuatnya terlihat.
  function focusFirstError(errors) {
    const firstField = fieldOrder(items).find((field) => errors[field]);

    if (firstField === "items") {
      itemsSectionRef.current?.focus();
    } else if (firstField) {
      // Error produk tidak punya kolom sendiri; fokus ke kolom stok fisik di baris yang sama.
      const name = firstField.replace(/\.product_id$/, ".physical_stock");
      formRef.current?.elements.namedItem(name)?.focus();
    }
  }

  // Ditolak karena stok berubah (409): stok terbaru setiap produk diambil ulang, lalu
  // produk yang berubah ditandai untuk dihitung ulang.
  async function refreshStock(serverMessage) {
    setRefreshing(true);

    const snapshot = items;
    const results = await Promise.allSettled(
      snapshot.map((item) => fetchProduct(item.product.id)),
    );
    const latest = new Map();

    results.forEach((result, index) => {
      const { product } = snapshot[index];

      if (result.status === "fulfilled") {
        latest.set(product.id, result.value);
      } else if (result.reason.response?.status === 404) {
        // Detail produk yang diarsipkan tidak tersedia.
        latest.set(product.id, { ...product, is_archived: true });
      }
    });

    const changed = snapshot.filter((item) => {
      const product = latest.get(item.product.id);
      return product && !isSameStock(product.current_stock, item.system_stock);
    });

    setItems((current) =>
      current.map((item) => {
        const product = latest.get(item.product.id);
        return product ? withLatestStock(item, product) : item;
      }),
    );
    setRefreshing(false);

    if (changed.length > 0) {
      itemsSectionRef.current?.focus();
    } else {
      setErrorMessage(serverMessage);
    }
  }

  const saveMutation = useMutation({
    mutationFn: ({ payload }) =>
      isEdit ? updateOpname(opname.id, payload) : createOpname(payload),
    onSuccess: (result) => {
      queryClient.setQueryData(opnameDetailKey(result.data.id), result.data);
      queryClient.invalidateQueries({ queryKey: OPNAME_LISTS_QUERY_KEY });

      if (result.data.status.value === "completed") {
        queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      }

      onSaved(result.data, result.message);
    },
    onError: (error, { items: sentItems }) => {
      setConfirmOpen(false);

      const serverErrors = toFormErrors(getFieldErrors(error), sentItems);
      setFieldErrors(serverErrors);
      focusFirstError(serverErrors);

      // 409: stok berubah sejak dihitung, atau draft sudah disesuaikan di perangkat lain.
      if (error.response?.status === 409) {
        if (isEdit) {
          queryClient.invalidateQueries({
            queryKey: opnameDetailKey(opname.id),
          });
        }

        refreshStock(getErrorMessage(error));
        return;
      }

      if (Object.keys(serverErrors).length === 0) {
        setErrorMessage(getErrorMessage(error));
      }
    },
  });

  // Tombol dinonaktifkan selama menyimpan atau selama data produk sedang dimuat.
  const saving = saveMutation.isPending || refreshing || bulkLoading;

  // Dari scan, fokus tetap di kotak pencarian agar bisa langsung scan barang berikutnya.
  function handleAddItem(product, { scanned = false } = {}) {
    setNotice("");
    // Dua scan cepat untuk barang yang sama tidak membuat baris ganda.
    setItems((current) =>
      current.some((item) => item.product.id === product.id)
        ? current
        : [...current, newItem(product)],
    );
    setLastAddedId(scanned ? null : product.id);
    setFieldErrors((current) => ({ ...current, items: undefined }));
  }

  async function handleAddAll() {
    setNotice("");
    setErrorMessage("");
    setBulkLoading(true);

    try {
      const products = [];
      let page = 1;
      let lastPage = 1;

      // Berhenti setelah halaman terakhir atau jika produk sudah cukup untuk mengisi daftar.
      do {
        const params = { status: "active", per_page: PRODUCT_PAGE_SIZE, page };

        if (bulkCategory) {
          params.category_id = bulkCategory;
        }

        const result = await fetchProducts(params);
        products.push(...result.data);
        lastPage = result.meta.last_page;
        page += 1;
      } while (page <= lastPage && products.length < MAX_ITEMS + items.length);

      const fresh = products.filter(
        (product) => !addedIds.includes(product.id),
      );
      const added = fresh.slice(0, MAX_ITEMS - items.length);

      setItems((current) => {
        const currentIds = new Set(current.map((item) => item.product.id));
        const newItems = added
          .filter((product) => !currentIds.has(product.id))
          .map(newItem);

        return [...current, ...newItems].slice(0, MAX_ITEMS);
      });
      setFieldErrors((current) => ({ ...current, items: undefined }));
      setNotice(
        bulkNotice(
          products.length,
          added.length,
          fresh.length,
          Boolean(bulkCategory),
        ),
      );
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setBulkLoading(false);
    }
  }

  function handleItemChange(productId, field, value) {
    setItems((current) =>
      current.map((item) => {
        if (item.product.id !== productId) {
          return item;
        }

        // Stok fisik yang diisi lagi berarti produk sudah dihitung ulang.
        const changedFrom =
          field === "physical_stock" ? null : item.changed_from;

        return { ...item, [field]: value, changed_from: changedFrom };
      }),
    );
    setFieldErrors((current) => ({
      ...current,
      [`items.${productId}.${field}`]: undefined,
    }));
  }

  function handleRemoveItem(productId) {
    setItems((current) =>
      current.filter((item) => item.product.id !== productId),
    );
    setFieldErrors((current) => withoutItemErrors(current, productId));
  }

  function save(complete) {
    saveMutation.mutate({
      payload: { ...toPayload(items, notes), complete },
      items,
    });
  }

  // Simpan & sesuaikan stok meminta konfirmasi dulu karena stok langsung berubah.
  function handleSave(complete) {
    setErrorMessage("");
    setNotice("");

    const errors = validate(items, complete);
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

  const categoryOptions = [
    {
      value: "",
      label: categoriesQuery.isPending
        ? "Memuat kategori..."
        : "Semua produk aktif",
    },
    ...(categoriesQuery.data ?? []).map((category) => ({
      value: String(category.id),
      label: `Kategori ${category.name}`,
    })),
  ];

  return (
    <form
      ref={formRef}
      onSubmit={(event) => event.preventDefault()}
      noValidate
      className="max-w-3xl space-y-4"
    >
      <section
        ref={itemsSectionRef}
        tabIndex={-1}
        className={`${SECTION_CLASS} outline-none`}
      >
        <h2 className={SECTION_TITLE_CLASS}>
          Produk yang dihitung ({items.length})
        </h2>

        {changedCount > 0 && (
          <p className={WARNING_CLASS}>
            Stok {changedCount} produk berubah sejak dihitung. Stok sistemnya
            sudah diperbarui; hitung ulang produk yang ditandai.
          </p>
        )}

        {items.length > 0 ? (
          <ul className="divide-y divide-stone-200">
            {items.map((item) => (
              <OpnameItemRow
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
            Belum ada produk. Tambahkan semua produk sekaligus atau cari produk
            satu per satu di bawah.
          </p>
        )}

        {fieldErrors.items && (
          <p className="text-sm text-red-700">{fieldErrors.items}</p>
        )}

        {items.length > 0 && (
          <p className="border-t border-stone-200 pt-3 text-sm text-stone-500">
            Sudah diisi {countedCount} dari {items.length} produk ·{" "}
            {differentCount} berbeda
          </p>
        )}
      </section>

      <section className={SECTION_CLASS}>
        <h2 className={SECTION_TITLE_CLASS}>Tambah produk</h2>

        {items.length < MAX_ITEMS ? (
          <>
            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <SelectField
                label="Tambah sekaligus"
                name="bulk_category"
                value={bulkCategory}
                onChange={(event) => setBulkCategory(event.target.value)}
                options={categoryOptions}
              />
              <Button
                variant="secondary"
                className="sm:w-40"
                loading={bulkLoading}
                disabled={saving}
                onClick={handleAddAll}
              >
                Tambahkan
              </Button>
            </div>

            <Alert type="success">{notice}</Alert>

            <ProductSearch onSelect={handleAddItem} addedIds={addedIds} />
          </>
        ) : (
          <p className="text-sm text-stone-500">
            Satu opname berisi paling banyak {MAX_ITEMS} produk.
          </p>
        )}
      </section>

      <section className={SECTION_CLASS}>
        <TextareaField
          label="Catatan (opsional)"
          name="notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          error={fieldErrors.notes}
          placeholder="Mis. hitung rak depan dan gudang belakang."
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
          disabled={saving}
        >
          Batal
        </Button>
        <Button
          variant="secondary"
          className="sm:w-36"
          loading={saveMutation.isPending && !confirmOpen}
          disabled={saving}
          onClick={() => handleSave(false)}
        >
          Simpan draft
        </Button>
        <Button
          className="col-span-2 sm:w-56"
          disabled={saving}
          onClick={() => handleSave(true)}
        >
          Simpan &amp; sesuaikan stok
        </Button>
      </div>

      <Modal
        open={confirmOpen}
        title="Simpan dan sesuaikan stok"
        onClose={() => setConfirmOpen(false)}
      >
        <div className="space-y-4">
          <OpnameAdjustments items={adjustmentsOf(items)} />
          <p className="text-sm text-stone-500">
            Perubahan dicatat di Riwayat Stok sebagai penyesuaian. Setelah
            disesuaikan, opname tidak dapat diubah atau dihapus.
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
              Sesuaikan stok
            </Button>
          </div>
        </div>
      </Modal>
    </form>
  );
}

export default OpnameForm;
