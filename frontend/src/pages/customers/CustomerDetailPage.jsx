import { useQuery } from "@tanstack/react-query";
import { HandCoins, MessageCircle, Phone } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import {
  customerDetailKey,
  customerLedgerKey,
  fetchCustomer,
  fetchCustomerLedger,
} from "../../api/customers";
import Alert from "../../components/ui/Alert";
import BackLink from "../../components/ui/BackLink";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import { formatCurrency } from "../../utils/format";
import { telHref, whatsappHref } from "../../utils/phone";
import ArchiveCustomerConfirm from "./ArchiveCustomerConfirm";
import BalanceText from "./BalanceText";
import CancelPaymentConfirm from "./CancelPaymentConfirm";
import { creditLimitText, remainingLimit } from "./customerText";
import KasbonLedger from "./KasbonLedger";
import PaymentForm from "./PaymentForm";

const PANEL_CLASS = "rounded-2xl border border-stone-200/80 bg-white p-5 shadow-sm";

function StatItem({ label, children, hint }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-stone-500">{label}</dt>
      <dd className="mt-0.5 text-base font-semibold text-stone-900">{children}</dd>
      {hint && <dd className="text-xs text-stone-500">{hint}</dd>}
    </div>
  );
}

// Pesan WhatsApp pengingat kasbon yang bisa diubah sebelum dikirim.
function reminderHref(customer, businessName) {
  const text =
    `Halo ${customer.name}, sisa kasbon di ${businessName} saat ini ` +
    `${formatCurrency(customer.balance)}. Terima kasih.`;

  return `${whatsappHref(customer.phone)}?text=${encodeURIComponent(text)}`;
}

/**
 * Halaman detail pelanggan (/customers/:customerId).
 * Urutan tampilan: nama, tombol aksi, ringkasan kasbon, kontak, lalu buku kasbon.
 */
function CustomerDetailPage() {
  const { customerId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { can, business } = useAuth();
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState(location.state?.notice ?? "");

  const backTo = location.state?.from ?? "/customers";

  const customerQuery = useQuery({
    queryKey: customerDetailKey(customerId),
    queryFn: ({ signal }) => fetchCustomer(customerId, signal),
  });

  const ledgerQuery = useQuery({
    queryKey: customerLedgerKey(customerId),
    queryFn: ({ signal }) => fetchCustomerLedger(customerId, signal),
  });

  const notFound = customerQuery.error?.response?.status === 404;
  const customer = customerQuery.data;
  const owing = Number(customer?.balance) > 0;
  const available = customer ? remainingLimit(customer) : null;

  function closeDialog(message) {
    setDialog(null);

    if (message) {
      setNotice(message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <>
      <BackLink to={backTo}>Daftar pelanggan</BackLink>

      {notice && (
        <div className="mb-4">
          <Alert type="success">{notice}</Alert>
        </div>
      )}

      {customerQuery.isPending && <LoadingState label="Memuat pelanggan..." />}

      {notFound && (
        <EmptyState>Pelanggan tidak ditemukan atau sudah diarsipkan.</EmptyState>
      )}

      {customerQuery.isError && !notFound && (
        <ErrorState
          error={customerQuery.error}
          retrying={customerQuery.isFetching}
          onRetry={() => customerQuery.refetch()}
        />
      )}

      {customer && (
        <>
          <PageHeader
            title={customer.name}
            description={customer.phone ?? "Telepon belum diisi"}
          />

          <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {can("kasbon.pay") && (
              <Button
                className="col-span-2 sm:w-48"
                disabled={!owing}
                onClick={() => setDialog({ type: "payment" })}
              >
                <HandCoins size={16} aria-hidden="true" className="mr-2" />
                Catat pembayaran
              </Button>
            )}
            {can("sales.record") && (
              <Button
                variant="secondary"
                className="col-span-2 sm:w-48"
                to="/sales/new"
                state={{ kasbonCustomer: customer }}
              >
                Catat penjualan kasbon
              </Button>
            )}
            {can("customers.manage") && (
              <>
                <Button
                  variant="secondary"
                  className="sm:w-40"
                  to={`/customers/${customer.id}/edit`}
                  state={{ from: backTo }}
                >
                  Ubah pelanggan
                </Button>
                <Button
                  variant="secondary"
                  className="sm:w-32"
                  onClick={() => setDialog({ type: "archive" })}
                >
                  Arsipkan
                </Button>
              </>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <section className={`${PANEL_CLASS} lg:col-span-2`}>
              <h2 className="text-sm font-semibold text-stone-900">
                Ringkasan kasbon
              </h2>
              <div className="mt-3 flex items-baseline justify-between gap-3 rounded-xl bg-stone-50 px-4 py-3">
                <p className="text-sm text-stone-600">Sisa kasbon</p>
                <BalanceText balance={customer.balance} className="text-2xl" />
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                <StatItem
                  label="Batas kasbon"
                  hint={
                    available === null
                      ? null
                      : `Masih bisa ${formatCurrency(available)}`
                  }
                >
                  {creditLimitText(customer)}
                </StatItem>
                <StatItem label="Total kasbon">
                  {formatCurrency(customer.kasbon_total)}
                </StatItem>
                <StatItem label="Total dibayar">
                  {formatCurrency(customer.paid_total)}
                </StatItem>
              </dl>
            </section>

            <section className={`${PANEL_CLASS} lg:self-start`}>
              <h2 className="text-sm font-semibold text-stone-900">Kontak</h2>
              {customer.phone ? (
                <div className="mt-3 grid gap-2">
                  {owing && (
                    <Button
                      variant="secondary"
                      href={reminderHref(customer, business.name)}
                      target="_blank"
                      rel="noreferrer"
                      className="gap-2"
                    >
                      <MessageCircle size={16} aria-hidden="true" />
                      Ingatkan lewat WhatsApp
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    href={telHref(customer.phone)}
                    className="gap-2"
                  >
                    <Phone size={16} aria-hidden="true" />
                    Telepon
                  </Button>
                </div>
              ) : (
                <p className="mt-2 text-sm text-stone-500">
                  Nomor telepon belum diisi.
                </p>
              )}
              {(customer.address || customer.notes) && (
                <dl className="mt-4 space-y-2 text-sm">
                  {customer.address && (
                    <div>
                      <dt className="text-xs text-stone-500">Alamat</dt>
                      <dd className="whitespace-pre-line text-stone-800">
                        {customer.address}
                      </dd>
                    </div>
                  )}
                  {customer.notes && (
                    <div>
                      <dt className="text-xs text-stone-500">Catatan</dt>
                      <dd className="whitespace-pre-line text-stone-800">
                        {customer.notes}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
            </section>

            <section className={`${PANEL_CLASS} lg:col-span-3`}>
              <h2 className="text-sm font-semibold text-stone-900">
                Buku kasbon
              </h2>
              <p className="text-xs text-stone-500">
                Kasbon (+) menambah utang, pembayaran (−) menguranginya.
              </p>

              {ledgerQuery.isPending && (
                <LoadingState label="Memuat buku kasbon..." />
              )}
              {ledgerQuery.isError && (
                <ErrorState
                  error={ledgerQuery.error}
                  retrying={ledgerQuery.isFetching}
                  onRetry={() => ledgerQuery.refetch()}
                />
              )}
              {ledgerQuery.isSuccess && (
                <div className="mt-2">
                  <KasbonLedger
                    entries={ledgerQuery.data.data}
                    canCancel={can("kasbon.cancel")}
                    canOpenSales={can("sales.view_all")}
                    onCancelPayment={(payment) =>
                      setDialog({ type: "cancel-payment", payment })
                    }
                  />
                  {ledgerQuery.data.meta.total > ledgerQuery.data.meta.shown && (
                    <p className="mt-2 text-xs text-stone-500">
                      Menampilkan {ledgerQuery.data.meta.shown} transaksi
                      terakhir dari {ledgerQuery.data.meta.total}.
                    </p>
                  )}
                </div>
              )}
            </section>
          </div>

          <Modal
            open={dialog?.type === "payment"}
            title={`Pembayaran kasbon ${customer.name}`}
            onClose={() => closeDialog()}
          >
            <PaymentForm
              customer={customer}
              onCancel={() => closeDialog()}
              onSaved={closeDialog}
            />
          </Modal>

          <Modal
            open={dialog?.type === "cancel-payment"}
            title="Batalkan pembayaran"
            onClose={() => closeDialog()}
          >
            {dialog?.payment && (
              <CancelPaymentConfirm
                customerId={customer.id}
                payment={dialog.payment}
                onCancel={() => closeDialog()}
                onCancelled={closeDialog}
              />
            )}
          </Modal>

          <Modal
            open={dialog?.type === "archive"}
            title="Arsipkan pelanggan"
            onClose={() => closeDialog()}
          >
            <ArchiveCustomerConfirm
              customer={customer}
              onCancel={() => closeDialog()}
              onArchived={(message) =>
                navigate(backTo, { replace: true, state: { notice: message } })
              }
            />
          </Modal>
        </>
      )}
    </>
  );
}

export default CustomerDetailPage;
