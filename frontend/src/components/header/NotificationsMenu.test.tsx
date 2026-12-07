import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

import { useLive } from "../../services/live";
import { makeAlert, makeIncident, makeIncidentAlert, makeOperator } from "../../test/fixtures";
import { NotificationsMenu } from "./NotificationsMenu";

vi.mock("../../services/live", () => ({ useLive: vi.fn() }));

const reload = vi.fn();
let live: ReturnType<typeof useLive>;

beforeEach(() => {
  reload.mockClear();
  live = {
    connected: true,
    incidents: { data: [], error: null, updatedAt: null, reload },
    alerts: { data: [], error: null, updatedAt: null, reload },
  };
  vi.mocked(useLive).mockImplementation(() => live);
});

const view = (operator = makeOperator()) => <MemoryRouter><NotificationsMenu operator={operator} /></MemoryRouter>;

it("adds a follow-up when it becomes due after an incident leaves the review queue", () => {
  const alert = makeIncidentAlert();
  const incident = makeIncident({ status: "ALERT_SENT", canEdit: false, alerts: [alert] });
  live.incidents.data = [incident];
  const { rerender } = render(view());
  fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
  expect(screen.getByText("Nothing needs your attention.")).toBeTruthy();

  live.incidents.data = [{ ...incident, alerts: [{ ...alert, canRemind: true }] }];
  rerender(view());
  expect(screen.getByRole("button", { name: "Notifications, 1 needs attention" })).toBeTruthy();
  expect(screen.getByRole("link", { name: /Service follow-up needed · INC-1001/ }).getAttribute("href")).toBe("/admin?incident=1");

  live.incidents.data = [incident];
  rerender(view());
  expect(screen.queryByRole("link", { name: /Service follow-up needed/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
});

it("counts the open assignment and links a waiting serious incident directly", () => {
  live.incidents.data = [
    makeIncident({ status: "UNDER_REVIEW" }),
    makeIncident({ id: 2, status: "WAITING_FOR_OPERATOR", canEdit: false }),
    makeIncident({ id: 3, status: "WAITING_FOR_OPERATOR", severity: "LOW", canEdit: false }),
  ];
  render(view(makeOperator({ currentIncidentId: 1 })));
  fireEvent.click(screen.getByRole("button", { name: "Notifications, 3 need attention" }));
  expect(screen.getByRole("link", { name: /INC-1001 is assigned to you/ })).toBeTruthy();
  expect(screen.getByRole("link", { name: /Serious accident warning · INC-1002/ }).getAttribute("href")).toBe("/admin?incident=2");
  expect(screen.getByRole("link", { name: /1 incident waiting for an operator/ })).toBeTruthy();
});

it("shows every actionable service alert and updates a reminder using its latest time", () => {
  const pending = Array.from({ length: 7 }, (_, index) => {
    const id = index + 1;
    return makeAlert({ id, incidentId: id, incidentReference: `INC-${1000 + id}` });
  });
  live.alerts.data = [...pending, makeAlert({ id: 8, incidentId: 8, incidentReference: "INC-1008", canAccept: false, offeredTo: "Another operator" })];
  const operator = makeOperator({ role: "POLICE" });
  const { rerender } = render(view(operator));
  fireEvent.click(screen.getByRole("button", { name: "Notifications, 7 need attention" }));
  const panel = screen.getByRole("region", { name: "Notifications" });
  expect(within(panel).getAllByRole("link")).toHaveLength(7);
  expect(within(panel).queryByRole("link", { name: /INC-1008/ })).toBeNull();

  live.alerts.data = live.alerts.data.map((alert) => alert.id === 7
    ? { ...alert, lastRemindedAt: new Date().toISOString() }
    : alert);
  rerender(view(operator));
  const first = within(panel).getAllByRole("link")[0]!;
  expect(first.textContent).toMatch(/Reminder for INC-1007.*just now/);
  expect(first.getAttribute("href")).toBe("/operator?incident=7");
});

it("shows loading and a retryable error instead of an empty bell when data is unavailable", () => {
  live.incidents.data = undefined;
  const { rerender } = render(view());
  fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
  expect(screen.getByText("Loading notifications…")).toBeTruthy();

  live.incidents.error = "Cannot reach the server.";
  rerender(view());
  expect(screen.getByRole("alert").textContent).toContain("Could not load notifications");
  expect(screen.queryByText("Nothing needs your attention.")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(reload).toHaveBeenCalledOnce();
});
