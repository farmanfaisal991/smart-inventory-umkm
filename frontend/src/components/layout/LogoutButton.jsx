import { useState } from "react";
import useAuth from "../../hooks/useAuth";
import Button from "../ui/Button";

function LogoutButton() {
  const { logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
  }

  return (
    <Button variant="secondary" loading={loggingOut} onClick={handleLogout}>
      Keluar
    </Button>
  );
}

export default LogoutButton;
