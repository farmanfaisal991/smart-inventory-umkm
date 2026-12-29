import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { fetchOpname, opnameDetailKey } from "../../api/opname";
import Alert from "../../components/ui/Alert";
import BackLink from "../../components/ui/BackLink";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import TextLink from "../../components/ui/TextLink";
import useAuth from "../../hooks/useAuth";
import { dateInTimeZone, formatDate, formatDateTime } from "../../utils/date";
import { formatQuantity } from "../../utils/format";
import CompleteOpnameConfirm from "./CompleteOpnameConfirm";
import DeleteOpnameConfirm from "./DeleteOpnameConfirm";
import OpnameDifference from "./OpnameDifference";
import OpnameStatusBadge from "./OpnameStatusBadge";
import { isSameStock } from "./opnameStock";

const SECTION_CLASS = "rounded-lg border border-stone-200 p-4";
const HEAD_CELL = "py-3 font-medium";
const CELL = "py-3 align-top";
const WARNING_CLASS =
  "rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800";

// Draft yang stok produknya sudah berubah sejak dihitung akan ditolak saat disesuaikan.
function changedItems(opname) {
  if (opname.status.value !== "draft") {
    return [];
  }

  return opname.items.filter(
    (item) => !isSameStock(item.product.current_stock, item.system_stock),
  );
}

function userAndTime(user, time, timeZone) {
  return `${user?.name ?? "-"} · ${formatDateTime(time, timeZone)}`;
}

function DetailItem({ label, children }) {
  return (
    <div>
      <dt className="text-stone-500">{label}</dt>
      <dd className="mt-0.5 font-medium whitespace-pre-line text-stone-900 wrap-anywhere">
        {children}
      </dd>
    </div>
  );
}

function ProductName({ product }) {
  return (
    <>
      <span className="font-medium text-stone-900 wrap-anywhere">
        {product.name}
      </span>
      {product.is_archived && (
        <span className="ml-2 align-middle">
          <Badge>Diarsipkan</Badge>
        </span>
      )}
    </>
  );
}

// Keterangan untuk draft yang stok produknya berubah sejak dihitung.
function CurrentStockNote({ item, isDraft }) {
  if (!isDraft || isSameStock(item.product.current_stock, item.system_stock)) {
    return null;
  }

  return (
    <p className="text-xs text-amber-800">
      Stok sistem kini {formatQuantity(item.product.current_stock)}{" "}
      {item.product.unit}
    </p>
  );
}

// Daftar produk: kartu di HP, tabel mulai layar md.
function OpnameItems({ opname }) {
  const isDraft = opname.status.value === "draft";

  return (
    <section className={`${SECTION_CLASS} md:col-span-2 md:self-start`}>
      <h2 className="text-sm text-stone-500">
        Produk dihitung ({opname.items.length})
      </h2>

      <ul className="mt-1 divide-y divide-stone-200 md:hidden">
        {opname.items.map((item) => (
          <li key={item.id} className="py-3 text-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0">
                <ProductName product={item.product} />
              </p>
              <OpnameDifference
                value={item.difference}
                unit={item.product.unit}
              />
            </div>
            <p className="mt-0.5 text-xs text-stone-500">
              {item.product.sku} · Sistem {formatQuantity(item.system_stock)} →
              Fisik {formatQuantity(item.physical_stock)} {item.product.unit}
            </p>
            <CurrentStockNote item={item} isDraft={isDraft} />
            {item.reason && (
              <p className="mt-1 whitespace-pre-line text-stone-700">
                {item.reason}
              </p>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-1 hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-stone-200 text-xs text-stone-500">
            <tr>
              <th scope="col" className={HEAD_CELL}>
                Produk
              </th>
              <th scope="col" className={`${HEAD_CELL} pl-4 text-right`}>
                Stok sistem
              </th>
              <th scope="col" className={`${HEAD_CELL} pl-4 text-right`}>
                Stok fisik
              </th>
              <th scope="col" className={`${HEAD_CELL} pl-4 text-right`}>
                Selisih
              </th>
              <th scope="col" className={`${HEAD_CELL} pl-4`}>
                Alasan
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {opname.items.map((item) => (
              <tr key={item.id}>
                <td className={CELL}>
                  <ProductName product={item.product} />
                  <p className="text-xs text-stone-500">{item.product.sku}</p>
                </td>
                <td
                  className={`${CELL} pl-4 text-right whitespace-nowrap text-stone-700`}
                >
                  {formatQuantity(item.system_stock)} {item.product.unit}
                  <CurrentStockNote item={item} isDraft={isDraft} />
                </td>
                <td
                  className={`${CELL} pl-4 text-right whitespace-nowrap text-stone-700`}
                >
                  {formatQuantity(item.physical_stock)} {item.product.unit}
                </td>
                <td className={`${CELL} pl-4 text-right`}>
                  <OpnameDifference
                    value={item.difference}
                    unit={item.product.unit}
                  />
                </td>
                <td
                  className={`${CELL} pl-4 whitespace-pre-line text-stone-700 wrap-anywhere`}
                >
                  {item.reason || "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// Rincian dan jejak pengguna pada zona waktu toko, serta tautan ke Riwayat Stok.
function OpnameInfo({ opname, timeZone, canViewMovements }) {
  const adjustedDate = opname.completed_at
    ? dateInTimeZone(opname.completed_at, timeZone)
    : null;

  return (
    <section className={`${SECTION_CLASS} md:self-start`}>
      <h2 className="text-sm text-stone-500">Rincian</h2>
      <dl className="mt-3 space-y-3 text-sm">
        <DetailItem label="Hasil">
          {opname.difference_count > 0
            ? `${opname.difference_count} dari ${opname.items_count} produk berbeda`
            : "Semua produk sesuai"}
        </DetailItem>
        <DetailItem label="Catatan">{opname.notes || "-"}</DetailItem>
        <DetailItem label="Dibuat">
          {userAndTime(opname.created_by, opname.created_at, timeZone)}
        </DetailItem>
        {opname.completed_at && (
          <DetailItem label="Disesuaikan">
            {userAndTime(opname.completed_by, opname.completed_at, timeZone)}
          </DetailItem>
        )}
      </dl>

      {adjustedDate && opname.difference_count > 0 && canViewMovements && (
        <p className="mt-4 text-sm">
          <TextLink
            to={`/movements?type=adjustment&date_from=${adjustedDate}&date_to=${adjustedDate}`}
          >
            Lihat penyesuaian di Riwayat Stok
          </TextLink>
        </p>
      )}
    </section>
  );
}

/**
 * Halaman detail opname (/opname/:opnameId), hanya untuk owner dan admin.
 * Urutan tampilan: nomor, status, tombol aksi (draft), daftar produk, rincian.
 */
function OpnameDetailPage() {
  const { opnameId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { can, business } = useAuth();
  // Dialog yang sedang terbuka: "complete", "delete", atau null.
  const [dialog, setDialog] = useState(null);

  const backTo = location.state?.from ?? "/opname";
  const notice = location.state?.notice;

  const opnameQuery = useQuery({
    queryKey: opnameDetailKey(opnameId),
    queryFn: ({ signal }) => fetchOpname(opnameId, signal),
  });

  // 404: opname tidak ada, sudah dihapus, atau milik toko lain.
  const notFound = opnameQuery.error?.response?.status === 404;
  const opname = opnameQuery.data;
  const changed = opname ? changedItems(opname) : [];

  function handleCompleted(message) {
    setDialog(null);
    navigate(location.pathname, {
      replace: true,
      state: { from: backTo, notice: message },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleDeleted(message) {
    setDialog(null);
    navigate(backTo, { replace: true, state: { notice: message } });
  }

  return (
    <>
      <BackLink to={backTo}>Daftar opname</BackLink>

      {notice && (
        <div className="mb-4">
          <Alert type="success">{notice}</Alert>
        </div>
      )}

      {opnameQuery.isPending && <LoadingState label="Memuat opname..." />}

      {notFound && <EmptyState>Opname tidak ditemukan.</EmptyState>}

      {opnameQuery.isError && !notFound && (
        <ErrorState
          error={opnameQuery.error}
          retrying={opnameQuery.isFetching}
          onRetry={() => opnameQuery.refetch()}
        />
      )}

      {opname && (
        <>
          <PageHeader
            title={opname.opname_number}
            description={`${formatDate(opname.opname_date)} · ${opname.items_count} produk`}
          />

          <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1">
            <OpnameStatusBadge status={opname.status} />
            <p className="text-sm text-stone-500">
              {opname.status.value === "draft"
                ? "Stok belum berubah sampai opname disesuaikan."
                : "Stok sudah disesuaikan dengan hasil hitung fisik."}
            </p>
          </div>

          {changed.length > 0 && (
            <p className={`${WARNING_CLASS} mb-4`}>
              Stok {changed.length} produk berubah sejak dihitung. Pilih Ubah
              untuk menghitung ulang sebelum menyesuaikan stok.
            </p>
          )}

          {opname.status.value === "draft" && (
            <div className="mb-4 grid grid-cols-2 gap-2 sm:flex">
              <Button
                className="col-span-2 sm:w-44"
                onClick={() => setDialog("complete")}
              >
                Sesuaikan stok
              </Button>
              <Button
                variant="secondary"
                className="sm:w-32"
                to={`/opname/${opname.id}/edit`}
                state={{ from: backTo }}
              >
                Ubah
              </Button>
              <Button
                variant="secondary"
                className="sm:w-36"
                onClick={() => setDialog("delete")}
              >
                Hapus draft
              </Button>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <OpnameItems opname={opname} />
            <OpnameInfo
              opname={opname}
              timeZone={business.timezone}
              canViewMovements={can("stock.record")}
            />
          </div>

          <Modal
            open={dialog === "complete"}
            title={`Sesuaikan stok ${opname.opname_number}`}
            onClose={() => setDialog(null)}
          >
            <CompleteOpnameConfirm
              opname={opname}
              onCancel={() => setDialog(null)}
              onCompleted={handleCompleted}
            />
          </Modal>

          <Modal
            open={dialog === "delete"}
            title={`Hapus draft ${opname.opname_number}`}
            onClose={() => setDialog(null)}
          >
            <DeleteOpnameConfirm
              opname={opname}
              onCancel={() => setDialog(null)}
              onDeleted={handleDeleted}
            />
          </Modal>
        </>
      )}
    </>
  );
}

export default OpnameDetailPage;
