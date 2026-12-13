import { Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../features/auth/AuthContext";

export function Footer() {
  const { isAuthenticated, user } = useAuth();

  return (
    <footer className="border-t border-neutral-800 bg-slate-950 text-neutral-300">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-3">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-base font-bold text-orange-400 hover:text-orange-300"
            >
              <Ticket className="h-5 w-5" aria-hidden="true" />
              <span>EventManager Tickets</span>
            </Link>
            <p className="mt-2 text-xs leading-relaxed text-neutral-400">
              Live event discovery, instant seat availability, and straightforward
              ticket booking.
            </p>
          </div>

          <nav aria-label="Footer navigation" className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              Explore
            </h2>
            <ul className="space-y-1.5 text-sm">
              <li>
                <Link to="/" className="hover:text-white">
                  Discover events
                </Link>
              </li>
              <li>
                <Link to="/my-bookings" className="hover:text-white">
                  Booking history
                </Link>
              </li>
              {isAuthenticated && user?.role === "ADMIN" ? (
                <li>
                  <Link to="/admin" className="hover:text-white">
                    Admin console
                  </Link>
                </li>
              ) : null}
            </ul>
          </nav>

          <div className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              Account
            </h2>
            {isAuthenticated && user ? (
              <p className="text-sm text-neutral-300">
                Signed in as {user.email}
              </p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                <li>
                  <Link to="/login" className="hover:text-white">
                    Member login
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-white">
                    New registration
                  </Link>
                </li>
              </ul>
            )}
          </div>
        </div>

        <div className="mt-8 border-t border-neutral-800 pt-6 text-center text-xs text-neutral-400">
          &copy; 2026 EventManager. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
