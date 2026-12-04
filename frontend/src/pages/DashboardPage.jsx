import { useState } from "react";
import Button from "../components/ui/Button";
import useAuth from "../hooks/useAuth";

function DashboardPage() {
  const { user, business, role, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
  }

  return (
    <main className="mx-auto max-w-2xl px-5 py-10">
      <p className="text-sm text-stone-500">{business.name}</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">
        Halo, {user.name}
      </h1>
      <p className="mt-1.5 text-sm text-stone-500">
        Masuk sebagai {role.label}.
      </p>

      <div className="mt-8 sm:w-40">
        <Button
          variant="secondary"
          loading={loggingOut}
          onClick={handleLogout}
        >
          Keluar
        </Button>
      </div>
    </main>
  );
}

export default DashboardPage;