import { Link } from "react-router";

function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center p-6">
      <div className="text-center">
        <p className="text-5xl font-bold text-emerald-600">404</p>
        <h1 className="mt-2 text-xl font-semibold text-slate-900">
          Halaman tidak ditemukan
        </h1>
      </div>
      <Link
        to="/"
        className="mt-6 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-white"
      >
        Kembali ke beranda
      </Link>
    </main>
  );
}

export default NotFoundPage;
