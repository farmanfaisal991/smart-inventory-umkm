import { useLocation, useNavigate } from "react-router";
import BackLink from "../../components/ui/BackLink";
import PageHeader from "../../components/ui/PageHeader";
import PurchaseForm from "./PurchaseForm";

function PurchaseCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Daftar pembelian (beserta filternya) tempat pengguna menekan Tambah pembelian.
  const backTo = location.state?.from ?? "/purchases";

  // replace: tombol Back tidak membuka lagi form yang sudah disimpan.
  function handleSaved(purchase, message) {
    navigate(`/purchases/${purchase.id}`, {
      replace: true,
      state: { from: backTo, notice: message },
    });
  }

  function handleCancel() {
    navigate(backTo, { replace: true });
  }

  return (
    <>
      <BackLink to={backTo} replace>
        Daftar pembelian
      </BackLink>
      <PageHeader
        title="Tambah pembelian"
        description="Catat barang yang diterima dari supplier. Stok bertambah setelah pembelian diselesaikan."
      />
      <PurchaseForm onCancel={handleCancel} onSaved={handleSaved} />
    </>
  );
}

export default PurchaseCreatePage;
