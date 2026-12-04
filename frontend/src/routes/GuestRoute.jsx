import { Navigate, Outlet } from "react-router";
import FullPageLoader from "../components/ui/FullPageLoader";
import useAuth from "../hooks/useAuth";

function GuestRoute() {
  const { status } = useAuth();

  if (status === "checking") {
    return <FullPageLoader label="Memeriksa sesi login..." />;
  }

  if (status === "authenticated") {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

export default GuestRoute;
