import { SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";
import SearchField from "../../components/ui/SearchField";
import SelectField from "../../components/ui/SelectField";

const STOCK_STATUS_OPTIONS = [
  { value: "", label: "Semua stok" },
  { value: "available", label: "Aman" },
  { value: "low", label: "Hampir habis" },
  { value: "out", label: "Habis" },
];

const STATUS_OPTIONS = [
  { value: "", label: "Aktif dan nonaktif" },
  { value: "active", label: "Aktif" },
  { value: "inactive", label: "Nonaktif" },
  { value: "archived", label: "Diarsipkan" },
];

const SORT_OPTIONS = [
  { value: "", label: "Nama (A-Z)" },
  { value: "-name", label: "Nama (Z-A)" },
  { value: "current_stock", label: "Stok paling sedikit" },
  { value: "-current_stock", label: "Stok paling banyak" },
  { value: "selling_price", label: "Harga jual termurah" },
  { value: "-selling_price", label: "Harga jual termahal" },
  { value: "-created_at", label: "Terbaru ditambahkan" },
];

// Hanya untuk role yang boleh melihat harga beli (sama dengan aturan backend).
const COST_SORT_OPTIONS = [
  { value: "purchase_price", label: "Harga beli termurah" },
  { value: "-purchase_price", label: "Harga beli termahal" },
];

const TOGGLE_BUTTON_CLASS = [
  "inline-flex shrink-0 items-center gap-1.5 rounded-md border border-stone-300",
  "px-3 text-sm font-medium text-stone-800 transition-colors",
  "hover:bg-stone-200/70 md:hidden",
].join(" ");

/**
 * Bagian atas halaman Produk: kotak pencarian, tombol Filter (khusus HP),
 * panel filter (kategori, status stok, status produk, urutan), dan tombol Atur ulang.
 */
function ProductFilters({ filters, categories, showCost, onChange, onReset }) {
  const panelId = useId();
  const [panelOpen, setPanelOpen] = useState(false);
  // Diganti saat Atur ulang agar kotak pencarian dibuat ulang dan pencarian tertunda batal.
  const [searchKey, setSearchKey] = useState(0);

  const categoryOptions = [
    { value: "", label: "Semua kategori" },
    ...categories.map((category) => ({
      value: String(category.id),
      label: category.name,
    })),
  ];
  const sortOptions = showCost
    ? [...SORT_OPTIONS, ...COST_SORT_OPTIONS]
    : SORT_OPTIONS;
  const activeFilterCount = ["category_id", "stock_status", "status", "sort"]
    .map((key) => filters[key])
    .filter(Boolean).length;
  const canReset = filters.search !== "" || activeFilterCount > 0;

  function handleSelectChange(event) {
    onChange({ [event.target.name]: event.target.value });
  }

  function handleReset() {
    setSearchKey((key) => key + 1);
    onReset();
  }

  return (
    <div className="mb-4 space-y-3">
      {/* Baris atas: kotak pencarian dan tombol Filter */}
      <div className="flex gap-2">
        {/* Kotak pencarian nama/SKU */}
        <SearchField
          key={searchKey}
          value={filters.search}
          onSearch={(search) => onChange({ search })}
          placeholder="Cari nama atau SKU"
          label="Cari produk"
          className="flex-1"
        />

        {/* Tombol buka-tutup panel filter; hanya tampil di HP */}
        <button
          type="button"
          onClick={() => setPanelOpen((open) => !open)}
          aria-expanded={panelOpen}
          aria-controls={panelId}
          className={TOGGLE_BUTTON_CLASS}
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filter
          {activeFilterCount > 0 && ` (${activeFilterCount})`}
        </button>
      </div>

      {/*
        Panel filter: kategori, status stok, status produk, dan urutan.
        HP: buka-tutup lewat tombol Filter; layar md ke atas: selalu tampil.
      */}
      <div
        id={panelId}
        className={`${panelOpen ? "grid" : "hidden"} gap-3 sm:grid-cols-2 md:grid md:grid-cols-4`}
      >
        <SelectField
          label="Kategori"
          name="category_id"
          value={filters.category_id}
          onChange={handleSelectChange}
          options={categoryOptions}
        />
        <SelectField
          label="Status stok"
          name="stock_status"
          value={filters.stock_status}
          onChange={handleSelectChange}
          options={STOCK_STATUS_OPTIONS}
        />
        <SelectField
          label="Status produk"
          name="status"
          value={filters.status}
          onChange={handleSelectChange}
          options={STATUS_OPTIONS}
        />
        <SelectField
          label="Urutkan"
          name="sort"
          value={filters.sort}
          onChange={handleSelectChange}
          options={sortOptions}
        />
      </div>

      {/* Tombol Atur ulang; tampil jika ada pencarian atau filter aktif */}
      {canReset && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleReset}
            className="text-sm font-medium text-stone-600 underline-offset-2 hover:underline"
          >
            Atur ulang
          </button>
        </div>
      )}
    </div>
  );
}

export default ProductFilters;
