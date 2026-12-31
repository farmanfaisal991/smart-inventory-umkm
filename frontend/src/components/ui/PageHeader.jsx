import { useLocation } from "react-router";
import { findNavItem } from "../../config/navigation";

// Ikon judul diambil dari menu yang cocok dengan alamat halaman bila `icon` tidak diisi.
// actions: isi di sisi kanan judul, mis. tanggal atau tombol.
function PageHeader({ title, description, icon, actions }) {
  const { pathname } = useLocation();
  const Icon = icon ?? findNavItem(pathname)?.icon;

  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
            <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
            {title}
          </h1>
          {description && (
            <p className="mt-0.5 text-sm text-stone-500">{description}</p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </header>
  );
}

export default PageHeader;
