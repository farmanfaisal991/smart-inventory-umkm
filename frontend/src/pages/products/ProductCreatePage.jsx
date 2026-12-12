import { useLocation, useNavigate } from "react-router";
import BackLink from "../../components/ui/BackLink";
import PageHeader from "../../components/ui/PageHeader";
import ProductForm from "./ProductForm";

function ProductCreatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Daftar produk (beserta filternya) tempat pengguna menekan Tambah produk.
  const backTo = location.state?.from ?? "/products";

  // replace: tombol Back di halaman detail kembali ke daftar, bukan ke form yang sudah tersimpan.
  function handleSaved(product, message) {
    navigate(`/products/${product.id}`, {
      replace: true,
      state: { from: backTo, notice: message },
    });
  }

  return (
    <>
      <BackLink to={backTo}>Daftar produk</BackLink>
      <PageHeader
        title="Tambah produk"
        description="Stok awal yang diisi akan tercatat di riwayat stok."
      />
      <ProductForm onCancel={() => navigate(backTo)} onSaved={handleSaved} />
    </>
  );
}

export default ProductCreatePage;