import { Package } from "lucide-react";

function AuthLayout({ title, subtitle, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2 text-emerald-700">
          <Package size={28} />
          <span className="text-2xl font-bold">Smart Inventory</span>
        </div>

        <section className="rounded-2xl bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-bold text-slate-900 text-center">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 text-slate-600 text-center">{subtitle}</p>
          )}
          <div className="mt-6">{children}</div>
        </section>
      </div>
    </main>
  );
}

export default AuthLayout;
