import { useLocation, useNavigate } from "react-router";
import BackLink from "../../components/ui/BackLink";
import PageHeader from "../../components/ui/PageHeader";
import SupplierForm from "./SupplierForm";

function SupplierCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Daftar supplier (beserta pencariannya) tempat pengguna menekan Tambah supplier.
  const backTo = location.state?.from ?? "/suppliers";

  // replace: tombol Back tidak membuka lagi form yang sudah disimpan.
  function handleSaved(supplier, message) {
    navigate(`/suppliers/${supplier.id}`, {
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
        Daftar supplier
      </BackLink>
      <PageHeader
        title="Tambah supplier"
        description="Hanya nama supplier yang wajib diisi."
      />
      <SupplierForm onCancel={handleCancel} onSaved={handleSaved} />
    </>
  );
}

export default SupplierCreatePage;
