import TextLink from "../../components/ui/TextLink";
import { formatMonth } from "../../utils/date";
import { formatCurrency } from "../../utils/format";

// Data dari GET /dashboard; hanya dikirim untuk izin purchases.manage.
function PurchaseSummary({ purchases, className = "" }) {
  const { completed_count: completedCount, draft_count: draftCount } =
    purchases;

  return (
    <section className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm text-stone-500">
          Pembelian {formatMonth(purchases.month_start)}
        </h2>
        <TextLink to="/purchases" className="shrink-0 text-sm">
          Lihat semua
        </TextLink>
      </div>

      <p className="mt-2 text-lg font-semibold tracking-tight text-stone-900">
        {formatCurrency(purchases.completed_amount)}
      </p>
      <p className="text-xs text-stone-500">
        {completedCount} pembelian selesai
      </p>

      <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-stone-200 pt-3 text-sm">
        <span className="text-stone-500">Draft belum diselesaikan</span>
        {draftCount > 0 ? (
          <TextLink to="/purchases?status=draft" className="shrink-0">
            {draftCount} draft
          </TextLink>
        ) : (
          <span className="shrink-0 text-stone-700">Tidak ada</span>
        )}
      </div>
    </section>
  );
}

export default PurchaseSummary;
