import { useQuery } from "@tanstack/react-query";
import { fetchStockMovements, stockMovementListKey } from "../../api/stock";
import Badge from "../../components/ui/Badge";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import TextLink from "../../components/ui/TextLink";
import useAuth from "../../hooks/useAuth";
import { formatDate } from "../../utils/date";
import { formatQuantity } from "../../utils/format";
import MovementChange from "../movements/MovementChange";

const RECENT_LIMIT = 10;

// Mis. "Stok keluar · Rusak / cacat" atau "Pembalikan · Penjualan".
function movementTitle(movement) {
  const detail =
    movement.reason?.label ?? movement.reversed_movement?.type.label;

  return detail ? `${movement.type.label} · ${detail}` : movement.type.label;
}

// Tanggal, nomor nota/PO bila ada, lalu pencatat (hanya owner dan admin).
function movementMeta(movement, showCreator) {
  return [
    formatDate(movement.movement_date),
    movement.source?.number,
    showCreator && movement.created_by.name,
  ]
    .filter(Boolean)
    .join(" · ");
}

function HistoryItem({ movement, unit, showCreator }) {
  const stockRange = `${formatQuantity(movement.stock_before)} → ${formatQuantity(movement.stock_after)}`;

  return (
    <li className="flex items-start justify-between gap-3 py-3 last:pb-0">
      <div className="min-w-0 text-sm">
        <p className="text-stone-900 wrap-anywhere">
          {movementTitle(movement)}
          {movement.reversal && (
            <span className="ml-1.5 align-middle">
              <Badge>Dibatalkan</Badge>
            </span>
          )}
        </p>
        <p className="mt-0.5 text-xs text-stone-500">
          {movementMeta(movement, showCreator)}
        </p>
        {movement.notes && (
          <p className="mt-0.5 text-xs whitespace-pre-line text-stone-500 wrap-anywhere">
            {movement.notes}
          </p>
        )}
      </div>
      <div className="shrink-0 text-right text-sm">
        <MovementChange quantity={movement.quantity_change} unit={unit} />
        <p className="mt-0.5 text-xs text-stone-500">{stockRange}</p>
      </div>
    </li>
  );
}

/**
 * Riwayat stok terbaru di detail produk (10 transaksi terakhir).
 * Staff hanya menerima transaksi yang ia catat (dibatasi backend).
 */
function ProductStockHistory({ product, className = "" }) {
  const { can } = useAuth();
  const canViewAll = can("stock.history.view_all");
  const params = { product_id: product.id, per_page: RECENT_LIMIT };

  const historyQuery = useQuery({
    queryKey: stockMovementListKey(params),
    queryFn: ({ signal }) => fetchStockMovements(params, signal),
    // Cache dibuang saat halaman ditinggal, jadi sepulang dari form stok
    // tidak sempat tampil riwayat lama di bawah angka stok yang baru.
    gcTime: 0,
  });

  const movements = historyQuery.data?.data ?? [];
  const total = historyQuery.data?.meta.total ?? 0;

  return (
    <section className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm text-stone-500">Riwayat stok terbaru</h2>
        {total > 0 && (
          <TextLink
            to={`/movements?product_id=${product.id}`}
            className="shrink-0 text-sm"
          >
            Lihat semua
          </TextLink>
        )}
      </div>
      {!canViewAll && (
        <p className="mt-0.5 text-xs text-stone-500">
          Hanya perubahan yang Anda catat.
        </p>
      )}

      {historyQuery.isPending && (
        <div className="mt-3">
          <LoadingState label="Memuat riwayat stok..." />
        </div>
      )}

      {historyQuery.isError && (
        <div className="mt-3">
          <ErrorState
            error={historyQuery.error}
            retrying={historyQuery.isFetching}
            onRetry={() => historyQuery.refetch()}
          />
        </div>
      )}

      {historyQuery.isSuccess && movements.length === 0 && (
        <p className="mt-3 text-sm text-stone-500">
          {canViewAll
            ? "Belum ada perubahan stok untuk produk ini."
            : "Anda belum mencatat perubahan stok untuk produk ini."}
        </p>
      )}

      {historyQuery.isSuccess && movements.length > 0 && (
        <>
          <ul className="mt-1 divide-y divide-stone-200">
            {movements.map((movement) => (
              <HistoryItem
                key={movement.id}
                movement={movement}
                unit={product.unit}
                showCreator={canViewAll}
              />
            ))}
          </ul>
          {total > movements.length && (
            <p className="mt-3 border-t border-stone-200 pt-3 text-xs text-stone-500">
              Menampilkan {movements.length} dari {total} riwayat.
            </p>
          )}
        </>
      )}
    </section>
  );
}

export default ProductStockHistory;
