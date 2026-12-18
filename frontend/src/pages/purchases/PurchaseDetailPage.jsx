import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { fetchPurchase, purchaseDetailKey } from "../../api/purchases";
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
import { formatDate, formatDateTime } from "../../utils/date";
import { formatCurrency, formatQuantity } from "../../utils/format";
import CancelPurchaseConfirm from "./CancelPurchaseConfirm";
import CompletePurchaseConfirm from "./CompletePurchaseConfirm";
import PurchaseStatusBadge from "./PurchaseStatusBadge";

const SECTION_CLASS = "rounded-lg border border-stone-200 p-4";
const HEAD_CELL = "py-3 font-medium";
const CELL = "py-3";

// Keterangan dampak stok di samping badge status.
function stockNote(purchase) {
  if (purchase.status.value === "draft") {
    return "Stok belum bertambah sampai pembelian diselesaikan.";
  }

  if (purchase.status.value === "completed") {
    return "Stok sudah bertambah.";
  }

  return purchase.completed_at
    ? "Stok sudah dikembalikan."
    : "Dibatalkan sebelum diselesaikan; stok tidak berubah.";
}

// "Nama · 16 Des 2026, 14.09"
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

// Supplier aktif ditautkan ke detailnya; supplier arsip hanya ditampilkan (detailnya 404).
function SupplierValue({ supplier }) {
  if (!supplier) {
    return "Tanpa supplier";
  }

  if (supplier.is_archived) {
    return (
      <>
        {supplier.name}{" "}
        <span className="align-middle">
          <Badge>Diarsipkan</Badge>
        </span>
      </>
    );
  }

  return <TextLink to={`/suppliers/${supplier.id}`}>{supplier.name}</TextLink>;
}

// Daftar barang: kartu di HP, tabel mulai layar md, lalu total.
function PurchaseItems({ purchase }) {
  return (
    <section className={`${SECTION_CLASS} md:col-span-2 md:self-start`}>
      <h2 className="text-sm text-stone-500">
        Barang ({purchase.items.length})
      </h2>

      <ul className="mt-1 divide-y divide-stone-200 md:hidden">
        {purchase.items.map((item) => (
          <li key={item.id} className="py-3">
            <p className="text-sm">
              <ProductName product={item.product} />
            </p>
            <p className="mt-0.5 text-xs text-stone-500">{item.product.sku}</p>
            <div className="mt-1 flex items-baseline justify-between gap-3 text-sm">
              <p className="text-stone-600">
                {formatQuantity(item.quantity)} {item.product.unit} ×{" "}
                {formatCurrency(item.unit_price)}
              </p>
              <p className="shrink-0 font-medium text-stone-900">
                {formatCurrency(item.subtotal)}
              </p>
            </div>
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
                Jumlah
              </th>
              <th scope="col" className={`${HEAD_CELL} pl-4 text-right`}>
                Harga satuan
              </th>
              <th scope="col" className={`${HEAD_CELL} pl-4 text-right`}>
                Subtotal
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {purchase.items.map((item) => (
              <tr key={item.id}>
                <td className={CELL}>
                  <ProductName product={item.product} />
                  <p className="text-xs text-stone-500">{item.product.sku}</p>
                </td>
                <td
                  className={`${CELL} pl-4 text-right whitespace-nowrap text-stone-700`}
                >
                  {formatQuantity(item.quantity)} {item.product.unit}
                </td>
                <td
                  className={`${CELL} pl-4 text-right whitespace-nowrap text-stone-700`}
                >
                  {formatCurrency(item.unit_price)}
                </td>
                <td
                  className={`${CELL} pl-4 text-right whitespace-nowrap text-stone-900`}
                >
                  {formatCurrency(item.subtotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-stone-200 pt-3">
        <p className="text-sm text-stone-500">Total</p>
        <p className="text-lg font-semibold tracking-tight text-stone-900">
          {formatCurrency(purchase.total_amount)}
        </p>
      </div>
    </section>
  );
}

// Rincian dan jejak pengguna (dibuat, diselesaikan, dibatalkan) pada zona waktu toko.
function PurchaseInfo({ purchase, timeZone }) {
  return (
    <section className={`${SECTION_CLASS} md:self-start`}>
      <h2 className="text-sm text-stone-500">Rincian</h2>
      <dl className="mt-3 space-y-3 text-sm">
        <DetailItem label="Supplier">
          <SupplierValue supplier={purchase.supplier} />
        </DetailItem>
        <DetailItem label="Tanggal pembelian">
          {formatDate(purchase.purchase_date)}
        </DetailItem>
        <DetailItem label="Catatan">{purchase.notes || "-"}</DetailItem>
        <DetailItem label="Dibuat">
          {userAndTime(purchase.created_by, purchase.created_at, timeZone)}
        </DetailItem>
        {purchase.completed_at && (
          <DetailItem label="Diselesaikan">
            {userAndTime(
              purchase.completed_by,
              purchase.completed_at,
              timeZone,
            )}
          </DetailItem>
        )}
        {purchase.cancelled_at && (
          <>
            <DetailItem label="Dibatalkan">
              {userAndTime(
                purchase.cancelled_by,
                purchase.cancelled_at,
                timeZone,
              )}
            </DetailItem>
            <DetailItem label="Alasan pembatalan">
              {purchase.cancel_reason || "-"}
            </DetailItem>
          </>
        )}
      </dl>
    </section>
  );
}

// Tombol sesuai status: draft (Selesaikan, Ubah, Batalkan); selesai (Batalkan, khusus izin
// purchases.cancel_completed); dibatalkan tidak memiliki aksi.
function PurchaseActions({ purchase, canCancelCompleted, backTo, onOpen }) {
  const status = purchase.status.value;

  if (status === "draft") {
    return (
      <div className="mb-4 grid grid-cols-2 gap-2 sm:flex">
        <Button
          className="col-span-2 sm:w-40"
          onClick={() => onOpen("complete")}
        >
          Selesaikan
        </Button>
        <Button
          variant="secondary"
          className="sm:w-40"
          to={`/purchases/${purchase.id}/edit`}
          state={{ from: backTo }}
        >
          Ubah
        </Button>
        <Button
          variant="secondary"
          className="sm:w-40"
          onClick={() => onOpen("cancel")}
        >
          Batalkan
        </Button>
      </div>
    );
  }

  if (status === "completed" && canCancelCompleted) {
    return (
      <div className="mb-4 sm:w-40">
        <Button variant="secondary" onClick={() => onOpen("cancel")}>
          Batalkan
        </Button>
      </div>
    );
  }

  if (status === "completed") {
    return (
      <p className="mb-4 text-sm text-stone-500">
        Pembatalan pembelian yang sudah selesai hanya dapat dilakukan pemilik
        toko.
      </p>
    );
  }

  return null;
}

/**
 * Halaman detail pembelian (/purchases/:purchaseId), hanya untuk owner dan admin.
 * Urutan tampilan: nomor, status, tombol aksi, daftar barang dan total, rincian.
 */
function PurchaseDetailPage() {
  const { purchaseId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { can, business } = useAuth();
  // Dialog yang sedang terbuka: "complete", "cancel", atau null.
  const [dialog, setDialog] = useState(null);

  // Kembali ke daftar beserta filter terakhir; jika dibuka langsung, ke /purchases.
  const backTo = location.state?.from ?? "/purchases";
  const notice = location.state?.notice;

  const purchaseQuery = useQuery({
    queryKey: purchaseDetailKey(purchaseId),
    queryFn: ({ signal }) => fetchPurchase(purchaseId, signal),
  });

  // 404: pembelian tidak ada atau milik toko lain.
  const notFound = purchaseQuery.error?.response?.status === 404;
  const purchase = purchaseQuery.data;

  // Pesan hasil Selesaikan/Batalkan disimpan di state riwayat, sama seperti halaman lain.
  function handleDone(message) {
    setDialog(null);
    navigate(location.pathname, {
      replace: true,
      state: { from: backTo, notice: message },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <>
      <BackLink to={backTo}>Daftar pembelian</BackLink>

      {notice && (
        <div className="mb-4">
          <Alert type="success">{notice}</Alert>
        </div>
      )}

      {purchaseQuery.isPending && <LoadingState label="Memuat pembelian..." />}

      {notFound && <EmptyState>Pembelian tidak ditemukan.</EmptyState>}

      {purchaseQuery.isError && !notFound && (
        <ErrorState
          error={purchaseQuery.error}
          retrying={purchaseQuery.isFetching}
          onRetry={() => purchaseQuery.refetch()}
        />
      )}

      {purchase && (
        <>
          <PageHeader
            title={purchase.po_number}
            description={`${formatDate(purchase.purchase_date)} · ${purchase.supplier?.name ?? "Tanpa supplier"}`}
          />

          <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1">
            <PurchaseStatusBadge status={purchase.status} />
            <p className="text-sm text-stone-500">{stockNote(purchase)}</p>
          </div>

          <PurchaseActions
            purchase={purchase}
            canCancelCompleted={can("purchases.cancel_completed")}
            backTo={backTo}
            onOpen={setDialog}
          />

          <div className="grid gap-4 md:grid-cols-3">
            <PurchaseItems purchase={purchase} />
            <PurchaseInfo purchase={purchase} timeZone={business.timezone} />
          </div>

          <Modal
            open={dialog === "complete"}
            title={`Selesaikan ${purchase.po_number}`}
            onClose={() => setDialog(null)}
          >
            <CompletePurchaseConfirm
              purchase={purchase}
              onCancel={() => setDialog(null)}
              onCompleted={handleDone}
            />
          </Modal>

          <Modal
            open={dialog === "cancel"}
            title={`Batalkan ${purchase.po_number}`}
            onClose={() => setDialog(null)}
          >
            <CancelPurchaseConfirm
              purchase={purchase}
              onCancel={() => setDialog(null)}
              onCancelled={handleDone}
            />
          </Modal>
        </>
      )}
    </>
  );
}

export default PurchaseDetailPage;
