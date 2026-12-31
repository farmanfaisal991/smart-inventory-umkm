import { HandCoins } from "lucide-react";
import TextLink from "../../components/ui/TextLink";
import { formatCurrency, formatQuantity } from "../../utils/format";

// Data dari GET /dashboard (bagian kasbon); hanya dikirim untuk izin customers.view.
function KasbonSummary({ kasbon, className = "" }) {
  const owing = kasbon.customer_count > 0;

  return (
    <section className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-stone-900">Kasbon</h2>
          <p className="text-xs text-stone-500">Belum dibayar pelanggan</p>
        </div>
        <TextLink
          to={owing ? "/customers?view=outstanding" : "/customers"}
          className="shrink-0 text-sm"
        >
          Lihat
        </TextLink>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <span
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${owing ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"}`}
        >
          <HandCoins size={20} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xl font-bold tracking-tight text-stone-900">
            {formatCurrency(kasbon.total_outstanding)}
          </p>
          <p className="text-xs text-stone-500">
            {owing
              ? `${formatQuantity(kasbon.customer_count)} pelanggan masih berutang`
              : "Semua kasbon sudah lunas"}
          </p>
        </div>
      </div>
    </section>
  );
}

export default KasbonSummary;
