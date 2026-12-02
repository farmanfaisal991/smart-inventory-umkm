import { useState, useEffect } from "react";
import { Link } from "react-router";
import apiClient from "../api/client";

function HomePage() {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function checkApi() {
      try {
        const response = await apiClient.get("/health", {
          signal: controller.signal,
        });
        setHealth(response.data);
      } catch {
        if (!controller.signal.aborted) {
          setHealth({ status: "error" });
        }
      }
    }
    checkApi();

    return () => controller.abort();
  }, []);

  return (
    <main className="min-h-screen bg-slate-100 p-6">
      <div className="mx-auto max-w-sm rounded-2xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold text-slate-900">Smart Inventory</h1>
        {health === null && (
          <p className="mt-4 text-slate-500">Memeriksa koneksi API...</p>
        )}
        {health?.status === "ok" && (
          <p className="mt-4 font-medium text-emerald-600">
            API terhubung. Database:{health.database}
          </p>
        )}
        {health?.status === "error" && (
          <p className="mt-4 font-medium text-red-600">
            API tidak dapat dihubungi. Pastikan backend berjalan.
          </p>
        )}
        <Link
          to="/Halaman-tidak-ada"
          className="mt-6 inline-block text-sm text-emerald-700 underline"
        >
          Coba buka halaman yang tidak ada
        </Link>
      </div>
    </main>
  );
}

export default HomePage;
