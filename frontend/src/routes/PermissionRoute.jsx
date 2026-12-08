import { Outlet } from "react-router";
import useAuth from "../hooks/useAuth";
import ForbiddenPage from "../pages/ForbiddenPage";

function PermissionRoute({ permission }) {
  const { can } = useAuth();

  if (!can(permission)) {
    return <ForbiddenPage />;
  }

  return <Outlet />;
}

export default PermissionRoute;
