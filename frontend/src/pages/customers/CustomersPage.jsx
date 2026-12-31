import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { HandCoins, Users } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { customerListKey, fetchCustomers } from "../../api/customers";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import SelectField from "../../components/ui/SelectField";
import useAuth from "../../hooks/useAuth";
import { formatCurrency, formatQuantity } from "../../utils/format";
import CustomerList from "./CustomerList";

// Nilai pilihan "Tampilkan" => parameter API.
const VIEW_OPTIONS = [
  { value: "", label: "Semua pelanggan" },
  { value: "outstanding", label: "Masih punya kasbon" },
  { value: "archived", label: "Diarsipkan" },
];

function buildParams(search, view, page) {
  const params = {};

  if (search) {
    params.search = search;
  }

  if (view === "outstanding") {
    params.balance = "outstanding";
  } else if (view === "archived") {
    params.status = "archived";
  }

  if (page > 1) {
    params.page = page;
  }

  return params;
}

function emptyMessage(meta, search, view) {
  if (meta.total > 0) {
    return "Tidak ada pelanggan di halaman ini.";
  }

  if (search) {
    return "Tidak ada pelanggan yang cocok dengan pencarian.";
  }

  if (view === "outstanding") {
    return "Semua kasbon sudah lunas.";
  }

  return view === "archived"
    ? "Tidak ada pelanggan yang diarsipkan."
    : "Belum ada pelanggan.";
}

function SummaryCard({ icon: Icon, label, value, tone }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-white p-4 shadow-sm">
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone}`}
      >
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-stone-500">{label}</p>
        <p className="text-lg font-bold tracking-tight text-stone-900">
          {value}
        </p>
      </div>
    </div>
  );
}

/**
 * Halaman Pelanggan & Kasbon (/customers).
 * Urutan tampilan: judul, ringkasan kasbon belum lunas, pencarian & pilihan tampilan,
 * daftar pelanggan dengan sisa kasbon, navigasi halaman. Filter disimpan di URL.
 */
function CustomersPage() {
  const { can } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get("search") ?? "";
  const view = searchParams.get("view") ?? "";
  const page = Number(searchParams.get("page")) || 1;
  const params = buildParams(search, view, page);
  const notice = location.state?.notice;

  const customersQuery = useQuery({
    queryKey: customerListKey(params),
    queryFn: ({ signal }) => fetchCustomers(params, signal),
    placeholderData: keepPreviousData,
  });

  const summary = customersQuery.data?.summary;

  function changeParams(changes) {
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);

        Object.entries(changes).forEach(([key, value]) => {
          if (value) {
            next.set(key, value);
          } else {
            next.delete(key);
          }
        });

        return next;
      },
      { replace: true },
    );
  }

  function handleFilterChange(changes) {
    changeParams({ ...changes, page: "" });
  }

  function handlePageChange(nextPage) {
    changeParams({ page: nextPage > 1 ? String(nextPage) : "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleRestored(message) {
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: { notice: message },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <PageHeader
        title="Pelanggan & Kasbon"
        description="Catat pelanggan yang belanja kasbon (bayar nanti) dan pembayaran cicilannya."
      />

      {can("customers.manage") && (
        <div className="mb-4 sm:w-48">
          <Button
            to="/customers/new"
            state={{ from: `${location.pathname}${location.search}` }}
          >
            Tambah pelanggan
          </Button>
        </div>
      )}

      {notice && (
        <div className="mb-4">
          <Alert type="success">{notice}</Alert>
        </div>
      )}

      {summary && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <SummaryCard
            icon={HandCoins}
            label="Total kasbon belum lunas"
            value={formatCurrency(summary.total_outstanding)}
            tone="bg-red-50 text-red-600"
          />
          <SummaryCard
            icon={Users}
            label="Pelanggan masih berutang"
            value={`${formatQuantity(summary.customer_count)} orang`}
            tone="bg-amber-50 text-amber-600"
          />
        </div>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_14rem] sm:items-end">
        <SearchField
          value={search}
          onSearch={(value) => handleFilterChange({ search: value })}
          placeholder="Cari nama atau telepon"
          label="Cari pelanggan"
        />
        <SelectField
          label="Tampilkan"
          name="view"
          value={view}
          onChange={(event) => handleFilterChange({ view: event.target.value })}
          options={VIEW_OPTIONS}
        />
      </div>

      {customersQuery.isPending && <LoadingState label="Memuat pelanggan..." />}

      {customersQuery.isError && (
        <ErrorState
          error={customersQuery.error}
          retrying={customersQuery.isFetching}
          onRetry={() => customersQuery.refetch()}
        />
      )}

      {customersQuery.isSuccess && (
        <div
          aria-busy={customersQuery.isPlaceholderData}
          className={`transition-opacity ${customersQuery.isPlaceholderData ? "opacity-60" : ""}`}
        >
          <CustomerList
            customers={customersQuery.data.data}
            archived={view === "archived"}
            onRestored={handleRestored}
            emptyMessage={emptyMessage(customersQuery.data.meta, search, view)}
          />
          {customersQuery.data.meta.total > 0 && (
            <Pagination
              meta={customersQuery.data.meta}
              itemLabel="pelanggan"
              disabled={customersQuery.isPlaceholderData}
              onPageChange={handlePageChange}
            />
          )}
        </div>
      )}
    </>
  );
}

export default CustomersPage;
