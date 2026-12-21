import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocation, useSearchParams } from "react-router";
import { fetchSales, saleListKey } from "../../api/sales";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import useAuth from "../../hooks/useAuth";
import { todayInTimeZone } from "../../utils/date";
import SaleFilters from "./SaleFilters";
import SaleList from "./SaleList";

const FILTER_KEYS = ["search", "status", "date_from", "date_to"];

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

function emptyMessage(meta, filters, canViewAll) {
  if (meta.total > 0) {
    return "Tidak ada penjualan di halaman ini.";
  }

  if (Object.values(filters).some(Boolean)) {
    return "Tidak ada penjualan yang cocok dengan pencarian atau filter.";
  }

  return canViewAll
    ? "Belum ada penjualan."
    : "Belum ada penjualan yang Anda catat.";
}

/**
 * Halaman Penjualan (/sales). Owner dan admin melihat semua nota; staff hanya nota yang ia
 * catat sendiri (dibatasi backend, bukan hanya disembunyikan di sini).
 * Filter disimpan di URL, mis. /sales?status=completed&date_from=2026-12-01&page=2.
 */
function SalesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { can, business } = useAuth();
  const canViewAll = can("sales.view_all");
  const today = todayInTimeZone(business.timezone);
  const location = useLocation();

  const filters = Object.fromEntries(
    FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]),
  );
  const page = Number(searchParams.get("page")) || 1;
  const params = buildParams(filters, page);

  // Backend menolak rentang terbalik (422). Dicek juga di sini agar pesan langsung tampil
  // di bawah kolom tanggal tanpa mengirim request.
  const rangeError =
    filters.date_from && filters.date_to && filters.date_to < filters.date_from
      ? "Tanggal akhir tidak boleh sebelum tanggal awal."
      : "";

  const salesQuery = useQuery({
    queryKey: saleListKey(params),
    queryFn: ({ signal }) => fetchSales(params, signal),
    placeholderData: keepPreviousData,
    enabled: !rangeError,
  });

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

  function handleReset() {
    setSearchParams({}, { replace: true });
  }

  function handlePageChange(nextPage) {
    changeParams({ page: nextPage > 1 ? String(nextPage) : "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <PageHeader
        title="Penjualan"
        description={
          canViewAll
            ? "Semua nota penjualan toko. Stok berkurang saat nota disimpan."
            : "Nota penjualan yang Anda catat. Stok berkurang saat nota disimpan."
        }
      />

      <div className="mb-4 sm:w-48">
        <Button
          to="/sales/new"
          state={{ from: `${location.pathname}${location.search}` }}
        >
          Catat penjualan
        </Button>
      </div>

      <SaleFilters
        filters={filters}
        today={today}
        rangeError={rangeError}
        onChange={handleFilterChange}
        onReset={handleReset}
      />

      {/* Saat rentang tanggal salah, daftar tidak dimuat; pesannya tampil di panel filter. */}
      {!rangeError && (
        <>
          {salesQuery.isPending && <LoadingState label="Memuat penjualan..." />}

          {salesQuery.isError && (
            <ErrorState
              error={salesQuery.error}
              retrying={salesQuery.isFetching}
              onRetry={() => salesQuery.refetch()}
            />
          )}

          {salesQuery.isSuccess && (
            <div
              aria-busy={salesQuery.isPlaceholderData}
              className={`transition-opacity ${salesQuery.isPlaceholderData ? "opacity-60" : ""}`}
            >
              <SaleList
                sales={salesQuery.data.data}
                emptyMessage={emptyMessage(
                  salesQuery.data.meta,
                  filters,
                  canViewAll,
                )}
                showCreator={canViewAll}
              />
              {salesQuery.data.meta.total > 0 && (
                <Pagination
                  meta={salesQuery.data.meta}
                  itemLabel="penjualan"
                  disabled={salesQuery.isPlaceholderData}
                  onPageChange={handlePageChange}
                />
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}

export default SalesPage;
