import { useLocation, useNavigate } from "react-router";
import BackLink from "../../components/ui/BackLink";
import PageHeader from "../../components/ui/PageHeader";
import CustomerForm from "./CustomerForm";

function CustomerCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const backTo = location.state?.from ?? "/customers";

  // replace: tombol Back tidak membuka lagi form yang sudah disimpan.
  function handleSaved(customer, message) {
    navigate(`/customers/${customer.id}`, {
      replace: true,
      state: { from: backTo, notice: message },
    });
  }

  return (
    <>
      <BackLink to={backTo} replace>
        Daftar pelanggan
      </BackLink>
      <PageHeader
        title="Tambah pelanggan"
        description="Hanya nama pelanggan yang wajib diisi."
      />
      <CustomerForm
        onCancel={() => navigate(backTo, { replace: true })}
        onSaved={handleSaved}
      />
    </>
  );
}

export default CustomerCreatePage;
