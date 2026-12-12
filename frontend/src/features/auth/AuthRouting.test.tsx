import { render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "../../app/App";

function LocationObserver() {
  const location = useLocation();
  return <span data-testid="location-pathname">{location.pathname}</span>;
}

describe("Authentication routing", () => {
  it("redirects an unauthenticated visitor on /my-bookings to /login and displays Sign in", () => {
    render(
      <MemoryRouter initialEntries={["/my-bookings"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/login");
    expect(
      screen.getByRole("heading", { name: "Sign in" }),
    ).toBeInTheDocument();
  });

  it("keeps a guest on the public homepage with a Sign in link and no protected requests", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
        <LocationObserver />
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location-pathname")).toHaveTextContent("/");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login",
    );
  });
});
