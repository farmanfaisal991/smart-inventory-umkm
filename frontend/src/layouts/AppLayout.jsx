import { Suspense } from "react";
import { Outlet } from "react-router";
import BottomNav from "../components/layout/BottomNav";
import Sidebar from "../components/layout/Sidebar";
import TopBar from "../components/layout/TopBar";
import LoadingState from "../components/ui/LoadingState";

const MAIN_CLASS = [
  "max-w-7xl px-4 pt-6 pb-24 sm:px-6",
  "lg:px-10 lg:pt-8 lg:pb-10",
].join(" ");

function AppLayout() {
  return (
    <div className="min-h-screen">
      <Sidebar />

      <div className="lg:pl-64">
        <TopBar />
        <main className={MAIN_CLASS}>
          {/* Kode halaman dimuat saat pertama dibuka (lihat App.jsx); sidebar tetap tampil. */}
          <Suspense fallback={<LoadingState label="Memuat halaman..." />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <BottomNav />
    </div>
  );
}

export default AppLayout;
