import { Link, useLocation } from "react-router";
import EmptyState from "../../components/ui/EmptyState";
import { formatDate } from "../../utils/date";
import { formatCurrency } from "../../utils/format";
import PurchaseStatusBadge from "./PurchaseStatusBadge";

const HEAD_CELL = "px-4 py-3 font-medium";
const CELL = "px-4 py-3";

function supplierName(purchase) {
  return purchase.supplier?.name ?? "Tanpa supplier";
}

function PurchaseCard({ purchase }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-stone-900">
          {purchase.po_number}
        </p>
        <PurchaseStatusBadge status={purchase.status} />
      </div>
      <p className="mt-0.5 truncate text-xs text-stone-500">
        {formatDate(purchase.purchase_date)} · {supplierName(purchase)}
      </p>
      <div className="mt-2 flex items-baseline justify-between gap-3 text-sm">
        <p className="text-stone-600">{purchase.items_count} barang</p>
        <p className="font-medium text-stone-900">
          {formatCurrency(purchase.total_amount)}
        </p>
      </div>
    </>
  );
}

/**
 * Daftar pembelian: kartu di HP, tabel mulai layar md (768px).
 * Setiap baris menuju detail pembelian dan membawa alamat daftar (beserta filter) untuk tombol kembali.
 */
function PurchaseList({ purchases, emptyMessage }) {
  const location = useLocation();
  const listUrl = `${location.pathname}${location.search}`;

  if (purchases.length === 0) {
    return <EmptyState>{emptyMessage}</EmptyState>;
  }

  return (
    <>
      <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 md:hidden">
        {purchases.map((purchase) => (
          <li key={purchase.id}>
            <Link
              to={`/purchases/${purchase.id}`}
              state={{ from: listUrl }}
              className="block px-4 py-3 transition-colors hover:bg-stone-200/40"
            >
              <PurchaseCard purchase={purchase} />
            </Link>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-lg border border-stone-200 md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs text-stone-500">
            <tr>
              <th scope="col" className={HEAD_CELL}>
                Nomor
              </th>
              <th scope="col" className={HEAD_CELL}>
                Tanggal
              </th>
              <th scope="col" className={HEAD_CELL}>
                Supplier
              </th>
              <th scope="col" className={`${HEAD_CELL} text-right`}>
                Barang
              </th>
              <th scope="col" className={`${HEAD_CELL} text-right`}>
                Total
              </th>
              <th scope="col" className={HEAD_CELL}>
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {purchases.map((purchase) => (
              <tr key={purchase.id}>
                <td className={`${CELL} whitespace-nowrap`}>
                  <Link
                    to={`/purchases/${purchase.id}`}
                    state={{ from: listUrl }}
                    className="font-medium text-stone-900 underline-offset-2 hover:underline"
                  >
                    {purchase.po_number}
                  </Link>
                </td>
                <td className={`${CELL} whitespace-nowrap text-stone-700`}>
                  {formatDate(purchase.purchase_date)}
                </td>
                <td className={`${CELL} text-stone-700 wrap-anywhere`}>
                  {supplierName(purchase)}
                </td>
                <td className={`${CELL} text-right text-stone-700`}>
                  {purchase.items_count}
                </td>
                <td
                  className={`${CELL} text-right whitespace-nowrap text-stone-900`}
                >
                  {formatCurrency(purchase.total_amount)}
                </td>
                <td className={CELL}>
                  <PurchaseStatusBadge status={purchase.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default PurchaseList;
