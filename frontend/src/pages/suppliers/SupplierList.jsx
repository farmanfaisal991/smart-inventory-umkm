import EmptyState from "../../components/ui/EmptyState";
import RestoreSupplierButton from "./RestoreSupplierButton";

const HEAD_CELL = "px-4 py-3 font-medium";
const CELL = "px-4 py-3";

function contactText(supplier) {
  const parts = [supplier.contact_name, supplier.phone].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : "Kontak belum diisi";
}

// archived: daftar supplier arsip; setiap baris memiliki tombol Pulihkan.
function SupplierList({
  suppliers,
  archived = false,
  onRestored,
  emptyMessage,
}) {
  if (suppliers.length === 0) {
    return <EmptyState>{emptyMessage}</EmptyState>;
  }

  return (
    <>
      {/* HP: daftar kartu */}
      <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 md:hidden">
        {suppliers.map((supplier) => (
          <li key={supplier.id} className="px-4 py-3">
            <p className="truncate text-sm font-medium text-stone-900">
              {supplier.name}
            </p>
            <p className="mt-0.5 truncate text-xs text-stone-500">
              {contactText(supplier)}
            </p>
            {archived && (
              <div className="mt-3">
                <RestoreSupplierButton
                  supplier={supplier}
                  onRestored={onRestored}
                />
              </div>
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
                  <p
                    title={supplier.name}
                    className="line-clamp-2 font-medium text-stone-900 wrap-anywhere"
                  >
                    {supplier.name}
                  </p>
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