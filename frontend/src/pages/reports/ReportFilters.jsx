import { useState } from "react";
import SearchField from "../../components/ui/SearchField";
import SelectField from "../../components/ui/SelectField";
import TextField from "../../components/ui/TextField";

const STOCK_STATUS_OPTIONS = [
  { value: "", label: "Semua stok" },
  { value: "available", label: "Aman" },
  { value: "low", label: "Hampir habis" },
  { value: "out", label: "Habis" },
];

// Label sama dengan MovementType di backend.
const MOVEMENT_TYPE_OPTIONS = [
  { value: "", label: "Semua jenis" },
  { value: "initial", label: "Stok awal" },
  { value: "in", label: "Stok masuk" },
  { value: "out", label: "Stok keluar" },
  { value: "purchase", label: "Pembelian" },
  { value: "sale", label: "Penjualan" },
  { value: "adjustment", label: "Penyesuaian" },
  { value: "reversal", label: "Pembalikan" },
];

/**
 * Filter laporan: periode (laporan bertanggal), pencarian, dan filter khusus jenis laporan.
 * filters berisi nilai yang sedang berlaku, termasuk periode bawaan (awal bulan s.d. hari ini).
 */
function ReportFilters({
  report,
  filters,
  categories,
  today,
  rangeError,
  canReset,
  onChange,
  onReset,
}) {
  // Diganti saat Atur ulang agar kotak cari kosong lagi dan pencarian tertunda batal.
  const [searchKey, setSearchKey] = useState(0);
  const uses = (filter) => report.filters.includes(filter);

  function handleFieldChange(event) {
    onChange({ [event.target.name]: event.target.value });
  }

  function handleReset() {
    setSearchKey((key) => key + 1);
    onReset();
  }

  const categoryOptions = [
    { value: "", label: "Semua kategori" },
    ...categories.map((category) => ({
      value: String(category.id),
      label: category.name,
    })),
  ];

  return (
    <div className="mb-4 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <div className="sm:col-span-2">
          <SearchField
            key={searchKey}
            value={filters.search}
            onSearch={(search) => onChange({ search })}
            placeholder={
              report.type === "purchases"
                ? "Cari nomor pembelian atau supplier"
                : "Cari produk (nama atau SKU)"
            }
            label="Cari"
          />
        </div>

        {report.dated && (
          <>
            <TextField
              label="Dari tanggal"
              type="date"
              name="date_from"
              value={filters.date_from}
              onChange={handleFieldChange}
              max={filters.date_to || today}
              required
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
              required
            />
          </>
        )}

        {uses("category_id") && (
          <SelectField
            label="Kategori"
            name="category_id"
            value={filters.category_id}
            onChange={handleFieldChange}
            options={categoryOptions}
          />
        )}

        {uses("stock_status") && (
          <SelectField
            label="Status stok"
            name="stock_status"
            value={filters.stock_status}
            onChange={handleFieldChange}
            options={STOCK_STATUS_OPTIONS}
          />
        )}

        {uses("type") && (
          <SelectField
            label="Jenis pergerakan"
            name="type"
            value={filters.type}
            onChange={handleFieldChange}
            options={MOVEMENT_TYPE_OPTIONS}
          />
        )}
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

export default ReportFilters;
