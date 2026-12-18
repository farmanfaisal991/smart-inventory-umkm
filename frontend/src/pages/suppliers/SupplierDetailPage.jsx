import { useQuery } from "@tanstack/react-query";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { fetchSupplier, supplierDetailKey } from "../../api/suppliers";
import Alert from "../../components/ui/Alert";
import BackLink from "../../components/ui/BackLink";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import { telHref, whatsappHref } from "../../utils/phone";
import ArchiveSupplierConfirm from "./ArchiveSupplierConfirm";

const SECTION_CLASS = "rounded-lg border border-stone-200 p-4";

// Isian kosong ditampilkan "-"; whitespace-pre-line menjaga baris baru pada alamat/catatan.
function DetailItem({ label, className = "", children }) {
  return (
    <div className={className}>
      <dt className="text-stone-500">{label}</dt>
      <dd className="mt-0.5 font-medium whitespace-pre-line text-stone-900">
        {children || "-"}
      </dd>
    </div>
  );
}

// Tombol hubungi hanya untuk data yang terisi (S-5). WhatsApp dibuka di tab baru.
function contactLinks(supplier) {
  const links = [];

  if (supplier.phone) {
    links.push({
      label: "Telepon",
      href: telHref(supplier.phone),
      Icon: Phone,
    });
    links.push({
      label: "WhatsApp",
      href: whatsappHref(supplier.phone),
      Icon: MessageCircle,
      newTab: true,
    });
  }

  if (supplier.email) {
    links.push({
      label: "Email",
      href: `mailto:${supplier.email}`,
      Icon: Mail,
    });
  }

  return links;
}

function SupplierDetail({ supplier, actions }) {
  const links = contactLinks(supplier);

  return (
    <>
      <PageHeader
        title={supplier.name}
        description={
          supplier.contact_name
            ? `Kontak: ${supplier.contact_name}`
            : "Kontak belum diisi"
        }
      />

      {actions}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <section className={`${SECTION_CLASS} md:self-start`}>
          <h2 className="text-sm text-stone-500">Hubungi supplier</h2>
          {links.length > 0 ? (
            <div className="mt-3 grid gap-2">
              {links.map(({ label, href, Icon, newTab }) => (
                <Button
                  key={label}
                  variant="secondary"
                  href={href}
                  className="gap-2"
                  target={newTab ? "_blank" : undefined}
                  rel={newTab ? "noreferrer" : undefined}
                >
                  <Icon size={16} aria-hidden="true" />
                  {label}
                </Button>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-stone-500">
              Telepon dan email belum diisi.
            </p>
          )}
        </section>

        <section className={`${SECTION_CLASS} md:col-span-2 md:self-start`}>
          <h2 className="text-sm text-stone-500">Rincian</h2>
          <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
            <DetailItem label="Nama kontak">{supplier.contact_name}</DetailItem>
            <DetailItem label="Telepon">{supplier.phone}</DetailItem>
            <DetailItem label="Email" className="sm:col-span-2">
              {supplier.email}
            </DetailItem>
            <DetailItem label="Alamat" className="sm:col-span-2">
              {supplier.address}
            </DetailItem>
            <DetailItem label="Catatan" className="sm:col-span-2">
              {supplier.notes}
            </DetailItem>
          </dl>
        </section>
      </div>
    </>
  );
}

function SupplierDetailPage() {
  const { supplierId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { can } = useAuth();
  const [archiveOpen, setArchiveOpen] = useState(false);

  // Kembali ke daftar beserta pencarian terakhir; jika dibuka langsung, ke /suppliers.
  const backTo = location.state?.from ?? "/suppliers";

  // Pesan berhasil yang dikirim halaman form setelah menyimpan.
  const notice = location.state?.notice;

  const supplierQuery = useQuery({
    queryKey: supplierDetailKey(supplierId),
    queryFn: ({ signal }) => fetchSupplier(supplierId, signal),
  });

  // 404: supplier tidak ada, milik toko lain, atau sudah diarsipkan.
  const notFound = supplierQuery.error?.response?.status === 404;
  const supplier = supplierQuery.data;

  // replace: detail supplier yang sudah diarsipkan tidak tertinggal di riwayat browser.
  function handleArchived(message) {
    navigate(backTo, { replace: true, state: { notice: message } });
  }

  const actions = (
    <div className="mb-4 grid grid-cols-2 gap-2 sm:flex">
      <Button
        variant="secondary"
        className="sm:w-40"
        to={`/suppliers/${supplierId}/edit`}
        state={{ from: backTo }}
      >
        Ubah supplier
      </Button>
      <Button
        variant="secondary"
        className="sm:w-40"
        onClick={() => setArchiveOpen(true)}
      >
        Arsipkan
      </Button>

      {can("purchases.manage") && (
        <Button
          variant="secondary"
          className="col-span-2 sm:w-40"
          to={`/purchases?supplier_id=${supplierId}`}
        >
          Lihat pembelian
        </Button>
      )}
    </div>
  );

  return (
    <>
      <BackLink to={backTo}>Daftar supplier</BackLink>

      {notice && (
        <div className="mb-4">
          <Alert type="success">{notice}</Alert>
        </div>
      )}

      {supplierQuery.isPending && <LoadingState label="Memuat supplier..." />}

      {notFound && (
        <EmptyState>Supplier tidak ditemukan atau sudah diarsipkan.</EmptyState>
      )}

      {supplierQuery.isError && !notFound && (
        <ErrorState
          error={supplierQuery.error}
          retrying={supplierQuery.isFetching}
          onRetry={() => supplierQuery.refetch()}
        />
      )}

      {supplierQuery.isSuccess && (
        <SupplierDetail supplier={supplier} actions={actions} />
      )}

      {supplier && (
        <Modal
          open={archiveOpen}
          title="Arsipkan supplier"
          onClose={() => setArchiveOpen(false)}
        >
          <ArchiveSupplierConfirm
            supplier={supplier}
            onCancel={() => setArchiveOpen(false)}
            onArchived={handleArchived}
          />
        </Modal>
      )}
    </>
  );
}

export default SupplierDetailPage;
