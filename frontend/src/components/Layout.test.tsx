import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { makeAlert, makeOperator } from "../test/fixtures";
import type { Role } from "../types/api";
import { Layout } from "./Layout";

let currentRole: Role = "ADMIN";

vi.mock("../services/auth", () => ({
  useOperator: () => makeOperator({ id: 2, username: "user1", displayName: "Operator 01", role: currentRole }),
  useAuth: () => ({ logout: vi.fn(), update: vi.fn() }),
}));

vi.mock("../services/live", () => ({
  LiveDataProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useLive: () => ({
    incidents: { data: [], error: null, reload: vi.fn() },
    alerts: { data: [makeAlert({ id: 10, status: "SENT" })], error: null, reload: vi.fn() },
  }),
}));

beforeEach(() => {
  localStorage.clear();
});

function renderLayout(path: "/admin" | "/operator") {
  const router = createMemoryRouter(
    [
      {
        path,
        element: <Layout />,
        children: [{ index: true, element: <p>Dashboard content</p>, handle: { title: "Dashboard" } }],
      },
    ],
    { initialEntries: [path] },
  );
  return render(<RouterProvider router={router} />);
}

describe("Sidebar navigation & interactivity", () => {
  it("shows a single unified History link without a duplicate Incidents link and includes hover page-title tooltips", async () => {
    currentRole = "ADMIN";
    const { container } = renderLayout("/admin");

    const sidebar = screen.getByRole("complementary", { name: "Main navigation" });
    expect(within(sidebar).getByRole("link", { name: "Dashboard" })).toBeTruthy();
    expect(within(sidebar).getByRole("link", { name: "Map" })).toBeTruthy();
    expect(within(sidebar).getByRole("link", { name: "History" })).toBeTruthy();
    expect(within(sidebar).getByRole("link", { name: "Your impact" })).toBeTruthy();
    expect(within(sidebar).getByRole("link", { name: "Settings" })).toBeTruthy();
    expect(within(sidebar).queryByRole("link", { name: "Incidents" })).toBeNull();

    // Every nav item renders an SVG icon and a floating hover page-title tooltip
    const links = container.querySelectorAll(".nav-link");
    expect(links).toHaveLength(5);
    for (const link of links) {
      expect(link.querySelector("svg")).not.toBeNull();
      expect(link.querySelector(".nav-tooltip")?.textContent?.trim().length).toBeGreaterThan(0);
    }

    // Interactive collapse/expand toggle switches .app.sidebar-collapsed
    const appShell = container.querySelector(".app");
    expect(appShell?.classList.contains("sidebar-collapsed")).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(appShell?.classList.contains("sidebar-collapsed")).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(appShell?.classList.contains("sidebar-collapsed")).toBe(false);
  });

  it("displays new alert badge on Dashboard for service operators without duplicate Incidents link", () => {
    currentRole = "POLICE";
    renderLayout("/operator");

    const sidebar = screen.getByRole("complementary", { name: "Main navigation" });
    expect(within(sidebar).getByLabelText("1 new alerts")).toBeTruthy();
    expect(within(sidebar).getByRole("link", { name: "History" })).toBeTruthy();
    expect(within(sidebar).queryByRole("link", { name: "Incidents" })).toBeNull();
  });
});
