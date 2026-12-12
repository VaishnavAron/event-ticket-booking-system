import { Route, Routes } from "react-router-dom";
import { Navbar } from "../components/layout/Navbar";
import { AdminDashboardPage } from "../features/admin/AdminDashboardPage";
import { AdminRoute } from "../features/auth/AdminRoute";
import { AuthProvider } from "../features/auth/AuthContext";
import { LoginPage } from "../features/auth/LoginPage";
import { ProtectedRoute } from "../features/auth/ProtectedRoute";
import { RegisterPage } from "../features/auth/RegisterPage";
import { EventDetailPage } from "../features/bookings/EventDetailPage";
import { MyBookingsPage } from "../features/bookings/MyBookingsPage";
import { HomePage } from "../features/events/HomePage";

export function App() {
  return (
    <AuthProvider>
      <div className="flex min-h-screen flex-col bg-neutral-50 text-neutral-900">
        <Navbar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/events/:id" element={<EventDetailPage />} />
              <Route path="/my-bookings" element={<MyBookingsPage />} />
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<AdminDashboardPage />} />
              </Route>
            </Route>
            <Route
              path="*"
              element={
                <p className="text-sm text-neutral-600">Page not found.</p>
              }
            />
          </Routes>
        </main>
        <footer className="border-t border-neutral-200 bg-white px-4 py-4 text-center text-xs text-neutral-500">
          Live event discovery &amp; ticket booking
        </footer>
      </div>
    </AuthProvider>
  );
}
