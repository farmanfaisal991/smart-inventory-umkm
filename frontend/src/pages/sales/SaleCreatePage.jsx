import { useLocation, useNavigate } from "react-router";
import BackLink from "../../components/ui/BackLink";
import PageHeader from "../../components/ui/PageHeader";
import SaleForm from "./SaleForm";

function SaleCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Daftar penjualan (beserta filternya) tempat pengguna menekan Catat penjualan.
  const backTo = location.state?.from ?? "/sales";
  // Dibuka dari halaman pelanggan (Catat penjualan kasbon): cara bayar langsung Kasbon.
  const kasbonCustomer = location.state?.kasbonCustomer ?? null;

  // replace: tombol Back tidak membuka lagi form yang sudah disimpan.
  // created: halaman detail menampilkan tombol Catat penjualan lagi.
  function handleSaved(sale, message) {
    navigate(`/sales/${sale.id}`, {
      replace: true,
      state: { from: backTo, notice: message, created: true },
    });
    // Detail langsung tampil dari cache, sehingga posisi scroll form (dekat tombol Simpan)
    // ikut terbawa; kembali ke atas agar pesan berhasil terlihat.
    window.scrollTo(0, 0);
  }

  function handleCancel() {
    navigate(backTo, { replace: true });
  }

  return (
    <>
      <BackLink to={backTo} replace>
        Daftar penjualan
      </BackLink>
      <PageHeader
        title="Catat penjualan"
        description="Pilih barang yang terjual. Stok langsung berkurang saat nota disimpan."
      />
      <SaleForm
        initialCustomer={kasbonCustomer}
        onCancel={handleCancel}
        onSaved={handleSaved}
      />
    </>
  );
}

export default SaleCreatePage;
