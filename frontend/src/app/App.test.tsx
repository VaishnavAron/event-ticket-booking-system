import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { App } from "./App";

describe("App foundation", () => {
  it("renders the minimal EventManager shell", () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByText("EventManager")).toBeInTheDocument();
  });

  it("F9.07 renders the shared responsive Footer with branding, functional links, and copyright", () => {
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );

    const footer = screen.getByRole("contentinfo");
    expect(
      within(footer).getByRole("link", { name: /discover events/i }),
    ).toHaveAttribute("href", "/");
    expect(
      within(footer).getByRole("link", { name: /booking history/i }),
    ).toHaveAttribute("href", "/my-bookings");
    expect(
      within(footer).getByRole("link", { name: /member login/i }),
    ).toHaveAttribute("href", "/login");
    expect(
      within(footer).getByRole("link", { name: /new registration/i }),
    ).toHaveAttribute("href", "/register");
    expect(within(footer).getByText(/© 2026 EventManager/i)).toBeInTheDocument();
  });
});
