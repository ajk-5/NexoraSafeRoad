import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { makeAlert, makeIncident, makeOperator } from "../test/fixtures";
import { AlertAttention } from "./AlertAttention";

const mocks = vi.hoisted(() => ({
  live: { incidents: { data: [] as ReturnType<typeof makeIncident>[] }, alerts: { data: [] as ReturnType<typeof makeAlert>[] } },
  settings: { desktopNotifications: false, sound: true, volume: 0.8, repeat: true },
  play: vi.fn(() => true), stop: vi.fn(), desktop: vi.fn(),
  ready: true,
}));
vi.mock("../services/live", () => ({ useLive: () => mocks.live }));
vi.mock("../services/settings", () => ({ useSettings: () => ({ settings: mocks.settings }) }));
vi.mock("../services/desktopNotifications", () => ({ useDesktopAlerts: mocks.desktop }));
vi.mock("../services/alertSound", () => ({
  soundReady: () => mocks.ready, enableSound: async () => true,
  playAlertSound: mocks.play, stopSound: mocks.stop,
}));
const operator = makeOperator({ role: "POLICE" });
const view = () => <MemoryRouter><AlertAttention operator={operator} /></MemoryRouter>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.ready = true;
  mocks.live.alerts.data = [makeAlert()];
  mocks.live.incidents.data = [];
  mocks.settings = { desktopNotifications: false, sound: true, volume: 0.8, repeat: true };
});
afterEach(() => vi.useRealTimers());

it("keeps the sound banner in place until the first pointer click completes", async () => {
  mocks.ready = false;
  render(view());
  const enable = screen.getByRole("button", { name: "Enable alert sound" });
  fireEvent.pointerDown(enable);
  await act(async () => {});
  expect(screen.getByRole("button", { name: "Enable alert sound" })).toBe(enable);
  fireEvent.click(enable);
  await act(async () => {});
  expect(screen.queryByRole("button", { name: "Enable alert sound" })).toBeNull();
});

it("repeats pending alerts, silences existing ones and sounds for a new alert", () => {
  const { rerender } = render(view());
  expect(mocks.play).toHaveBeenCalledTimes(1);
  act(() => vi.advanceTimersByTime(4_000));
  expect(mocks.play).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "Silence these alerts" }));
  act(() => vi.advanceTimersByTime(16_000));
  expect(mocks.play).toHaveBeenCalledTimes(2);
  mocks.live.alerts.data = [makeAlert(), makeAlert({ id: 2 })];
  rerender(view());
  expect(mocks.play).toHaveBeenCalledTimes(3);
});

it("stops repeating after acceptance and does not replay unchanged polls", () => {
  const { rerender } = render(view());
  mocks.live.alerts.data = [makeAlert()];
  rerender(view());
  expect(mocks.play).toHaveBeenCalledTimes(1);
  mocks.live.alerts.data = [makeAlert({ status: "ACCEPTED", canAccept: false })];
  rerender(view());
  act(() => vi.advanceTimersByTime(16_000));
  expect(mocks.play).toHaveBeenCalledTimes(1);
  expect(mocks.stop).toHaveBeenCalled();
});

it("honors mute and nonrepeating preferences", () => {
  mocks.settings.sound = false;
  const { rerender } = render(view());
  expect(mocks.play).not.toHaveBeenCalled();
  mocks.settings = { desktopNotifications: false, sound: true, volume: 0.3, repeat: false };
  rerender(view());
  act(() => vi.advanceTimersByTime(16_000));
  expect(mocks.play).toHaveBeenCalledExactlyOnceWith(0.3, "HIGH");
});

it.each([["LOW", 12_000], ["MEDIUM", 8_000], ["HIGH", 4_000]] as const)(
  "uses the %s severity sound and its repeat interval", (severity, interval) => {
    mocks.live.alerts.data = [makeAlert({ severity })];
    render(view());
    expect(mocks.play).toHaveBeenCalledExactlyOnceWith(0.8, severity);
    act(() => vi.advanceTimersByTime(interval - 1));
    expect(mocks.play).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(1));
    expect(mocks.play).toHaveBeenCalledTimes(2);
  },
);

it("sounds a manual follow-up as a new alert", () => {
  const { rerender } = render(view());
  fireEvent.click(screen.getByRole("button", { name: "Silence these alerts" }));
  mocks.live.alerts.data = [makeAlert({ lastRemindedAt: "2026-11-30T15:00:00Z", reminderCount: 1 })];
  rerender(view());
  expect(mocks.play).toHaveBeenCalledTimes(2);
});

it("sends an assignment to the desktop even if its review already opened", () => {
  mocks.settings.desktopNotifications = true;
  mocks.live.incidents.data = [makeIncident({ severity: "MEDIUM", status: "UNDER_REVIEW", canEdit: true })];
  render(<MemoryRouter><AlertAttention operator={makeOperator({ role: "ADMIN" })} /></MemoryRouter>);
  expect(mocks.desktop).toHaveBeenLastCalledWith(1, true, [expect.objectContaining({
    title: "SafeRoad — Incident assigned to you", path: "/admin?incident=1",
  })], expect.any(Function));
});

it("sends only service-relevant pending alerts to the desktop", () => {
  mocks.settings.desktopNotifications = true;
  mocks.live.alerts.data = [makeAlert(), makeAlert({ id: 2, status: "ACCEPTED", canAccept: false })];
  render(view());
  expect(mocks.desktop).toHaveBeenLastCalledWith(1, true, [expect.objectContaining({
    title: "SafeRoad — Serious accident warning", path: "/operator?incident=1",
  })], expect.any(Function));
});

it("links a serious accident even when muted and clears the warning when handled", () => {
  mocks.settings.sound = false;
  mocks.live.alerts.data = [makeAlert({ severity: "LOW" }), makeAlert({ id: 2, incidentId: 9, incidentReference: "INC-1009" })];
  const { rerender } = render(view());
  expect(screen.getByRole("link", { name: "INC-1009" }).getAttribute("href")).toBe("/operator?incident=9");
  fireEvent.click(screen.getByRole("button", { name: "Silence these alerts" }));
  expect(screen.getByText("Serious accident warning")).toBeTruthy();
  mocks.live.alerts.data = [];
  rerender(view());
  expect(screen.queryByText("Serious accident warning")).toBeNull();
});
