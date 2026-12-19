import { SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";
import SearchField from "../../components/ui/SearchField";
import SelectField from "../../components/ui/SelectField";
import TextField from "../../components/ui/TextField";

const STATUS_OPTIONS = [
  { value: "", label: "Semua status" },
  { value: "completed", label: "Selesai" },
  { value: "cancelled", label: "Dibatalkan" },
];

const TOGGLE_BUTTON_CLASS = [
  "inline-flex shrink-0 items-center gap-1.5 rounded-md border border-stone-300",
  "px-3 text-sm font-medium text-stone-800 transition-colors",
  "hover:bg-stone-200/70 md:hidden",
].join(" ");

/**
 * Bagian atas halaman Penjualan: kotak pencarian, tombol Filter (khusus HP), panel filter
 * (status dan rentang tanggal penjualan), dan tombol Atur ulang.
 * today: tanggal hari ini di zona waktu toko (format YYYY-MM-DD), batas akhir pilihan tanggal.
 * rangeError: pesan jika tanggal akhir lebih awal dari tanggal awal.
 */
function SaleFilters({ filters, today, rangeError, onChange, onReset }) {
  const panelId = useId();
  const [panelOpen, setPanelOpen] = useState(false);
  // Diganti saat Atur ulang agar kotak pencarian dibuat ulang dan pencarian tertunda batal.
  const [searchKey, setSearchKey] = useState(0);

  const activeFilterCount = ["status", "date_from", "date_to"]
    .map((key) => filters[key])
    .filter(Boolean).length;
  const canReset = filters.search !== "" || activeFilterCount > 0;
  // Selama rentang tanggal salah, panel tetap terbuka agar pesannya terlihat di HP.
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
          placeholder="Cari nota atau pembeli"
          label="Cari penjualan"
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

      {/* HP: buka-tutup lewat tombol Filter; layar md ke atas: selalu tampil. */}
      <div
        id={panelId}
        className={`${showPanel ? "grid" : "hidden"} gap-3 sm:grid-cols-3 md:grid`}
      >
        <SelectField
          label="Status"
          name="status"
          value={filters.status}
          onChange={handleFieldChange}
          options={STATUS_OPTIONS}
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

export default SaleFilters;
