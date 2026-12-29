import { Link, useLocation } from "react-router";
import EmptyState from "../../components/ui/EmptyState";
import { formatDate } from "../../utils/date";
import OpnameStatusBadge from "./OpnameStatusBadge";

const HEAD_CELL = "px-4 py-3 font-medium";
const CELL = "px-4 py-3";

function differenceText(opname) {
  return opname.difference_count > 0
    ? `${opname.difference_count} berbeda`
    : "Semua sesuai";
}

/**
 * Daftar opname: kartu di HP, tabel mulai layar md (768px).
 * Setiap baris menuju detail opname dan membawa alamat daftar (beserta filter) untuk tombol kembali.
 */
function OpnameList({ opnames, emptyMessage }) {
  const location = useLocation();
  const listUrl = `${location.pathname}${location.search}`;

  if (opnames.length === 0) {
    return <EmptyState>{emptyMessage}</EmptyState>;
  }

  return (
    <>
      <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 md:hidden">
        {opnames.map((opname) => (
          <li key={opname.id}>
            <Link
              to={`/opname/${opname.id}`}
              state={{ from: listUrl }}
              className="block px-4 py-3 transition-colors hover:bg-stone-200/40"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-stone-900">
                  {opname.opname_number}
                </p>
                <OpnameStatusBadge status={opname.status} />
              </div>
              <p className="mt-0.5 truncate text-xs text-stone-500">
                {formatDate(opname.opname_date)} · {opname.created_by.name}
              </p>
              <p className="mt-2 text-sm text-stone-600">
                {opname.items_count} produk · {differenceText(opname)}
              </p>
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
                Dibuat oleh
              </th>
              <th scope="col" className={`${HEAD_CELL} text-right`}>
                Produk
              </th>
              <th scope="col" className={HEAD_CELL}>
                Hasil
              </th>
              <th scope="col" className={HEAD_CELL}>
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {opnames.map((opname) => (
              <tr key={opname.id}>
                <td className={`${CELL} whitespace-nowrap`}>
                  <Link
                    to={`/opname/${opname.id}`}
                    state={{ from: listUrl }}
                    className="font-medium text-stone-900 underline-offset-2 hover:underline"
                  >
                    {opname.opname_number}
                  </Link>
                </td>
                <td className={`${CELL} whitespace-nowrap text-stone-700`}>
                  {formatDate(opname.opname_date)}
                </td>
                <td className={`${CELL} text-stone-700 wrap-anywhere`}>
                  {opname.created_by.name}
                </td>
                <td className={`${CELL} text-right text-stone-700`}>
                  {opname.items_count}
                </td>
                <td className={`${CELL} whitespace-nowrap text-stone-700`}>
                  {differenceText(opname)}
                </td>
                <td className={CELL}>
                  <OpnameStatusBadge status={opname.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default OpnameList;
