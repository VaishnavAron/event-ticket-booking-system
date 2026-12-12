import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export function ProtectedRoute() {
  const { isAuthenticated, consumeLogoutRedirect } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    if (consumeLogoutRedirect()) {
      return <Navigate to="/" replace />;
    }
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  return <Outlet />;
}
