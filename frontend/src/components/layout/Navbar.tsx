import { Ticket } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../features/auth/AuthContext";

export function Navbar() {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuth();

  function handleLogout() {
    logout();
    navigate("/", { replace: true });
  }

  return (
    <header className="border-b border-neutral-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-lg font-bold text-orange-600"
        >
          <Ticket className="h-5 w-5" aria-hidden="true" />
          <span>EventManager</span>
        </Link>

        <nav aria-label="Primary" className="flex flex-wrap items-center gap-4">
          <Link
            to="/my-bookings"
            className="text-sm font-medium text-neutral-700 hover:text-orange-600"
          >
            My Bookings
          </Link>
          {isAuthenticated && user ? (
            <>
              <span className="text-sm text-neutral-600">{user.email}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
              >
                Log out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="rounded-lg bg-orange-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-orange-700"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
