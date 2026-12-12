import { Search, SlidersHorizontal } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import SelectField from "../../components/ui/SelectField";

// Jeda setelah ketikan terakhir sebelum pencarian dikirim ke server.
const SEARCH_DELAY_MS = 400;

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

const SEARCH_INPUT_CLASS = [
  "block w-full rounded-md border border-stone-300 bg-white py-2.5 pr-3 pl-9",
  "text-base text-stone-900 outline-none transition-colors",
  "placeholder:text-stone-400 focus:border-stone-900 focus:ring-1 focus:ring-stone-900",
].join(" ");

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
  const [search, setSearch] = useState(filters.search);
  const [panelOpen, setPanelOpen] = useState(false);
  const searchTimer = useRef(null);

  // Batalkan pencarian yang tertunda saat halaman ditinggalkan.
  useEffect(() => () => clearTimeout(searchTimer.current), []);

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
  const canReset = search !== "" || activeFilterCount > 0;

  function handleSearchChange(event) {
    const value = event.target.value;
    setSearch(value);

    // Kirim setelah pengguna berhenti mengetik, bukan di setiap huruf.
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      onChange({ search: value.trim() });
    }, SEARCH_DELAY_MS);
  }

  function handleSelectChange(event) {
    onChange({ [event.target.name]: event.target.value });
  }

  function handleReset() {
    clearTimeout(searchTimer.current);
    setSearch("");
    onReset();
  }

  return (
    <div className="mb-4 space-y-3">
      {/* Baris atas: kotak pencarian dan tombol Filter */}
      <div className="flex gap-2">
        {/* Kotak pencarian nama/SKU dengan ikon kaca pembesar */}
        <div className="relative flex-1">
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-400"
          />
          <input
            type="search"
            value={search}
            onChange={handleSearchChange}
            placeholder="Cari nama atau SKU"
            aria-label="Cari produk"
            autoComplete="off"
            enterKeyHint="search"
            className={SEARCH_INPUT_CLASS}
          />
        </div>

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
