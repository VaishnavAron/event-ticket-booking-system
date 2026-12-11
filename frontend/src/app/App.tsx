import { Route, Routes } from "react-router-dom";

export function App() {
  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white px-4 py-3">
        <span className="text-lg font-bold text-orange-600">EventManager</span>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Routes>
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
  );
}
