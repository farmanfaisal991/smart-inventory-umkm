import { SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";
import SearchField from "../../components/ui/SearchField";
import SelectField from "../../components/ui/SelectField";
import TextField from "../../components/ui/TextField";

// Label sama dengan MovementType di backend.
const TYPE_OPTIONS = [
  { value: "", label: "Semua jenis" },
  { value: "initial", label: "Stok awal" },
  { value: "in", label: "Stok masuk" },
  { value: "out", label: "Stok keluar" },
  { value: "purchase", label: "Pembelian" },
  { value: "sale", label: "Penjualan" },
  { value: "adjustment", label: "Penyesuaian" },
  { value: "reversal", label: "Pembalikan" },
];

const TOGGLE_BUTTON_CLASS = [
  "inline-flex shrink-0 items-center gap-1.5 rounded-md border border-stone-300",
  "px-3 text-sm font-medium text-stone-800 transition-colors",
  "hover:bg-stone-200/70 md:hidden",
].join(" ");

/**
 * Pencarian produk, panel filter (jenis dan rentang tanggal), dan tombol Atur ulang.
 * Di HP panel dibuka lewat tombol Filter; mulai layar md selalu tampil.
 */
function MovementFilters({ filters, today, rangeError, onChange, onReset }) {
  const panelId = useId();
  const [panelOpen, setPanelOpen] = useState(false);
  // Diganti saat Atur ulang agar kotak cari kosong lagi dan pencarian tertunda batal.
  const [searchKey, setSearchKey] = useState(0);

  const activeFilterCount = ["type", "date_from", "date_to"]
    .map((key) => filters[key])
    .filter(Boolean).length;
  const canReset =
    filters.search !== "" || filters.product_id !== "" || activeFilterCount > 0;
  // Panel dipaksa terbuka selama rentang tanggal salah agar pesannya terlihat.
  const showPanel = panelOpen || Boolean(rangeError);

  function handleFieldChange(event) {
    onChange({ [event.target.name]: event.target.value });
  }

  function handleReset() {
    setSearchKey((key) => key + 1);
    onReset();
  }

  return (
    <div className="mb-4 space-y-3">
      <div className="flex gap-2">
        <SearchField
          key={searchKey}
          value={filters.search}
          onSearch={(search) => onChange({ search })}
          placeholder="Cari produk (nama atau SKU)"
          label="Cari produk"
          className="flex-1"
        />

        <button
          type="button"
          onClick={() => setPanelOpen((open) => !open)}
          aria-expanded={showPanel}
          aria-controls={panelId}
          className={TOGGLE_BUTTON_CLASS}
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filter
          {activeFilterCount > 0 && ` (${activeFilterCount})`}
        </button>
      </div>

      <div
        id={panelId}
        className={`${showPanel ? "grid" : "hidden"} gap-3 sm:grid-cols-3 md:grid`}
      >
        <SelectField
          label="Jenis"
          name="type"
          value={filters.type}
          onChange={handleFieldChange}
          options={TYPE_OPTIONS}
        />
        <TextField
          label="Dari tanggal"
          type="date"
          name="date_from"
          value={filters.date_from}
          onChange={handleFieldChange}
          max={filters.date_to || today}
        />
        <TextField
          label="Sampai tanggal"
          type="date"
          name="date_to"
          value={filters.date_to}
          onChange={handleFieldChange}
          min={filters.date_from || undefined}
          max={today}
          error={rangeError}
        />
      </div>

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

export default MovementFilters;
