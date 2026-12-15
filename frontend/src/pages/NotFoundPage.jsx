import TextLink from "../components/ui/TextLink";

function NotFoundPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-5">
      <div className="w-full max-w-sm">
        <p className="text-sm font-medium text-stone-500">404</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          Halaman tidak ditemukan
        </h1>
        <p className="mt-1.5 text-sm text-stone-500">
          Alamat yang Anda buka tidak tersedia.
        </p>
        <p className="mt-8 text-sm">
          <TextLink to="/">Kembali ke beranda</TextLink>
        </p>
      </div>
    </main>
  );
}

export default NotFoundPage;
