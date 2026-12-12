import { useState } from "react";
import { Link, useLocation } from "react-router-dom";

interface LoginLocationState {
  registeredMessage?: string;
}

export function LoginPage() {
  const location = useLocation();
  const state = (location.state ?? null) as LoginLocationState | null;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <section className="mx-auto max-w-md rounded-xl border border-neutral-200 bg-white p-6 shadow-xs">
      <h1 className="text-2xl font-bold text-neutral-900">Sign in</h1>
      {state?.registeredMessage ? (
        <p
          role="status"
          className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {state.registeredMessage}
        </p>
      ) : null}
      <form className="mt-5 space-y-4" noValidate>
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-medium text-neutral-700"
          >
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor="login-password"
            className="block text-sm font-medium text-neutral-700"
          >
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-orange-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-700"
        >
          Sign in
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-neutral-600">
        New to EventManager?{" "}
        <Link
          to="/register"
          className="font-medium text-orange-600 hover:underline"
        >
          Create account
        </Link>
      </p>
    </section>
  );
}
