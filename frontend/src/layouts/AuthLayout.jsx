const CARD_CLASS = [
  "mt-10 sm:mt-6",
  "sm:rounded-lg sm:border sm:border-stone-200",
  "sm:bg-stone-50 sm:p-8",
].join(" ");

function AuthLayout({ title, subtitle, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <p className="text-xl font-bold text-stone-900">
          Smart Inventory
        </p>

        <div className={CARD_CLASS}>
          <h1 className="text-2xl font-semibold tracking-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1.5 text-sm text-stone-500">{subtitle}</p>
          )}

          <div className="mt-8">{children}</div>
        </div>
      </div>
    </main>
  );
}

export default AuthLayout;