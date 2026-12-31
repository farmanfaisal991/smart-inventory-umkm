import { useQuery } from "@tanstack/react-query";
import { Bell, Boxes, Search } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router";
import { DASHBOARD_QUERY_KEY, fetchDashboard } from "../../api/dashboard";
import useAuth from "../../hooks/useAuth";
import UserAvatar from "./UserAvatar";

const TOPBAR_CLASS = [
  "sticky top-0 z-20 flex items-center gap-3 border-b border-stone-200",
  "bg-white/90 px-4 py-3 backdrop-blur sm:px-6 lg:px-10",
].join(" ");

const SEARCH_INPUT_CLASS = [
  "w-full rounded-xl border border-stone-200 bg-stone-50 py-2 pr-3 pl-10",
  "text-sm text-stone-900 placeholder:text-stone-400",
  "focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 focus:outline-none",
].join(" ");

// Pencarian cepat menuju daftar produk, mis. /products?search=beras.
function ProductSearch() {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    const search = keyword.trim();
    navigate(
      search ? `/products?search=${encodeURIComponent(search)}` : "/products",
    );
    setKeyword("");
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="relative hidden w-full max-w-md md:block"
    >
      <Search
        size={18}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-400"
      />
      <input
        type="search"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        placeholder="Cari produk atau SKU..."
        aria-label="Cari produk atau SKU"
        className={SEARCH_INPUT_CLASS}
      />
    </form>
  );
}

// Jumlah produk yang perlu diisi ulang, dari data Beranda (cache yang sama dengan halaman Beranda).
function RestockBell() {
  const dashboardQuery = useQuery({
    queryKey: DASHBOARD_QUERY_KEY,
    queryFn: ({ signal }) => fetchDashboard(signal),
  });

  const stock = dashboardQuery.data?.stock;
  const total = stock ? stock.low_stock_count + stock.out_of_stock_count : 0;
  const status = stock?.out_of_stock_count > 0 ? "out" : "low";
  const label =
    total > 0
      ? `${total} produk perlu diisi ulang`
      : "Tidak ada produk yang perlu diisi ulang";

  return (
    <Link
      to={`/products?status=active&stock_status=${status}`}
      aria-label={label}
      title={label}
      className="relative flex size-10 items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900"
    >
      <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
      {total > 0 && (
        <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white">
          {total > 99 ? "99+" : total}
        </span>
      )}
    </Link>
  );
}

function TopBar() {
  const { user, business, role, can } = useAuth();

  return (
    <header className={TOPBAR_CLASS}>
      <div className="flex min-w-0 items-center gap-3">
        {/* Di HP sidebar tersembunyi, jadi logo toko tampil di sini. */}
        {business.logo_url ? (
          <img
            src={business.logo_url}
            alt=""
            className="size-9 shrink-0 rounded-lg border border-stone-200 bg-white object-contain lg:hidden"
          />
        ) : (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white lg:hidden">
            <Boxes size={20} strokeWidth={1.75} aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-stone-900 sm:text-base">
            {business.name}
          </p>
          <p className="hidden truncate text-xs text-stone-500 sm:block">
            Smart Inventory · Manajemen stok toko
          </p>
        </div>
      </div>

      <div className="flex flex-1 justify-center">
        {can("products.view") && <ProductSearch />}
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {can("dashboard.view") && can("products.view") && <RestockBell />}
        <NavLink
          to="/profile"
          className="flex items-center gap-3 rounded-full p-1 transition-colors hover:bg-stone-100 sm:pr-3"
        >
          <UserAvatar name={user.name} />
          <span className="hidden min-w-0 sm:block">
            <span className="block max-w-40 truncate text-sm font-semibold text-stone-900">
              {user.name}
            </span>
            <span className="block text-xs text-stone-500">{role.label}</span>
          </span>
        </NavLink>
      </div>
    </header>
  );
}

export default TopBar;
