import { Link, useLocation } from "react-router";
import Badge from "../../components/ui/Badge";
import EmptyState from "../../components/ui/EmptyState";
import { formatDate } from "../../utils/date";
import { formatCurrency } from "../../utils/format";
import SaleStatusBadge from "./SaleStatusBadge";

const HEAD_CELL = "px-4 py-3 font-medium";
const CELL = "px-4 py-3";

// Nama pembeli boleh dikosongkan saat mencatat nota.
function customerName(sale) {
  return sale.customer_name || "Pembeli umum";
}

function SaleCard({ sale, showCreator }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-stone-900">{sale.sale_number}</p>
        <span className="flex shrink-0 gap-1">
          {sale.payment_method.value === "kasbon" && (
            <Badge tone="warning">Kasbon</Badge>
          )}
          <SaleStatusBadge status={sale.status} />
        </span>
      </div>
      <p className="mt-0.5 truncate text-xs text-stone-500">
        {formatDate(sale.sale_date)} · {customerName(sale)}
      </p>
      <div className="mt-2 flex items-baseline justify-between gap-3 text-sm">
        <p className="text-stone-600">{sale.items_count} barang</p>
        <p className="font-medium text-stone-900">
          {formatCurrency(sale.total_amount)}
        </p>
      </div>
      {showCreator && (
        <p className="mt-1 truncate text-xs text-stone-500">
          Dicatat oleh {sale.created_by?.name ?? "-"}
        </p>
      )}
    </>
  );
}

/**
 * Daftar nota penjualan: kartu di HP, tabel mulai layar md (768px).
 * showCreator: tampilkan pencatat nota (owner dan admin melihat nota semua pengguna).
 * Di tabel, tanggal ditaruh di bawah nomor nota dan jumlah barang di bawah total agar
 * kolom Pembeli tetap cukup lebar di layar 768px saat kolom Dicatat oleh tampil.
 * Setiap baris menuju detail nota dan membawa alamat daftar (beserta filter) untuk tombol kembali.
 */
function SaleList({ sales, emptyMessage, showCreator }) {
  const location = useLocation();
  const listUrl = `${location.pathname}${location.search}`;

  if (sales.length === 0) {
    return <EmptyState>{emptyMessage}</EmptyState>;
  }

  return (
    <>
      <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 md:hidden">
        {sales.map((sale) => (
          <li key={sale.id}>
            <Link
              to={`/sales/${sale.id}`}
              state={{ from: listUrl }}
              className="block px-4 py-3 transition-colors hover:bg-stone-200/40"
            >
              <SaleCard sale={sale} showCreator={showCreator} />
            </Link>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-lg border border-stone-200 md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs text-stone-500">
            <tr>
              <th scope="col" className={HEAD_CELL}>
                Nota
              </th>
              <th scope="col" className={HEAD_CELL}>
                Pembeli
              </th>
              {showCreator && (
                <th scope="col" className={HEAD_CELL}>
                  Dicatat oleh
                </th>
              )}
              <th scope="col" className={`${HEAD_CELL} text-right`}>
                Total
              </th>
              <th scope="col" className={HEAD_CELL}>
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {sales.map((sale) => (
              <tr key={sale.id}>
                <td className={`${CELL} whitespace-nowrap`}>
                  <Link
                    to={`/sales/${sale.id}`}
                    state={{ from: listUrl }}
                    className="font-medium text-stone-900 underline-offset-2 hover:underline"
                  >
                    {sale.sale_number}
                  </Link>
                  <p className="text-xs text-stone-500">
                    {formatDate(sale.sale_date)}
                  </p>
                </td>
                <td className={`${CELL} text-stone-700 wrap-anywhere`}>
                  {customerName(sale)}
                </td>
                {showCreator && (
                  <td className={`${CELL} text-stone-700`}>
                    {/* Satu baris; nama yang sangat panjang dipotong "…". */}
                    <span className="block max-w-40 truncate">
                      {sale.created_by?.name ?? "-"}
                    </span>
                  </td>
                )}
                <td className={`${CELL} text-right whitespace-nowrap`}>
                  <p className="text-stone-900">
                    {formatCurrency(sale.total_amount)}
                  </p>
                  <p className="text-xs text-stone-500">
                    {sale.items_count} barang
                  </p>
                </td>
                <td className={CELL}>
                  <span className="flex flex-wrap gap-1">
                    <SaleStatusBadge status={sale.status} />
                    {sale.payment_method.value === "kasbon" && (
                      <Badge tone="warning">Kasbon</Badge>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default SaleList;
