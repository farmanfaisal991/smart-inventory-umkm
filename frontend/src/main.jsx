import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

const RELOAD_KEY = "smart_inventory_reloaded_at";

// Setelah versi baru di-deploy, file kode halaman versi lama sudah tidak ada di server.
// Halaman dimuat ulang agar browser mengambil versi terbaru; paling sering sekali per 10 detik
// supaya tidak berulang terus jika file memang gagal diambil (mis. koneksi putus).
window.addEventListener("vite:preloadError", (event) => {
  const lastReload = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);

  if (Date.now() - lastReload < 10000) {
    return;
  }

  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Ulangi otomatis hanya jika server tidak terjangkau atau error 5xx.
      retry: (failureCount, error) => {
        const status = error.response?.status;
        return failureCount < 2 && (status === undefined || status >= 500);
      },
    },
  },
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
