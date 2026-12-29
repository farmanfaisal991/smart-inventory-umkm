import { useQuery } from "@tanstack/react-query";
import { DASHBOARD_QUERY_KEY, fetchDashboard } from "../../api/dashboard";
import ErrorState from "../../components/ui/ErrorState";
import LoadingState from "../../components/ui/LoadingState";
import PageHeader from "../../components/ui/PageHeader";
import useAuth from "../../hooks/useAuth";
import { formatCurrency, formatQuantity } from "../../utils/format";
import MovementChart from "./MovementChart";
import PurchaseSummary from "./PurchaseSummary";
import RecentActivity from "./RecentActivity";
import RestockList from "./RestockList";
import StatCard from "./StatCard";

const PANEL_CLASS = "rounded-lg border border-stone-200 p-4";
const UNIT_PREVIEW_LIMIT = 3;

// Spasi biasa agar "Rp" boleh turun baris di kartu yang sempit.
function cardCurrency(value) {
  return formatCurrency(value).replace("\u00a0", " ");
}

// Mis. "63 pcs · 48,5 kg · 28 karung · +2 satuan lain". Spasi tak terputus
// menjaga angka dan satuannya tetap satu baris.
function unitBreakdown(units) {
  const parts = units
    .slice(0, UNIT_PREVIEW_LIMIT)
    .map((item) => `${formatQuantity(item.quantity)}\u00a0${item.unit}`);
  const others = units.length - UNIT_PREVIEW_LIMIT;

  if (others > 0) {
    parts.push(`+${others}\u00a0satuan\u00a0lain`);
  }

  return parts.join(" · ");
}

// Kartu nilai persediaan dan barang masuk/keluar hanya ada jika bagiannya dikirim backend.
function buildCards(data, canViewAllSales) {
  const { stock, sales_today: sales, movements, today } = data;
  const productsWithStatus = (status) =>
    `/products?status=active&stock_status=${status}`;

  return [
    {
      key: "products",
      label: "Jenis barang",
      value: formatQuantity(stock.product_count),
      caption: "Produk aktif",
      to: "/products?status=active",
    },
    {
      key: "quantity",
      label: "Total stok",
      value: formatQuantity(stock.total_quantity),
      caption: (
        <>
          <p>Gabungan semua satuan</p>
          {stock.quantity_by_unit.length > 0 && (
            <p className="mt-0.5 wrap-anywhere">
              {unitBreakdown(stock.quantity_by_unit)}
            </p>
          )}
        </>
      ),
    },
    stock.inventory_value !== undefined && {
      key: "value",
      label: "Nilai persediaan",
      value: cardCurrency(stock.inventory_value),
      caption: "Estimasi dari harga beli",
    },
    {
      key: "sales",
      label: canViewAllSales ? "Penjualan hari ini" : "Penjualan saya hari ini",
      value: cardCurrency(sales.total_amount),
      caption: `${formatQuantity(sales.count)} nota`,
      to: `/sales?date_from=${today}&date_to=${today}&status=completed`,
    },
    {
      key: "low-stock",
      label: "Hampir habis",
      value: formatQuantity(stock.low_stock_count),
      caption: "Sisa ≤ stok minimum",
      tone: stock.low_stock_count > 0 ? "warning" : "neutral",
      to: productsWithStatus("low"),
    },
    {
      key: "out-of-stock",
      label: "Habis",
      value: formatQuantity(stock.out_of_stock_count),
      caption: "Stok 0",
      tone: stock.out_of_stock_count > 0 ? "danger" : "neutral",
      to: productsWithStatus("out"),
    },
    movements && {
      key: "stock-in",
      label: "Barang masuk",
      value: formatQuantity(movements.in.quantity),
      caption: `${formatQuantity(movements.in.count)} transaksi · 30 hari`,
    },
    movements && {
      key: "stock-out",
      label: "Barang keluar",
      value: formatQuantity(movements.out.quantity),
      caption: `${formatQuantity(movements.out.count)} transaksi · 30 hari`,
    },
  ].filter(Boolean);
}

// Kartu terakhir yang sendirian di barisnya (HP) dibuat selebar dua kolom.
function cardSpan(index, count) {
  return index === count - 1 && count % 2 === 1
    ? "col-span-2 lg:col-span-1"
    : "";
}

/**
 * Beranda (/): ringkasan toko dari GET /dashboard dan aktivitas stok terbaru.
 * Tidak memakai PermissionRoute karena menjadi tujuan setelah login;
 * tanpa izin dashboard.view hanya sapaan yang tampil.
 */
function DashboardPage() {
  const { user, business, role, can } = useAuth();
  const canView = can("dashboard.view");

  const dashboardQuery = useQuery({
    queryKey: DASHBOARD_QUERY_KEY,
    queryFn: ({ signal }) => fetchDashboard(signal),
    enabled: canView,
  });

  const data = dashboardQuery.data;
  const cards = data ? buildCards(data, can("sales.view_all")) : [];
  // 5 kartu (staff) muat satu baris di desktop; selain itu 4 kartu per baris.
  const desktopColumns =
    cards.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4";

  return (
    <>
      <PageHeader
        title={`Halo, ${user.name}`}
        description={`Masuk sebagai ${role.label} di ${business.name}.`}
      />

      {canView && dashboardQuery.isPending && (
        <LoadingState label="Memuat ringkasan toko..." />
      )}

      {dashboardQuery.isError && (
        <ErrorState
          error={dashboardQuery.error}
          retrying={dashboardQuery.isFetching}
          onRetry={() => dashboardQuery.refetch()}
        />
      )}

      {dashboardQuery.isSuccess && (
        <>
          <div className={`grid grid-cols-2 gap-3 ${desktopColumns}`}>
            {cards.map(({ key, ...card }, index) => (
              <StatCard
                key={key}
                {...card}
                className={cardSpan(index, cards.length)}
              />
            ))}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {/* Di HP daftar perlu diisi ulang tampil lebih dulu; di desktop menjadi kolom kanan. */}
            <div className="space-y-4 lg:order-last">
              <RestockList
                className={PANEL_CLASS}
                products={data.restock_products}
                total={
                  data.stock.low_stock_count + data.stock.out_of_stock_count
                }
              />
              {data.purchases && (
                <PurchaseSummary
                  className={PANEL_CLASS}
                  purchases={data.purchases}
                />
              )}
            </div>

            <div className="space-y-4 lg:col-span-2">
              {data.movements && (
                <MovementChart
                  className={PANEL_CLASS}
                  movements={data.movements}
                />
              )}
              {can("stock.record") && (
                <RecentActivity
                  className={PANEL_CLASS}
                  showCreator={can("stock.history.view_all")}
                />
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}

export default DashboardPage;
