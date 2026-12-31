import { useQuery } from "@tanstack/react-query";
import { useLocation, useParams } from "react-router";
import { fetchSale, saleDetailKey } from "../../api/sales";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PrintToolbar from "../../components/ui/PrintToolbar";
import useAuth from "../../hooks/useAuth";
import useAutoPrint from "../../hooks/useAutoPrint";
import { formatDate } from "../../utils/date";
import { formatCurrency, formatQuantity } from "../../utils/format";

const ROW_CLASS = "flex items-baseline justify-between gap-3";
const DIVIDER_CLASS = "my-2 border-t border-dashed border-stone-500";

function ReceiptRow({ label, children }) {
  return (
    <div className={ROW_CLASS}>
      <span className="shrink-0">{label}</span>
      <span className="min-w-0 text-right wrap-anywhere">{children}</span>
    </div>
  );
}

function Receipt({ sale, business }) {
  const cancelled = sale.status.value === "cancelled";

  return (
    <article className="mx-auto w-full max-w-[80mm] bg-white p-5 font-mono text-[12px] leading-relaxed text-black shadow-sm ring-1 ring-stone-200 print:p-0 print:shadow-none print:ring-0">
      <header className="text-center">
        <h1 className="text-sm font-bold uppercase wrap-anywhere">
          {business.name}
        </h1>
        {business.address && <p className="wrap-anywhere">{business.address}</p>}
        {business.phone && <p>Telp. {business.phone}</p>}
      </header>

      <div className={DIVIDER_CLASS} />

      <ReceiptRow label="No.">{sale.sale_number}</ReceiptRow>
      <ReceiptRow label="Tanggal">{formatDate(sale.sale_date)}</ReceiptRow>
      <ReceiptRow label="Kasir">{sale.created_by?.name ?? "-"}</ReceiptRow>
      <ReceiptRow label="Pembeli">{sale.customer_name || "Umum"}</ReceiptRow>

      <div className={DIVIDER_CLASS} />

      <ul className="space-y-1.5">
        {sale.items.map((item) => (
          <li key={item.id}>
            <p className="wrap-anywhere">{item.product.name}</p>
            <div className={ROW_CLASS}>
              <span>
                {formatQuantity(item.quantity)} {item.product.unit} ×{" "}
                {formatCurrency(item.unit_price)}
              </span>
              <span className="shrink-0">{formatCurrency(item.subtotal)}</span>
            </div>
          </li>
        ))}
      </ul>

      <div className={DIVIDER_CLASS} />

      <div className={`${ROW_CLASS} text-sm font-bold`}>
        <span>TOTAL</span>
        <span>{formatCurrency(sale.total_amount)}</span>
      </div>
      <ReceiptRow label="Bayar">
        {sale.payment_method.value === "kasbon"
          ? "Kasbon (belum dibayar)"
          : sale.payment_method.label}
      </ReceiptRow>

      <div className={DIVIDER_CLASS} />

      {sale.notes && (
        <p className="whitespace-pre-line wrap-anywhere">Catatan: {sale.notes}</p>
      )}

      {cancelled && (
        <p className="my-2 border border-black py-1 text-center font-bold">
          NOTA DIBATALKAN
        </p>
      )}

      <p className="mt-3 text-center">Terima kasih atas kunjungan Anda</p>
    </article>
  );
}

/**
 * Nota penjualan siap cetak (/sales/:saleId/print), tanpa sidebar dan bar atas.
 * Lebar nota maks. 80 mm agar pas di printer thermal; di kertas A4 tampil di tengah.
 * Dibuka dari tombol Cetak nota di detail penjualan (dialog cetak langsung muncul).
 */
function SaleReceiptPage() {
  const { saleId } = useParams();
  const location = useLocation();
  const { business } = useAuth();

  const saleQuery = useQuery({
    queryKey: saleDetailKey(saleId),
    queryFn: ({ signal }) => fetchSale(saleId, signal),
  });

  const sale = saleQuery.data;
  const notFound = saleQuery.error?.response?.status === 404;
  useAutoPrint(Boolean(sale));

  return (
    <main className="min-h-screen px-4 py-6 print:p-0">
      <PrintToolbar
        backTo={`/sales/${saleId}`}
        backState={location.state?.detailState}
        className="mx-auto mb-6 max-w-[80mm]"
      />

      {saleQuery.isPending && <LoadingState label="Memuat nota..." />}
      {notFound && <EmptyState>Penjualan tidak ditemukan.</EmptyState>}
      {saleQuery.isError && !notFound && (
        <ErrorState
          error={saleQuery.error}
          retrying={saleQuery.isFetching}
          onRetry={() => saleQuery.refetch()}
        />
      )}

      {sale && <Receipt sale={sale} business={business} />}
    </main>
  );
}

export default SaleReceiptPage;
