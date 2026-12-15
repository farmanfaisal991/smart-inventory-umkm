import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { fetchSuppliers, supplierListKey } from "../../api/suppliers";
import Alert from "../../components/ui/Alert";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import Pagination from "../../components/ui/Pagination";
import SearchField from "../../components/ui/SearchField";
import SelectField from "../../components/ui/SelectField";
import SupplierList from "./SupplierList";
import Button from "../../components/ui/Button";

const STATUS_OPTIONS = [
  { value: "", label: "Aktif" },
  { value: "archived", label: "Diarsipkan" },
];

// Parameter API: hanya yang terisi, ditambah nomor halaman bila lebih dari 1.
function buildParams(search, status, page) {
  const params = {};

  if (search) {
    params.search = search;
  }

  if (status) {
    params.status = status;
  }

  if (page > 1) {
    params.page = page;
  }

  return params;
}

// Pesan saat daftar kosong, dibedakan menurut penyebabnya.
function emptyMessage(meta, search, archived) {
  if (meta.total > 0) {
    return "Tidak ada supplier di halaman ini.";
  }

  if (search) {
    return "Tidak ada supplier yang cocok dengan pencarian.";
  }

  return archived
    ? "Tidak ada supplier yang diarsipkan."
    : "Belum ada supplier.";
}

/**
 * Halaman Supplier (/suppliers), hanya untuk owner dan admin.
 * Urutan tampilan: judul, pencarian & status, daftar supplier, navigasi halaman.
 * Pencarian, status, dan halaman disimpan di URL, mis. /suppliers?search=rina&page=2.
 */
function SuppliersPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get("search") ?? "";
  const status = searchParams.get("status") ?? "";
  const page = Number(searchParams.get("page")) || 1;
  const params = buildParams(search, status, page);
  const archivedView = status === "archived";
  // Pesan berhasil setelah memulihkan supplier.
  const notice = location.state?.notice;

  // Data dari server (TanStack Query): daftar supplier sesuai pencarian, status, dan halaman.
  const suppliersQuery = useQuery({
    queryKey: supplierListKey(params),
    queryFn: ({ signal }) => fetchSuppliers(params, signal),
    // Data sebelumnya tetap tampil selama data baru dimuat.
    placeholderData: keepPreviousData,
  });

  // replace: perubahan pencarian/status/halaman tidak menumpuk di riwayat tombol Back.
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

  // Hasil berubah, jadi kembali ke halaman pertama.
  function handleFilterChange(changes) {
    changeParams({ ...changes, page: "" });
  }

  function handlePageChange(nextPage) {
    changeParams({ page: nextPage > 1 ? String(nextPage) : "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Pesan disimpan di state riwayat; hilang saat pencarian atau status diubah.
  function handleRestored(message) {
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: { notice: message },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      {/* Judul dan deskripsi halaman */}
      <PageHeader
        title="Supplier"
        description="Data pemasok barang untuk dipakai saat pembelian."
      />

      <div className="mb-4 sm:w-48">
        <Button
          to="/suppliers/new"
          state={{ from: `${location.pathname}${location.search}` }}
        >
          Tambah supplier
        </Button>
      </div>

      {notice && (
        <div className="mb-4">
          <Alert type="success">{notice}</Alert>
        </div>
      )}

      {/* Pencarian dan pilihan status (aktif atau diarsipkan) */}
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_12rem] sm:items-end">
        <SearchField
          value={search}
          onSearch={(value) => handleFilterChange({ search: value })}
          placeholder="Cari nama, kontak, atau telepon"
          label="Cari supplier"
        />
        <SelectField
          label="Status"
          name="status"
          value={status}
          onChange={(event) =>
            handleFilterChange({ status: event.target.value })
          }
          options={STATUS_OPTIONS}
        />
      </div>

      {/* Memuat data pertama kali */}
      {suppliersQuery.isPending && <LoadingState label="Memuat supplier..." />}

      {/* Gagal memuat: pesan error dan tombol Coba lagi */}
      {suppliersQuery.isError && (
        <ErrorState
          error={suppliersQuery.error}
          retrying={suppliersQuery.isFetching}
          onRetry={() => suppliersQuery.refetch()}
        />
      )}

      {/* Daftar supplier dan navigasi halaman; dibuat pudar saat data baru dimuat */}
      {suppliersQuery.isSuccess && (
        <div
          aria-busy={suppliersQuery.isPlaceholderData}
          className={`transition-opacity ${suppliersQuery.isPlaceholderData ? "opacity-60" : ""}`}
        >
          <SupplierList
            suppliers={suppliersQuery.data.data}
            archived={archivedView}
            onRestored={handleRestored}
            emptyMessage={emptyMessage(
              suppliersQuery.data.meta,
              search,
              archivedView,
            )}
          />
          {suppliersQuery.data.meta.total > 0 && (
            <Pagination
              meta={suppliersQuery.data.meta}
              itemLabel="supplier"
              disabled={suppliersQuery.isPlaceholderData}
              onPageChange={handlePageChange}
            />
          )}
        </div>
      )}
    </>
  );
}

export default SuppliersPage;
