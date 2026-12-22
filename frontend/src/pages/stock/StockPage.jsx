import {
  ChevronRight,
  PackageMinus,
  PackagePlus,
  History,
  ReceiptText,
  ShoppingCart,
} from "lucide-react";
import { Link, useLocation } from "react-router";
import Alert from "../../components/ui/Alert";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";

const TILE_CLASS = [
  "flex items-center gap-3 rounded-lg border border-stone-200 px-4 py-3",
  "transition-colors hover:bg-stone-200/40",
].join(" ");

// Kotak pilihan: ikon, judul, dan penjelasan singkat; seluruh kotak dapat disentuh.
function ActionTile({ to, icon: Icon, title, description }) {
  return (
    <Link to={to} className={TILE_CLASS}>
      <Icon
        size={20}
        strokeWidth={1.75}
        aria-hidden="true"
        className="shrink-0 text-stone-500"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-stone-900">
          {title}
        </span>
        <span className="mt-0.5 block text-sm text-stone-500">
          {description}
        </span>
      </span>
      <ChevronRight
        size={16}
        aria-hidden="true"
        className="shrink-0 text-stone-400"
      />
    </Link>
  );
}

/**
 * Halaman Stok (/stock): pusat pencatatan barang masuk dan keluar.
 * Penjualan dan pembelian hanya ditautkan karena dicatat di menunya sendiri.
 */
function StockPage() {
  const { can } = useAuth();
  const location = useLocation();
  // Pesan berhasil dari form stok masuk/keluar.
  const notice = location.state?.notice;

  const transactionTiles = [
    can("sales.record") && {
      to: "/sales",
      icon: ReceiptText,
      title: "Penjualan",
      description: "Barang terjual ke pembeli; stok berkurang otomatis.",
    },
    can("purchases.manage") && {
      to: "/purchases",
      icon: ShoppingCart,
      title: "Pembelian",
      description: "Barang dibeli dari supplier; stok bertambah otomatis.",
    },
  ].filter(Boolean);

  return (
    <>
      <PageHeader
        title="Stok"
        description="Catat barang masuk dan keluar. Setiap perubahan tersimpan di riwayat stok."
      />

      {notice && (
        <div className="mb-4">
          <Alert type="success">{notice}</Alert>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <ActionTile
          to="/stock/in"
          icon={PackagePlus}
          title="Stok masuk"
          description="Hasil produksi, bonus supplier, retur pembeli, dan lainnya."
        />
        <ActionTile
          to="/stock/out"
          icon={PackageMinus}
          title="Stok keluar"
          description="Barang rusak, kedaluwarsa, hilang, dipakai sendiri, dan lainnya."
        />
        <ActionTile
          to="/movements"
          icon={History}
          title="Riwayat stok"
          description="Semua perubahan stok: siapa, kapan, dan berapa."
        />
        <ActionTile
          to="/movements"
          icon={History}
          title="Aninim"
          description="Menyusul..."
        />
      </div>

      {transactionTiles.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 text-xs font-medium tracking-wide text-stone-500 uppercase">
            Transaksi dengan pembeli dan supplier
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {transactionTiles.map((tile) => (
              <ActionTile key={tile.to} {...tile} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export default StockPage;
