import { Boxes } from "lucide-react";
import { NavLink } from "react-router";
import { getVisibleSections } from "../../config/navigation";
import useAuth from "../../hooks/useAuth";
import LogoutButton from "./LogoutButton";
import UserAvatar from "./UserAvatar";

const SIDEBAR_CLASS = [
  "fixed inset-y-0 left-0 z-30 hidden w-64 flex-col lg:flex",
  "bg-linear-to-b from-navy-900 to-navy-950 text-slate-300",
].join(" ");

function navLinkClass({ isActive }) {
  return [
    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
    isActive
      ? "bg-blue-600 font-medium text-white shadow-sm shadow-blue-950/50"
      : "text-slate-300 hover:bg-white/5 hover:text-white",
  ].join(" ");
}

function profileLinkClass({ isActive }) {
  return [
    "flex items-center gap-3 rounded-lg px-3 py-2 transition-colors",
    isActive ? "bg-white/10" : "hover:bg-white/5",
  ].join(" ");
}

function Sidebar() {
  const { user, business, role, can } = useAuth();
  const sections = getVisibleSections(can);

  return (
    <aside className={SIDEBAR_CLASS}>
      <div className="flex items-center gap-3 px-5 pt-6 pb-6">
        {business.logo_url ? (
          <img
            src={business.logo_url}
            alt=""
            className="size-10 shrink-0 rounded-xl bg-white object-contain p-1"
          />
        ) : (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Boxes size={22} strokeWidth={1.75} aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <p className="text-sm font-bold tracking-wide text-white">
            Smart Inventory
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-400">
            {business.name}
          </p>
        </div>
      </div>

      <nav
        aria-label="Menu Utama"
        className="flex-1 space-y-6 overflow-y-auto px-3 pb-4"
      >
        {sections.map((section) => (
          <div key={section.id}>
            {section.title && (
              <p className="px-3 pb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                {section.title}
              </p>
            )}
            <ul className="space-y-1">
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

      <div className="border-t border-white/10 px-3 py-4">
        <NavLink to="/profile" className={profileLinkClass}>
          <UserAvatar name={user.name} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-white">
              {user.name}
            </span>
            <span className="block truncate text-xs text-slate-400">
              {role.label} · Profil saya
            </span>
          </span>
        </NavLink>
        <div className="mt-3 px-3">
          <LogoutButton variant="onDark" />
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
