import { Link, Route, Routes, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "../features/auth/AuthContext";
import { LoginPage } from "../features/auth/LoginPage";
import { ProtectedRoute } from "../features/auth/ProtectedRoute";
import { RegisterPage } from "../features/auth/RegisterPage";

function AppHeader() {
  const navigate = useNavigate();
  const { isAuthenticated, user, logout } = useAuth();

  function handleLogout() {
    logout();
    navigate("/", { replace: true });
  }

  return (
    <header className="border-b border-neutral-200 bg-white px-4 py-3">
      <div className="mx-auto flex max-w-5xl items-center justify-between">
        <Link to="/" className="text-lg font-bold text-orange-600">
          EventManager
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-4">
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
                className="rounded-md border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-100"
              >
                Log out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="text-sm font-medium text-neutral-700 hover:text-orange-600"
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function App() {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-neutral-50 text-neutral-900">
        <AppHeader />
        <main className="mx-auto max-w-5xl px-4 py-8">
          <Routes>
            <Route
              path="/"
              element={
                <p className="text-sm text-neutral-600">
                  EventManager frontend foundation ready.
                </p>
              }
            />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route element={<ProtectedRoute />}>
              <Route
                path="/my-bookings"
                element={
                  <p className="text-sm text-neutral-600">My Bookings</p>
                }
              />
            </Route>
            <Route
              path="*"
              element={
                <p className="text-sm text-neutral-600">
                  EventManager frontend foundation ready.
                </p>
              }
            />
          </Routes>
        </main>
      </div>
    </AuthProvider>
  );
}
