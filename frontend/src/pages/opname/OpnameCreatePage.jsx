import { useLocation, useNavigate } from "react-router";
import BackLink from "../../components/ui/BackLink";
import PageHeader from "../../components/ui/PageHeader";
import OpnameForm from "./OpnameForm";

function OpnameCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Daftar opname (beserta filternya) tempat pengguna menekan Mulai opname.
  const backTo = location.state?.from ?? "/opname";

  // replace: tombol Back tidak membuka lagi form yang sudah disimpan.
  function handleSaved(opname, message) {
    navigate(`/opname/${opname.id}`, {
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
        Daftar opname
      </BackLink>
      <PageHeader
        title="Mulai stock opname"
        description="Hitung barang di toko, isi stok fisiknya, lalu sesuaikan stok. Lakukan saat tidak ada transaksi agar stok tidak berubah selama dihitung."
      />
      <OpnameForm onCancel={handleCancel} onSaved={handleSaved} />
    </>
  );
}

export default OpnameCreatePage;
