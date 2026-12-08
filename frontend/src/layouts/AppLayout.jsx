import { Outlet } from "react-router";
import BottomNav from "../components/layout/BottomNav";
import Sidebar from "../components/layout/Sidebar";
import useAuth from "../hooks/useAuth";

const MAIN_CLASS = [
  "max-w-6xl px-4 pt-6 pb-24 sm:px-6",
  "lg:px-10 lg:pt-10 lg:pb-10",
].join(" ");

function AppLayout() {
  const { business } = useAuth();

  return (
    <div className="min-h-screen">
      <Sidebar />

      <div className="lg:pl-60">
        <header className="border-b border-stone-200 px-4 py-3 sm:px-6 lg:hidden">
          <p className="truncate text-sm font-semibold text-stone-900">
            {business.name}
          </p>
        </header>

        <main className={MAIN_CLASS}>
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  );
}

export default AppLayout;
