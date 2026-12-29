import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocation, useSearchParams } from "react-router";
import { fetchOpnames, opnameListKey } from "../../api/opname";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import SelectField from "../../components/ui/SelectField";
import OpnameList from "./OpnameList";

const STATUS_OPTIONS = [
  { value: "", label: "Semua status" },
  { value: "draft", label: "Draft" },
  { value: "completed", label: "Selesai" },
];

const FILTER_KEYS = ["search", "status"];

function buildParams(filters, page) {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== ""),
  );

  if (page > 1) {
    params.page = page;
  }

  return params;
}

function emptyMessage(meta, filters) {
  if (meta.total > 0) {
    return "Tidak ada opname di halaman ini.";
  }

  return filters.search || filters.status
    ? "Tidak ada opname yang cocok dengan pencarian atau filter."
    : "Belum ada stock opname. Mulai opname untuk mencocokkan stok aplikasi dengan stok di toko.";
}

/**
 * Halaman Stock Opname (/opname), hanya untuk owner dan admin.
 * Filter disimpan di URL, mis. /opname?status=draft&page=2.
 */
function OpnamesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  // Pesan dari halaman lain, mis. setelah draft dihapus.
  const notice = location.state?.notice;

  const filters = Object.fromEntries(
    FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? ""]),
  );
  const page = Number(searchParams.get("page")) || 1;
  const params = buildParams(filters, page);

  const opnamesQuery = useQuery({
    queryKey: opnameListKey(params),
    queryFn: ({ signal }) => fetchOpnames(params, signal),
    placeholderData: keepPreviousData,
  });

  // replace: perubahan filter dan halaman tidak menumpuk di riwayat tombol Back.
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

  return (
    <>
      <PageHeader
        title="Stock Opname"
        description="Cocokkan stok di aplikasi dengan hasil hitung fisik di toko. Stok baru berubah setelah opname disesuaikan."
      />

      <div className="mb-4 sm:w-48">
        <Button
          to="/opname/new"
          state={{ from: `${location.pathname}${location.search}` }}
        >
          Mulai opname
        </Button>
      </div>

      {notice && (
        <div className="mb-4">
          <Alert type="success">{notice}</Alert>
        </div>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_12rem] sm:items-end">
        <SearchField
          value={filters.search}
          onSearch={(value) => handleFilterChange({ search: value })}
          placeholder="Cari nomor opname"
          label="Cari opname"
        />
        <SelectField
          label="Status"
          name="status"
          value={filters.status}
          onChange={(event) =>
            handleFilterChange({ status: event.target.value })
          }
          options={STATUS_OPTIONS}
        />
      </div>

      {opnamesQuery.isPending && <LoadingState label="Memuat opname..." />}

      {opnamesQuery.isError && (
        <ErrorState
          error={opnamesQuery.error}
          retrying={opnamesQuery.isFetching}
          onRetry={() => opnamesQuery.refetch()}
        />
      )}

      {opnamesQuery.isSuccess && (
        <div
          aria-busy={opnamesQuery.isPlaceholderData}
          className={`transition-opacity ${opnamesQuery.isPlaceholderData ? "opacity-60" : ""}`}
        >
          <OpnameList
            opnames={opnamesQuery.data.data}
            emptyMessage={emptyMessage(opnamesQuery.data.meta, filters)}
          />
          {opnamesQuery.data.meta.total > 0 && (
            <Pagination
              meta={opnamesQuery.data.meta}
              itemLabel="opname"
              disabled={opnamesQuery.isPlaceholderData}
              onPageChange={handlePageChange}
            />
          )}
        </div>
      )}
    </>
  );
}

export default OpnamesPage;
