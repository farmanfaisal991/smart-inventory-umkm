import { useQuery } from "@tanstack/react-query";
import { fetchStockMovements, stockMovementListKey } from "../../api/stock";
import Badge from "../../components/ui/Badge";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import TextLink from "../../components/ui/TextLink";
import { formatDate } from "../../utils/date";
import MovementChange from "../movements/MovementChange";
import { ProductName } from "../movements/MovementList";
import { movementTitle, stockRange } from "../movements/movementText";

const PARAMS = { per_page: 5 };

function ActivityItem({ movement, showCreator }) {
  const meta = [
    formatDate(movement.movement_date),
    showCreator && movement.created_by.name,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex items-start justify-between gap-3 py-3 last:pb-0">
      <div className="min-w-0 text-sm">
        <p className="wrap-anywhere">
          <ProductName product={movement.product} />
        </p>
        <p className="mt-0.5 text-stone-700">
          {movementTitle(movement)}
          {movement.reversal && (
            <span className="ml-1.5 align-middle">
              <Badge>Dibatalkan</Badge>
            </span>
          )}
        </p>
        <p className="mt-0.5 text-xs text-stone-500">{meta}</p>
      </div>
      <div className="shrink-0 text-right text-sm">
        <MovementChange
          quantity={movement.quantity_change}
          unit={movement.product.unit}
        />
        <p className="mt-0.5 text-xs text-stone-500">{stockRange(movement)}</p>
      </div>
    </li>
  );
}

/**
 * 5 riwayat stok terakhir. Staff hanya menerima transaksi yang ia catat (dibatasi backend).
 * showCreator: tampilkan nama pencatat (owner dan admin).
 */
function RecentActivity({ showCreator, className = "" }) {
  const activityQuery = useQuery({
    queryKey: stockMovementListKey(PARAMS),
    queryFn: ({ signal }) => fetchStockMovements(PARAMS, signal),
  });

  const movements = activityQuery.data?.data ?? [];

  return (
    <section className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-stone-900">
          {showCreator ? "Aktivitas terbaru" : "Aktivitas saya"}
        </h2>
        {movements.length > 0 && (
          <TextLink to="/movements" className="shrink-0 text-sm">
            Lihat semua
          </TextLink>
        )}
      </div>

      {activityQuery.isPending && (
        <div className="mt-3">
          <LoadingState label="Memuat aktivitas..." />
        </div>
      )}

      {activityQuery.isError && (
        <div className="mt-3">
          <ErrorState
            error={activityQuery.error}
            retrying={activityQuery.isFetching}
            onRetry={() => activityQuery.refetch()}
          />
        </div>
      )}

      {activityQuery.isSuccess && movements.length === 0 && (
        <p className="mt-3 text-sm text-stone-500">
          {showCreator
            ? "Belum ada perubahan stok."
            : "Belum ada perubahan stok yang Anda catat."}
        </p>
      )}

      {activityQuery.isSuccess && movements.length > 0 && (
        <ul className="mt-1 divide-y divide-stone-200">
          {movements.map((movement) => (
            <ActivityItem
              key={movement.id}
              movement={movement}
              showCreator={showCreator}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

export default RecentActivity;
