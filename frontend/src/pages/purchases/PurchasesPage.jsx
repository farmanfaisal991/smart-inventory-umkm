import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocation, useSearchParams } from "react-router";
import { fetchPurchases, purchaseListKey } from "../../api/purchases";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import SelectField from "../../components/ui/SelectField";
import PurchaseList from "./PurchaseList";

const STATUS_OPTIONS = [
  { value: "", label: "Semua status" },
  { value: "draft", label: "Draft" },
  { value: "completed", label: "Selesai" },
  { value: "cancelled", label: "Dibatalkan" },
];

const FILTER_KEYS = ["search", "status", "supplier_id"];

// Parameter API: hanya filter yang terisi, ditambah nomor halaman bila lebih dari 1.
function buildParams(filters, page) {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== ""),
  );

  if (page > 1) {
    params.page = page;
  }

  return params;
}

function emptyMessage(meta, filters) {
  if (meta.total > 0) {
    return "Tidak ada pembelian di halaman ini.";
  }

  if (filters.supplier_id && !filters.search && !filters.status) {
    return "Belum ada pembelian dari supplier ini.";
  }

  return filters.search || filters.status || filters.supplier_id
    ? "Tidak ada pembelian yang cocok dengan pencarian atau filter."
    : "Belum ada pembelian.";
}

/**
 * Halaman Pembelian (/purchases), hanya untuk owner dan admin.
 * Filter disimpan di URL, mis. /purchases?status=draft&supplier_id=1&page=2;
 * supplier_id diisi dari tombol "Lihat pembelian" di detail supplier.
 */
function PurchasesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const filters = Object.fromEntries(
    FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]),
  );
  const page = Number(searchParams.get("page")) || 1;
  const params = buildParams(filters, page);

  const purchasesQuery = useQuery({
    queryKey: purchaseListKey(params),
    queryFn: ({ signal }) => fetchPurchases(params, signal),
    placeholderData: keepPreviousData,
  });

  // Nama supplier untuk keterangan filter; semua baris hasil filter memiliki supplier yang sama.
  const filteredSupplierName =
    purchasesQuery.data?.data[0]?.supplier?.name ?? "supplier terpilih";

  // replace: perubahan filter dan halaman tidak menumpuk di riwayat tombol Back.
  function changeParams(changes) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);

        Object.entries(changes).forEach(([key, value]) => {
          if (value) {
            next.set(key, value);
          } else {
            next.delete(key);
          }
        });

        return next;
      },
      { replace: true },
    );
  }

  // Hasil berubah, jadi kembali ke halaman pertama.
  function handleFilterChange(changes) {
    changeParams({ ...changes, page: "" });
  }

  function handlePageChange(nextPage) {
    changeParams({ page: nextPage > 1 ? String(nextPage) : "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <PageHeader
        title="Pembelian"
        description="Barang yang dibeli dari supplier. Stok bertambah saat pembelian diselesaikan."
      />

      <div className="mb-4 sm:w-48">
        <Button
          to="/purchases/new"
          state={{ from: `${location.pathname}${location.search}` }}
        >
          Tambah pembelian
        </Button>
      </div>

      {filters.supplier_id && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-stone-200 px-3 py-2.5 text-sm">
          <p className="min-w-0 text-stone-700 wrap-anywhere">
            Supplier:{" "}
            <span className="font-medium text-stone-900">
              {filteredSupplierName}
            </span>
          </p>
          <button
            type="button"
            onClick={() => handleFilterChange({ supplier_id: "" })}
            className="font-medium text-stone-600 underline-offset-2 hover:underline"
          >
            Tampilkan semua supplier
          </button>
        </div>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_12rem] sm:items-end">
        <SearchField
          value={filters.search}
          onSearch={(value) => handleFilterChange({ search: value })}
          placeholder="Cari nomor pembelian atau supplier"
          label="Cari pembelian"
        />
        <SelectField
          label="Status"
          name="status"
          value={filters.status}
          onChange={(event) =>
            handleFilterChange({ status: event.target.value })
          }
          options={STATUS_OPTIONS}
        />
      </div>

      {purchasesQuery.isPending && <LoadingState label="Memuat pembelian..." />}

      {purchasesQuery.isError && (
        <ErrorState
          error={purchasesQuery.error}
          retrying={purchasesQuery.isFetching}
          onRetry={() => purchasesQuery.refetch()}
        />
      )}

      {purchasesQuery.isSuccess && (
        <div
          aria-busy={purchasesQuery.isPlaceholderData}
          className={`transition-opacity ${purchasesQuery.isPlaceholderData ? "opacity-60" : ""}`}
        >
          <PurchaseList
            purchases={purchasesQuery.data.data}
            emptyMessage={emptyMessage(purchasesQuery.data.meta, filters)}
          />
          {purchasesQuery.data.meta.total > 0 && (
            <Pagination
              meta={purchasesQuery.data.meta}
              itemLabel="pembelian"
              disabled={purchasesQuery.isPlaceholderData}
              onPageChange={handlePageChange}
            />
          )}
        </div>
      )}
    </>
  );
}

export default PurchasesPage;
