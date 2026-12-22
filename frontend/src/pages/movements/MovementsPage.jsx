import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { fetchStockMovements, stockMovementListKey } from "../../api/stock";
import Alert from "../../components/ui/Alert";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import useAuth from "../../hooks/useAuth";
import { todayInTimeZone } from "../../utils/date";
import MovementFilters from "./MovementFilters";
import MovementList from "./MovementList";
import ReverseMovementConfirm from "./ReverseMovementConfirm";

const FILTER_KEYS = ["search", "type", "date_from", "date_to", "product_id"];

// Hanya filter yang terisi, ditambah nomor halaman bila lebih dari 1.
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
    return "Tidak ada riwayat di halaman ini.";
  }

  const { product_id: productId, ...otherFilters } = filters;

  if (productId && !Object.values(otherFilters).some(Boolean)) {
    return "Belum ada riwayat stok untuk produk ini.";
  }

  if (Object.values(filters).some(Boolean)) {
    return "Tidak ada riwayat yang cocok dengan pencarian atau filter.";
  }

  return canViewAll
    ? "Belum ada riwayat stok."
    : "Belum ada perubahan stok yang Anda catat.";
}

/**
 * Halaman Riwayat Stok (/movements). Staff hanya melihat transaksi yang ia catat (dibatasi backend).
 * Filter disimpan di URL, mis. /movements?type=out&product_id=3&page=2.
 */
function MovementsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { can, business } = useAuth();
  const canViewAll = can("stock.history.view_all");
  const today = todayInTimeZone(business.timezone);
  const notice = location.state?.notice;
  // Id baris yang sedang dibatalkan; datanya diambil dari daftar terbaru.
  const [reverseId, setReverseId] = useState(null);

  const filters = Object.fromEntries(
    FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]),
  );
  const page = Number(searchParams.get("page")) || 1;
  const params = buildParams(filters, page);

  // Backend juga menolak rentang terbalik (422); dicek di sini agar tidak perlu request.
  const rangeError =
    filters.date_from && filters.date_to && filters.date_to < filters.date_from
      ? "Tanggal akhir tidak boleh sebelum tanggal awal."
      : "";

  const movementsQuery = useQuery({
    queryKey: stockMovementListKey(params),
    queryFn: ({ signal }) => fetchStockMovements(params, signal),
    placeholderData: keepPreviousData,
    enabled: !rangeError,
  });

  const movements = movementsQuery.data?.data ?? [];
  const reverseTarget =
    movements.find((movement) => movement.id === reverseId) ?? null;
  // Semua baris hasil filter produk berisi produk yang sama.
  const filteredProductName = movements[0]?.product.name ?? "produk terpilih";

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

  function handleReversed(message) {
    setReverseId(null);
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: { notice: message },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <PageHeader
        title="Riwayat Stok"
        description={
          canViewAll
            ? "Semua perubahan stok toko, dari yang terakhir dicatat."
            : "Perubahan stok yang Anda catat, dari yang terakhir dicatat."
        }
      />

      {notice && (
        <div className="mb-4">
          <Alert type="success">{notice}</Alert>
        </div>
      )}

      {filters.product_id && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-stone-200 px-3 py-2.5 text-sm">
          <p className="min-w-0 text-stone-700 wrap-anywhere">
            Produk:{" "}
            <span className="font-medium text-stone-900">
              {filteredProductName}
            </span>
          </p>
          <button
            type="button"
            onClick={() => handleFilterChange({ product_id: "" })}
            className="font-medium text-stone-600 underline-offset-2 hover:underline"
          >
            Tampilkan semua produk
          </button>
        </div>
      )}

      <MovementFilters
        filters={filters}
        today={today}
        rangeError={rangeError}
        onChange={handleFilterChange}
        onReset={handleReset}
      />

      {!rangeError && (
        <>
          {movementsQuery.isPending && (
            <LoadingState label="Memuat riwayat stok..." />
          )}

          {movementsQuery.isError && (
            <ErrorState
              error={movementsQuery.error}
              retrying={movementsQuery.isFetching}
              onRetry={() => movementsQuery.refetch()}
            />
          )}

          {movementsQuery.isSuccess && (
            <div
              aria-busy={movementsQuery.isPlaceholderData}
              className={`transition-opacity ${movementsQuery.isPlaceholderData ? "opacity-60" : ""}`}
            >
              <MovementList
                movements={movements}
                emptyMessage={emptyMessage(
                  movementsQuery.data.meta,
                  filters,
                  canViewAll,
                )}
                showCreator={canViewAll}
                timeZone={business.timezone}
                onReverse={(movement) => setReverseId(movement.id)}
              />
              {movementsQuery.data.meta.total > 0 && (
                <Pagination
                  meta={movementsQuery.data.meta}
                  itemLabel="riwayat"
                  disabled={movementsQuery.isPlaceholderData}
                  onPageChange={handlePageChange}
                />
              )}
            </div>
          )}
        </>
      )}

      <Modal
        open={reverseTarget !== null}
        title="Batalkan transaksi stok"
        onClose={() => setReverseId(null)}
      >
        {reverseTarget && (
          <ReverseMovementConfirm
            movement={reverseTarget}
            onCancel={() => setReverseId(null)}
            onReversed={handleReversed}
          />
        )}
      </Modal>
    </>
  );
}

export default MovementsPage;
