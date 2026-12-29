import { Link } from "react-router";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import useAuth from "../../hooks/useAuth";
import {
  dateInTimeZone,
  formatDate,
  formatDateTime,
  formatTime,
} from "../../utils/date";
import MovementChange from "./MovementChange";
import { stockRange } from "./movementText";

const HEAD_CELL = "px-4 py-3 font-medium";
const CELL = "px-4 py-3 align-top";
const LINK_CLASS =
  "font-medium text-stone-900 underline-offset-2 hover:underline";
const REVERSE_BUTTON_CLASS =
  "shrink-0 text-sm font-medium text-red-700 underline-offset-2 hover:underline";

// Dokumen asal pergerakan (source.type dari API) beserta halaman detailnya.
const SOURCES = {
  purchase: {
    label: "Pembelian",
    path: "/purchases",
    permission: "purchases.manage",
  },
  sale: { label: "Penjualan", path: "/sales", permission: "sales.record" },
  opname: { label: "Opname", path: "/opname", permission: "opname.manage" },
};

// Jam saja jika dicatat di hari yang sama dengan tanggal kejadian.
function recordedText(movement, showCreator, timeZone) {
  const sameDay =
    dateInTimeZone(movement.created_at, timeZone) === movement.movement_date;
  const time = sameDay
    ? formatTime(movement.created_at, timeZone)
    : formatDateTime(movement.created_at, timeZone);

  if (showCreator) {
    return `Dicatat ${movement.created_by.name} · ${time}`;
  }

  return sameDay ? `Dicatat pukul ${time}` : `Dicatat ${time}`;
}

// Produk diarsipkan tidak ditautkan karena halaman detailnya tidak tersedia.
export function ProductName({ product }) {
  if (product.is_archived) {
    return (
      <>
        <span className="font-medium text-stone-900">{product.name}</span>{" "}
        <span className="align-middle">
          <Badge>Diarsipkan</Badge>
        </span>
      </>
    );
  }

  return (
    <Link to={`/products/${product.id}`} className={LINK_CLASS}>
      {product.name}
    </Link>
  );
}

function SourceLink({ source }) {
  const { can } = useAuth();
  const { label, path, permission } = SOURCES[source.type];
  const text = `${label} ${source.number}`;

  if (!can(permission)) {
    return <span className="text-stone-700">{text}</span>;
  }

  return (
    <Link to={`${path}/${source.id}`} className={LINK_CLASS}>
      {text}
    </Link>
  );
}

// Catatan, dokumen asal, status pembatalan, lalu pencatat dan tombol Batalkan.
function MovementDetails({ movement, showCreator, timeZone, onReverse }) {
  const { reversal, reversed_movement: reversedMovement } = movement;

  return (
    <div className="space-y-1">
      {reversedMovement && (
        <p className="text-stone-700">
          Membatalkan: {reversedMovement.type.label}{" "}
          {formatDate(reversedMovement.movement_date)}
        </p>
      )}
      {movement.notes && (
        <p className="whitespace-pre-line text-stone-700">{movement.notes}</p>
      )}
      {movement.source && (
        <p>
          <SourceLink source={movement.source} />
        </p>
      )}
      {reversal && (
        <div>
          <p className="text-stone-700">
            <span className="mr-1.5 align-middle">
              <Badge>Dibatalkan</Badge>
            </span>
            {reversal.notes}
          </p>
          <p className="text-xs text-stone-500">
            oleh {reversal.created_by.name} ·{" "}
            {formatDateTime(reversal.created_at, timeZone)}
          </p>
        </div>
      )}
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 text-xs text-stone-500">
          {recordedText(movement, showCreator, timeZone)}
        </p>
        {movement.can_reverse && (
          <button
            type="button"
            onClick={() => onReverse(movement)}
            className={REVERSE_BUTTON_CLASS}
          >
            Batalkan
          </button>
        )}
      </div>
    </div>
  );
}

function MovementCard({ movement, showCreator, timeZone, onReverse }) {
  const typeText = movement.reason
    ? `${movement.type.label} · ${movement.reason.label}`
    : movement.type.label;

  return (
    <>
      <div className="flex items-start justify-between gap-3 text-sm">
        <p className="min-w-0 wrap-anywhere">
          <ProductName product={movement.product} />
        </p>
        <MovementChange
          quantity={movement.quantity_change}
          unit={movement.product.unit}
        />
      </div>
      <div className="mt-0.5 flex items-start justify-between gap-3 text-xs text-stone-500">
        <p className="min-w-0">
          {formatDate(movement.movement_date)} · {typeText}
        </p>
        <p className="shrink-0">{stockRange(movement)}</p>
      </div>
      <div className="mt-2 text-sm">
        <MovementDetails
          movement={movement}
          showCreator={showCreator}
          timeZone={timeZone}
          onReverse={onReverse}
        />
      </div>
    </>
  );
}

/**
 * Daftar riwayat stok: kartu di HP, tabel mulai layar md.
 * showCreator: tampilkan nama pencatat (owner dan admin).
 */
function MovementList({
  movements,
  emptyMessage,
  showCreator,
  timeZone,
  onReverse,
}) {
  if (movements.length === 0) {
    return <EmptyState>{emptyMessage}</EmptyState>;
  }

  return (
    <>
      <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 md:hidden">
        {movements.map((movement) => (
          <li key={movement.id} className="px-4 py-3">
            <MovementCard
              movement={movement}
              showCreator={showCreator}
              timeZone={timeZone}
              onReverse={onReverse}
            />
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-lg border border-stone-200 md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs text-stone-500">
            <tr>
              <th scope="col" className={HEAD_CELL}>
                Tanggal
              </th>
              <th scope="col" className={HEAD_CELL}>
                Produk
              </th>
              <th scope="col" className={HEAD_CELL}>
                Jenis
              </th>
              <th scope="col" className={`${HEAD_CELL} text-right`}>
                Perubahan
              </th>
              <th scope="col" className={HEAD_CELL}>
                Keterangan
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {movements.map((movement) => (
              <tr key={movement.id}>
                <td className={`${CELL} whitespace-nowrap text-stone-700`}>
                  {formatDate(movement.movement_date)}
                </td>
                <td className={`${CELL} wrap-anywhere`}>
                  <ProductName product={movement.product} />
                  <p className="text-xs text-stone-500">
                    {movement.product.sku}
                  </p>
                </td>
                <td className={CELL}>
                  <p className="text-stone-900">{movement.type.label}</p>
                  {movement.reason && (
                    <p className="text-xs text-stone-500">
                      {movement.reason.label}
                    </p>
                  )}
                </td>
                <td className={`${CELL} text-right whitespace-nowrap`}>
                  <MovementChange
                    quantity={movement.quantity_change}
                    unit={movement.product.unit}
                  />
                  <p className="text-xs text-stone-500">
                    {stockRange(movement)}
                  </p>
                </td>
                <td className={`${CELL} wrap-anywhere`}>
                  <MovementDetails
                    movement={movement}
                    showCreator={showCreator}
                    timeZone={timeZone}
                    onReverse={onReverse}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default MovementList;
