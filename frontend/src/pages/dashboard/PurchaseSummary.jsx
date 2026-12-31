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
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-stone-900">Pembelian</h2>
          <p className="text-xs text-stone-500">
            {formatMonth(purchases.month_start)}
          </p>
        </div>
        <TextLink to="/purchases" className="shrink-0 text-sm">
          Lihat semua
        </TextLink>
      </div>

      <p className="mt-3 text-2xl font-bold tracking-tight text-stone-900">
        {formatCurrency(purchases.completed_amount)}
      </p>
      <p className="text-xs text-stone-500">
        {completedCount} pembelian selesai
      </p>

      <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-stone-200 pt-3 text-sm">
        <span className="text-stone-500">Draft belum selesai</span>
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
