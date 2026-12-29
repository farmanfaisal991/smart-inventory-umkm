import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import LogoutButton from "../components/layout/LogoutButton";
import PageHeader from "../components/ui/PageHeader";
import { BOTTOM_NAV_ITEMS, getVisibleSections } from "../config/navigation";
import useAuth from "../hooks/useAuth";

const LIST_CLASS = [
  "divide-y divide-stone-200 overflow-hidden",
  "rounded-lg border border-stone-200",
].join(" ");

const ROW_CLASS = [
  "flex items-center gap-3 px-4 py-3 text-sm text-stone-800",
  "transition-colors hover:bg-stone-200/40",
].join(" ");

function MenuPage() {
  const { user, business, role, can } = useAuth();
  const sections = getVisibleSections(can, BOTTOM_NAV_ITEMS);

  return (
    <>
      <PageHeader title="Menu" />

      <Link
        to="/profile"
        className="flex items-center gap-3 rounded-lg border border-stone-200 px-4 py-3 transition-colors hover:bg-stone-200/40"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-stone-900">
            {user.name}
          </span>
          <span className="block truncate text-sm text-stone-500">
            {user.email}
          </span>
          <span className="mt-2 block text-xs text-stone-500">
            {role.label} · {business.name}
          </span>
        </span>
        <span className="shrink-0 text-sm text-stone-500">Profil</span>
        <ChevronRight size={16} aria-hidden="true" className="text-stone-400" />
      </Link>

      {sections.map((section) => (
        <section key={section.id} className="mt-6">
          {section.title && (
            <h2 className="mb-2 text-xs font-medium tracking-wide text-stone-500 uppercase">
              {section.title}
            </h2>
          )}
          <ul className={LIST_CLASS}>
            {section.items.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link to={to} className={ROW_CLASS}>
                  <Icon
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="text-stone-500"
                  />
                  <span className="flex-1">{label}</span>
                  <ChevronRight
                    size={16}
                    aria-hidden="true"
                    className="text-stone-400"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <div className="mt-8">
        <LogoutButton />
      </div>
    </>
  );
}

export default MenuPage;
