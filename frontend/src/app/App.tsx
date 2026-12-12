import { Route, Routes } from "react-router-dom";
import { AuthProvider } from "../features/auth/AuthContext";
import { LoginPage } from "../features/auth/LoginPage";
import { ProtectedRoute } from "../features/auth/ProtectedRoute";

export function App() {
  return (
    <AuthProvider>
      <div className="min-h-screen bg-neutral-50 text-neutral-900">
        <header className="border-b border-neutral-200 bg-white px-4 py-3">
          <span className="text-lg font-bold text-orange-600">
            EventManager
          </span>
        </header>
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
