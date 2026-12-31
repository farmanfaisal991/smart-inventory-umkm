import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { fetchSale, saleDetailKey } from "../../api/sales";
import Alert from "../../components/ui/Alert";
import BackLink from "../../components/ui/BackLink";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import { formatDate, formatDateTime } from "../../utils/date";
import { formatCurrency, formatQuantity } from "../../utils/format";
import CancelSaleConfirm from "./CancelSaleConfirm";
import SaleStatusBadge from "./SaleStatusBadge";

const SECTION_CLASS = "rounded-lg border border-stone-200 p-4";
const HEAD_CELL = "py-3 font-medium";
const CELL = "py-3";

// Nama pembeli boleh dikosongkan saat mencatat nota.
function customerName(sale) {
  return sale.customer_name || "Pembeli umum";
}

// "Nama · 19 Des 2026, 10.15"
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

// Produk yang sudah diarsipkan tetap tampil di nota lama, ditandai badge.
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

// estimated_profit hanya dikirim untuk role dengan izin products.view_cost; nota yang
// dibatalkan tidak menghasilkan laba sehingga tidak ditampilkan.
function ProfitSummary({ sale }) {
  if (
    sale.estimated_profit === undefined ||
    sale.status.value !== "completed"
  ) {
    return null;
  }

  const isLoss = Number(sale.estimated_profit) < 0;

  return (
    <div className="mt-2 flex items-baseline justify-between gap-3">
      <div>
        <p className="text-sm text-stone-500">Perkiraan laba</p>
        <p className="text-xs text-stone-500">
          Total dikurangi harga beli saat penjualan.
        </p>
      </div>
      <p
        className={`shrink-0 text-sm font-medium ${isLoss ? "text-red-700" : "text-stone-900"}`}
      >
        {formatCurrency(sale.estimated_profit)}
      </p>
    </div>
  );
}

// Daftar barang: kartu di HP, tabel mulai layar md, lalu total dan perkiraan laba.
function SaleItems({ sale }) {
  return (
    <section className={`${SECTION_CLASS} md:col-span-2 md:self-start`}>
      <h2 className="text-sm text-stone-500">Barang ({sale.items.length})</h2>

      <ul className="mt-1 divide-y divide-stone-200 md:hidden">
        {sale.items.map((item) => (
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
                Harga jual
              </th>
              <th scope="col" className={`${HEAD_CELL} pl-4 text-right`}>
                Subtotal
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {sale.items.map((item) => (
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
          {formatCurrency(sale.total_amount)}
        </p>
      </div>

      <ProfitSummary sale={sale} />
    </section>
  );
}

// Kasbon menautkan ke halaman pelanggan (sisa kasbon dan pembayarannya).
function PaymentMethod({ sale, canViewCustomers }) {
  if (sale.payment_method.value !== "kasbon") {
    return sale.payment_method.label;
  }

  const customer = sale.customer;

  return (
    <>
      Kasbon ·{" "}
      {customer && canViewCustomers && !customer.is_archived ? (
        <Link
          to={`/customers/${customer.id}`}
          className="text-blue-700 underline-offset-2 hover:underline"
        >
          {customer.name}
        </Link>
      ) : (
        (customer?.name ?? sale.customer_name)
      )}
    </>
  );
}

// Rincian nota dan jejak pengguna (dicatat, dibatalkan) pada zona waktu toko.
function SaleInfo({ sale, timeZone, canViewCustomers }) {
  return (
    <section className={`${SECTION_CLASS} md:self-start`}>
      <h2 className="text-sm text-stone-500">Rincian</h2>
      <dl className="mt-3 space-y-3 text-sm">
        <DetailItem label="Pembeli">{customerName(sale)}</DetailItem>
        <DetailItem label="Cara bayar">
          <PaymentMethod sale={sale} canViewCustomers={canViewCustomers} />
        </DetailItem>
        <DetailItem label="Tanggal penjualan">
          {formatDate(sale.sale_date)}
        </DetailItem>
        <DetailItem label="Catatan">{sale.notes || "-"}</DetailItem>
        <DetailItem label="Dicatat">
          {userAndTime(sale.created_by, sale.created_at, timeZone)}
        </DetailItem>
        {sale.cancelled_at && (
          <>
            <DetailItem label="Dibatalkan">
              {userAndTime(sale.cancelled_by, sale.cancelled_at, timeZone)}
            </DetailItem>
            <DetailItem label="Alasan pembatalan">
              {sale.cancel_reason || "-"}
            </DetailItem>
          </>
        )}
      </dl>
    </section>
  );
}

// Nota yang masih berlaku dapat dibatalkan pemegang izin sales.cancel (owner dan admin).
function SaleActions({ sale, canCancel, onCancel }) {
  if (sale.status.value !== "completed") {
    return null;
  }

  if (!canCancel) {
    return (
      <p className="w-full text-sm text-stone-500">
        Pembatalan penjualan hanya dapat dilakukan pemilik atau admin toko.
      </p>
    );
  }

  return (
    <div className="w-full sm:w-40">
      <Button variant="secondary" onClick={onCancel}>
        Batalkan
      </Button>
    </div>
  );
}

/**
 * Halaman detail penjualan (/sales/:saleId).
 * Urutan tampilan: nomor nota, status, tombol Batalkan, daftar barang dan total, rincian.
 */
function SaleDetailPage() {
  const { saleId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { can, business } = useAuth();
  const [cancelOpen, setCancelOpen] = useState(false);

  // Kembali ke daftar beserta filter terakhir; jika dibuka langsung, ke /sales.
  const backTo = location.state?.from ?? "/sales";
  const notice = location.state?.notice;
  const justCreated = location.state?.created === true;

  const saleQuery = useQuery({
    queryKey: saleDetailKey(saleId),
    queryFn: ({ signal }) => fetchSale(saleId, signal),
  });

  // 404: nota tidak ada, milik toko lain, atau (untuk staff) dicatat pengguna lain.
  const notFound = saleQuery.error?.response?.status === 404;
  const sale = saleQuery.data;

  // Pesan hasil pembatalan disimpan di state riwayat, sama seperti halaman lain.
  function handleCancelled(message) {
    setCancelOpen(false);
    navigate(location.pathname, {
      replace: true,
      state: { from: backTo, notice: message },
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Halaman nota langsung membuka dialog cetak; tombol Kembali di sana membawa filter daftar.
  function handlePrint() {
    navigate(`/sales/${saleId}/print`, {
      state: { autoPrint: true, detailState: { from: backTo } },
    });
  }

  return (
    <>
      <BackLink to={backTo}>Daftar penjualan</BackLink>

      {notice && (
        <div className="mb-4 space-y-3">
          <Alert type="success">{notice}</Alert>
          {justCreated && (
            <div className="sm:w-48">
              <Button to="/sales/new" state={{ from: backTo }} replace>
                Catat penjualan lagi
              </Button>
            </div>
          )}
        </div>
      )}

      {saleQuery.isPending && <LoadingState label="Memuat penjualan..." />}

      {notFound && <EmptyState>Penjualan tidak ditemukan.</EmptyState>}

      {saleQuery.isError && !notFound && (
        <ErrorState
          error={saleQuery.error}
          retrying={saleQuery.isFetching}
          onRetry={() => saleQuery.refetch()}
        />
      )}

      {sale && (
        <>
          <PageHeader
            title={sale.sale_number}
            description={`${formatDate(sale.sale_date)} · ${customerName(sale)}`}
          />

          <div className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1">
            <SaleStatusBadge status={sale.status} />
            {sale.payment_method.value === "kasbon" && (
              <Badge tone="warning">Kasbon</Badge>
            )}
            <p className="text-sm text-stone-500">
              {sale.status.value === "completed"
                ? "Stok sudah berkurang."
                : "Stok sudah dikembalikan."}
            </p>
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-40">
              <Button variant="secondary" onClick={handlePrint}>
                <Printer size={16} aria-hidden="true" className="mr-2" />
                Cetak nota
              </Button>
            </div>
            <SaleActions
              sale={sale}
              canCancel={can("sales.cancel")}
              onCancel={() => setCancelOpen(true)}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <SaleItems sale={sale} />
            <SaleInfo
              sale={sale}
              timeZone={business.timezone}
              canViewCustomers={can("customers.view")}
            />
          </div>

          <Modal
            open={cancelOpen}
            title={`Batalkan ${sale.sale_number}`}
            onClose={() => setCancelOpen(false)}
          >
            <CancelSaleConfirm
              sale={sale}
              onCancel={() => setCancelOpen(false)}
              onCancelled={handleCancelled}
            />
          </Modal>
        </>
      )}
    </>
  );
}

export default SaleDetailPage;
