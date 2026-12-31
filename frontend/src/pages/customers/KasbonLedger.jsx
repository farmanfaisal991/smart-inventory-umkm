import { Link } from "react-router";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import { formatDate } from "../../utils/date";
import { formatCurrency } from "../../utils/format";

// "+Rp 150.000" untuk kasbon, "−Rp 50.000" untuk pembayaran.
function signedAmount(amount) {
  const number = Number(amount);
  return `${number < 0 ? "−" : "+"}${formatCurrency(Math.abs(number))}`;
}

function EntryTitle({ entry, canOpenSales }) {
  if (entry.type === "payment") {
    return "Pembayaran";
  }

  return (
    <>
      Kasbon ·{" "}
      {canOpenSales ? (
        <Link
          to={`/sales/${entry.id}`}
          className="underline-offset-2 hover:text-blue-700 hover:underline"
        >
          {entry.reference}
        </Link>
      ) : (
        entry.reference
      )}
    </>
  );
}

/**
 * Buku kasbon pelanggan: nota kasbon (+) dan pembayaran (−), terbaru di atas, dengan sisa
 * kasbon setelah tiap baris. Baris yang dibatalkan dicoret dan tidak mengubah sisa.
 * canCancel: tampilkan tombol Batalkan pada pembayaran; canOpenSales: nomor nota jadi tautan.
 */
function KasbonLedger({ entries, canCancel, canOpenSales, onCancelPayment }) {
  if (entries.length === 0) {
    return (
      <EmptyState>
        Belum ada kasbon. Kasbon tercatat saat penjualan disimpan dengan cara
        bayar Kasbon.
      </EmptyState>
    );
  }

  return (
    <ul className="divide-y divide-stone-200">
      {entries.map((entry) => {
        const isPayment = entry.type === "payment";
        const amountTone = entry.cancelled
          ? "text-stone-400 line-through"
          : isPayment
            ? "text-emerald-700"
            : "text-red-700";

        return (
          <li
            key={`${entry.type}-${entry.id}`}
            className="flex items-start justify-between gap-3 py-3"
          >
            <div className="min-w-0 text-sm">
              <p className="font-medium text-stone-900">
                <EntryTitle entry={entry} canOpenSales={canOpenSales} />
                {entry.cancelled && (
                  <span className="ml-2 align-middle">
                    <Badge>Dibatalkan</Badge>
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-xs text-stone-500">
                {formatDate(entry.date)} · {entry.created_by ?? "-"}
              </p>
              {entry.notes && (
                <p className="mt-0.5 text-xs text-stone-600 wrap-anywhere">
                  {entry.notes}
                </p>
              )}
              {entry.cancelled && entry.cancel_reason && (
                <p className="mt-0.5 text-xs text-stone-500 wrap-anywhere">
                  Alasan batal: {entry.cancel_reason}
                </p>
              )}
              {isPayment && !entry.cancelled && canCancel && (
                <button
                  type="button"
                  onClick={() => onCancelPayment(entry)}
                  className="mt-1 text-xs font-medium text-red-700 hover:underline"
                >
                  Batalkan pembayaran
                </button>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className={`text-sm font-semibold ${amountTone}`}>
                {signedAmount(entry.amount)}
              </p>
              <p className="mt-0.5 text-xs text-stone-500">
                Sisa {formatCurrency(entry.balance_after)}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default KasbonLedger;
