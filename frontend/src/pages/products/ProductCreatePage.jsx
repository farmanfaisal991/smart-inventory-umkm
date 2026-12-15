import { useLocation, useNavigate } from "react-router";
import BackLink from "../../components/ui/BackLink";
import PageHeader from "../../components/ui/PageHeader";
import ProductForm from "./ProductForm";

function ProductCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Daftar produk (beserta filternya) tempat pengguna menekan Tambah produk.
  const backTo = location.state?.from ?? "/products";

  // replace: form diganti halaman tujuan di riwayat browser,
  // sehingga tombol Back (termasuk di HP) tidak membuka form lagi.
  function handleSaved(product, message) {
    navigate(`/products/${product.id}`, {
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
        Daftar produk
      </BackLink>
      <PageHeader
        title="Tambah produk"
        description="Stok awal yang diisi akan tercatat di riwayat stok."
      />
      <ProductForm onCancel={handleCancel} onSaved={handleSaved} />
    </>
  );
}

export default ProductCreatePage;
