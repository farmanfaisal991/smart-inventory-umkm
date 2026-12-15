import { Link, useLocation } from "react-router";
import EmptyState from "../../components/ui/EmptyState";
import RestoreSupplierButton from "./RestoreSupplierButton";

const HEAD_CELL = "px-4 py-3 font-medium";
const CELL = "px-4 py-3";
const NAME_CLASS = "line-clamp-2 font-medium text-stone-900 wrap-anywhere";

function contactText(supplier) {
  const parts = [supplier.contact_name, supplier.phone].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "Kontak belum diisi";
}

function SupplierCard({ supplier }) {
  return (
    <>
      <p className="truncate text-sm font-medium text-stone-900">
        {supplier.name}
      </p>
      <p className="mt-0.5 truncate text-xs text-stone-500">
        {contactText(supplier)}
      </p>
    </>
  );
}

// archived: daftar supplier arsip. Baris tidak ditautkan ke detail karena detail
// supplier arsip menghasilkan 404; setiap baris memiliki tombol Pulihkan.
function SupplierList({
  suppliers,
  archived = false,
  onRestored,
  emptyMessage,
}) {
  const location = useLocation();
  // Alamat daftar beserta pencariannya; dipakai tombol kembali di halaman detail.
  const listUrl = `${location.pathname}${location.search}`;

  if (suppliers.length === 0) {
    return <EmptyState>{emptyMessage}</EmptyState>;
  }

  return (
    <>
      {/* HP: daftar kartu; kartu supplier aktif menjadi tautan ke detail */}
      <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 md:hidden">
        {suppliers.map((supplier) => (
          <li key={supplier.id}>
            {archived ? (
              <div className="px-4 py-3">
                <SupplierCard supplier={supplier} />
                <div className="mt-3">
                  <RestoreSupplierButton
                    supplier={supplier}
                    onRestored={onRestored}
                  />
                </div>
              </div>
            ) : (
              <Link
                to={`/suppliers/${supplier.id}`}
                state={{ from: listUrl }}
                className="block px-4 py-3 transition-colors hover:bg-stone-200/40"
              >
                <SupplierCard supplier={supplier} />
              </Link>
            )}
          </li>
        ))}
      </ul>

      {/* Layar md (768px) ke atas: tabel */}
      <div className="hidden overflow-x-auto rounded-lg border border-stone-200 md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs text-stone-500">
            <tr>
              <th scope="col" className={HEAD_CELL}>
                Supplier
              </th>
              <th scope="col" className={HEAD_CELL}>
                Kontak
              </th>
              <th scope="col" className={HEAD_CELL}>
                Telepon
              </th>
              <th scope="col" className={HEAD_CELL}>
                Email
              </th>
              {archived && (
                <th scope="col" className={HEAD_CELL}>
                  <span className="sr-only">Aksi</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {suppliers.map((supplier) => (
              <tr key={supplier.id}>
                <td className={CELL}>
                  {archived ? (
                    <p title={supplier.name} className={NAME_CLASS}>
                      {supplier.name}
                    </p>
                  ) : (
                    <Link
                      to={`/suppliers/${supplier.id}`}
                      state={{ from: listUrl }}
                      title={supplier.name}
                      className={`${NAME_CLASS} underline-offset-2 hover:underline`}
                    >
                      {supplier.name}
                    </Link>
                  )}
                </td>
                <td className={`${CELL} text-stone-700 wrap-anywhere`}>
                  {supplier.contact_name ?? "-"}
                </td>
                <td className={`${CELL} whitespace-nowrap text-stone-700`}>
                  {supplier.phone ?? "-"}
                </td>
                <td className={`${CELL} text-stone-700 wrap-anywhere`}>
                  {supplier.email ?? "-"}
                </td>
                {archived && (
                  <td className={`${CELL} text-right`}>
                    <RestoreSupplierButton
                      supplier={supplier}
                      onRestored={onRestored}
                    />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default SupplierList;
