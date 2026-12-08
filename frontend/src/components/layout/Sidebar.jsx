import { NavLink } from "react-router";
import { getVisibleSections } from "../../config/navigation";
import useAuth from "../../hooks/useAuth";
import LogoutButton from "./LogoutButton";

const SIDEBAR_CLASS = [
  "fixed inset-y-0 left-0 hidden w-60 flex-col",
  "border-r border-stone-200 bg-stone-100 lg:flex",
].join(" ");

function navLinkClass({ isActive }) {
  return [
    "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
    isActive
      ? "bg-stone-200/70 font-medium text-stone-900"
      : "text-stone-600 hover:bg-stone-200/40 hover:text-stone-900",
  ].join(" ");
}

function Sidebar() {
  const { user, business, role, can } = useAuth();
  const sections = getVisibleSections(can);

  return (
    <aside className={SIDEBAR_CLASS}>
      <div className="px-6 pt-6 pb-5">
        <p className="text-xs text-stone-500">Smart Inventory</p>
        <p className="mt-1 truncate text-sm font-semibold text-stone-900">
          {business.name}
        </p>
      </div>

      <nav
        aria-label="Menu Utama"
        className="flex-1 space-y-6 overflow-y-auto px-3 pb-4"
      >
        {sections.map((section) => (
          <div key={section.id}>
            {section.title && (
              <p className="px-3 pb-1 text-xs font-medium tracking-wide text-stone-500 uppercase">
                {section.title}
              </p>
            )}
            <ul className="space-y-0.5">
              {section.items.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink to={to} end={to === "/"} className={navLinkClass}>
                    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-stone-200 px-6 py-4">
        <p className="truncate text-sm font-medium text-stone-900">
          {user.name}
        </p>
        <p className="mt-0.5 text-xs text-stone-500">{role.label}</p>
        <div className="mt-3">
          <LogoutButton />
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
