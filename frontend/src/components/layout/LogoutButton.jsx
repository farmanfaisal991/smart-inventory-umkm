import { useState } from "react";
import useAuth from "../../hooks/useAuth";
import Button from "../ui/Button";

// variant: gaya tombol, mis. "onDark" untuk sidebar yang berlatar gelap.
function LogoutButton({ variant = "secondary" }) {
  const { logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
  }

  return (
    <Button variant={variant} loading={loggingOut} onClick={handleLogout}>
      Keluar
    </Button>
  );
}

export default LogoutButton;
