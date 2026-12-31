import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { customerListKey, fetchCustomers } from "../../api/customers";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import SearchField from "../../components/ui/SearchField";
import { formatCurrency } from "../../utils/format";
import BalanceText from "./BalanceText";
import { creditLimitText, remainingLimit } from "./customerText";

// Jumlah pelanggan yang ditampilkan sekaligus; pelanggan lain dicari lewat kotak pencarian.
const RESULT_LIMIT = 6;

const CHANGE_BUTTON_CLASS = [
  "shrink-0 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium",
  "text-stone-800 transition-colors hover:bg-stone-50",
].join(" ");

function SelectedCustomer({ customer, onClear }) {
  const available = remainingLimit(customer);

  return (
    <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3">
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium text-stone-900">{customer.name}</p>
        <p className="mt-0.5 text-stone-600">
          Sisa kasbon <BalanceText balance={customer.balance} />
        </p>
        <p className="mt-0.5 text-xs text-stone-500">
          Batas {creditLimitText(customer)}
          {available !== null && ` · masih bisa ${formatCurrency(available)}`}
        </p>
      </div>
      <button type="button" onClick={onClear} className={CHANGE_BUTTON_CLASS}>
        Ganti
      </button>
    </div>
  );
}

/**
 * Pemilih pelanggan untuk penjualan kasbon (hanya pelanggan aktif).
 * Tampilan: kotak pencarian dan daftar pelanggan beserta sisa kasbonnya, atau kartu
 * pelanggan terpilih dengan tombol Ganti.
 */
function CustomerPicker({ customer, onSelect, onClear, error }) {
  const [search, setSearch] = useState("");
  const params = { per_page: RESULT_LIMIT };

  if (search) {
    params.search = search;
  }

  const customersQuery = useQuery({
    queryKey: customerListKey(params),
    queryFn: ({ signal }) => fetchCustomers(params, signal),
    placeholderData: keepPreviousData,
    enabled: !customer,
  });

  const customers = customersQuery.data?.data ?? [];

  return (
    <div className="space-y-3">
      {customer ? (
        <SelectedCustomer customer={customer} onClear={onClear} />
      ) : (
        <>
          <SearchField
            value={search}
            onSearch={setSearch}
            placeholder="Cari nama atau telepon pelanggan"
            label="Cari pelanggan"
          />

          {customersQuery.isPending && (
            <LoadingState label="Memuat pelanggan..." />
          )}

          {customersQuery.isError && (
            <ErrorState
              error={customersQuery.error}
              retrying={customersQuery.isFetching}
              onRetry={() => customersQuery.refetch()}
            />
          )}

          {customersQuery.isSuccess && customers.length === 0 && (
            <p className="text-sm text-stone-500">
              {search
                ? "Tidak ada pelanggan yang cocok."
                : "Belum ada pelanggan. Pemilik atau admin dapat menambahkannya di menu Pelanggan & Kasbon."}
            </p>
          )}

          {customers.length > 0 && (
            <ul
              aria-label="Pilih pelanggan"
              className="divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white"
            >
              {customers.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors hover:bg-stone-50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-stone-900">
                        {item.name}
                      </span>
                      <span className="block truncate text-xs text-stone-500">
                        {item.phone ?? "Telepon belum diisi"}
                      </span>
                    </span>
                    <BalanceText balance={item.balance} className="text-sm" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export default CustomerPicker;
