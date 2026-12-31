import { Link, useLocation } from "react-router";
import EmptyState from "../../components/ui/EmptyState";
import BalanceText from "./BalanceText";
import { creditLimitText } from "./customerText";
import RestoreCustomerButton from "./RestoreCustomerButton";

const HEAD_CELL = "px-4 py-3 font-medium";
const CELL = "px-4 py-3";
const NAME_CLASS = "line-clamp-2 font-medium text-stone-900 wrap-anywhere";

/**
 * Daftar pelanggan: kartu di HP, tabel mulai layar md.
 * archived: pelanggan arsip tidak ditautkan ke detail (404) dan punya tombol Pulihkan.
 */
function CustomerList({ customers, archived = false, onRestored, emptyMessage }) {
  const location = useLocation();
  const listUrl = `${location.pathname}${location.search}`;

  if (customers.length === 0) {
    return <EmptyState>{emptyMessage}</EmptyState>;
  }

  return (
    <>
      <ul className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white md:hidden">
        {customers.map((customer) => {
          const content = (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-stone-900">
                  {customer.name}
                </p>
                <p className="mt-0.5 truncate text-xs text-stone-500">
                  {customer.phone ?? "Telepon belum diisi"}
                </p>
              </div>
              <BalanceText balance={customer.balance} className="text-sm" />
            </div>
          );

          return (
            <li key={customer.id}>
              {archived ? (
                <div className="px-4 py-3">
                  {content}
                  <div className="mt-3">
                    <RestoreCustomerButton
                      customer={customer}
                      onRestored={onRestored}
                    />
                  </div>
                </div>
              ) : (
                <Link
                  to={`/customers/${customer.id}`}
                  state={{ from: listUrl }}
                  className="block px-4 py-3 transition-colors hover:bg-stone-50"
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      <div className="hidden overflow-x-auto rounded-lg border border-stone-200 bg-white md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs text-stone-500">
            <tr>
              <th scope="col" className={HEAD_CELL}>
                Pelanggan
              </th>
              <th scope="col" className={HEAD_CELL}>
                Telepon
              </th>
              <th scope="col" className={`${HEAD_CELL} text-right`}>
                Sisa kasbon
              </th>
              <th scope="col" className={`${HEAD_CELL} text-right`}>
                Batas kasbon
              </th>
              {archived && (
                <th scope="col" className={HEAD_CELL}>
                  <span className="sr-only">Aksi</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {customers.map((customer) => (
              <tr key={customer.id} className="hover:bg-stone-50/70">
                <td className={CELL}>
                  {archived ? (
                    <p className={NAME_CLASS}>{customer.name}</p>
                  ) : (
                    <Link
                      to={`/customers/${customer.id}`}
                      state={{ from: listUrl }}
                      className={`${NAME_CLASS} underline-offset-2 hover:underline`}
                    >
                      {customer.name}
                    </Link>
                  )}
                </td>
                <td className={`${CELL} whitespace-nowrap text-stone-700`}>
                  {customer.phone ?? "-"}
                </td>
                <td className={`${CELL} text-right`}>
                  <BalanceText balance={customer.balance} />
                </td>
                <td className={`${CELL} text-right whitespace-nowrap text-stone-700`}>
                  {creditLimitText(customer)}
                </td>
                {archived && (
                  <td className={`${CELL} text-right`}>
                    <RestoreCustomerButton
                      customer={customer}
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

export default CustomerList;
