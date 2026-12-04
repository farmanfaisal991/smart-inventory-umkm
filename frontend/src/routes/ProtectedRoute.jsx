import { Navigate, Outlet, useLocation } from "react-router";
import FullPageLoader from "../components/ui/FullPageLoader";
import useAuth from "../hooks/useAuth";

function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === "checking") {
    return <FullPageLoader label="Memeriksa sesi login..." />;
  }
  if (status !== "authenticated") {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

export default ProtectedRoute;
