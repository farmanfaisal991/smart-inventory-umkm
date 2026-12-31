import { Menu } from "lucide-react";
import { Link, NavLink, matchPath, useLocation } from "react-router";
import { BOTTOM_NAV_ITEMS } from "../../config/navigation";
import useAuth from "../../hooks/useAuth";

const BOTTOM_NAV_CLASS = [
  "fixed inset-x-0 bottom-0 z-20 lg:hidden",
  "border-t border-stone-200 bg-white/95 backdrop-blur",
].join(" ");

function tabClass(isActive) {
  return [
    "m-1 flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-xs transition-colors",
    isActive
      ? "bg-blue-50 font-medium text-blue-700"
      : "text-stone-500 hover:text-stone-900",
  ].join(" ");
}

function BottomNav() {
  const { can } = useAuth();
  const { pathname } = useLocation();
  const items = BOTTOM_NAV_ITEMS.filter((item) => can(item.permission));

  // Halaman yang tidak punya tab sendiri dibuka lewat Menu.
  const isMenuActive = !items.some((item) =>
    matchPath({ path: item.to, end: item.to === "/" }, pathname),
  );

  return (
    <nav aria-label="Navigasi bawah" className={BOTTOM_NAV_CLASS}>
      <ul className="mx-auto flex max-w-lg">
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to} className="flex flex-1">
            <NavLink
              to={to}
              end={to === "/"}
              className={({ isActive }) => tabClass(isActive)}
            >
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              {label}
            </NavLink>
          </li>
        ))}
        <li className="flex flex-1">
          <Link
            to="/menu"
            aria-current={isMenuActive ? "page" : undefined}
            className={tabClass(isMenuActive)}
          >
            <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
            Menu
          </Link>
        </li>
      </ul>
    </nav>
  );
}

export default BottomNav;
