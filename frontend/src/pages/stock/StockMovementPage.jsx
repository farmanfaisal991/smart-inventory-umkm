import { useLocation, useNavigate, useSearchParams } from "react-router";
import BackLink from "../../components/ui/BackLink";
import PageHeader from "../../components/ui/PageHeader";
import TextLink from "../../components/ui/TextLink";
import useAuth from "../../hooks/useAuth";
import StockMovementForm from "./StockMovementForm";

const PAGE_TEXT = {
  in: {
    title: "Stok masuk",
    description:
      "Barang bertambah di luar pembelian, mis. hasil produksi, bonus supplier, atau retur pembeli.",
  },
  out: {
    title: "Stok keluar",
    description:
      "Barang berkurang di luar penjualan, mis. rusak, kedaluwarsa, hilang, atau dipakai sendiri.",
  },
};

const HINT_CLASS = [
  "mb-4 max-w-2xl rounded-md border border-stone-200 px-3 py-2.5",
  "text-sm text-stone-600",
].join(" ");

// Petunjuk agar pembelian dan penjualan dicatat di menunya sendiri (harga ikut tersimpan).
function TransactionHint({ type }) {
  const { can } = useAuth();

  if (type === "in" && can("purchases.manage")) {
    return (
      <p className={HINT_CLASS}>
        Barang dari supplier? Catat lewat{" "}
        <TextLink to="/purchases">Pembelian</TextLink> agar harga beli ikut
        tersimpan.
      </p>
    );
  }

  if (type === "out" && can("sales.record")) {
    return (
      <p className={HINT_CLASS}>
        Barang terjual? Catat lewat <TextLink to="/sales">Penjualan</TextLink>{" "}
        agar omzet ikut tercatat.
      </p>
    );
  }

  return null;
}

/**
 * Halaman Stok masuk (/stock/in) dan Stok keluar (/stock/out).
 * ?product=ID memilih produk otomatis, mis. dari tombol di detail produk.
 */
function StockMovementPage({ type }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const pageText = PAGE_TEXT[type];
  // Halaman asal beserta state-nya, mis. detail produk yang membawa filter daftar produk.
  const backTo = location.state?.from ?? "/stock";
  const backState = location.state?.backState;
  const backLabel = backTo.startsWith("/products") ? "Detail produk" : "Stok";

  // replace: tombol Back tidak membuka lagi form yang sudah disimpan.
  function handleSaved(notice) {
    navigate(backTo, { replace: true, state: { ...backState, notice } });
  }

  function handleCancel() {
    navigate(backTo, { replace: true, state: backState });
  }

  return (
    <>
      <BackLink to={backTo} state={backState} replace>
        {backLabel}
      </BackLink>
      <PageHeader title={pageText.title} description={pageText.description} />
      <TransactionHint type={type} />
      <StockMovementForm
        type={type}
        initialProductId={searchParams.get("product") ?? ""}
        onCancel={handleCancel}
        onSaved={handleSaved}
      />
    </>
  );
}

export default StockMovementPage;
