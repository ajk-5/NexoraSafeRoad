import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { api } from "../services/api";
import { makeAlert, makeIncidentAlert } from "../test/fixtures";
import type { Station } from "../types/api";
import { AlertFollowUp } from "./AlertFollowUp";
import { AlertQueue } from "./queue/AlertQueue";

const stations: Station[] = [
  { id: "st-1", name: "Garage Nord", address: "10 Rue Nord", latitude: 48.86, longitude: 2.35, distanceM: 800, etaMinutes: 3 },
  { id: "st-2", name: "Garage Central", address: "22 Bd Centre", latitude: 48.85, longitude: 2.36, distanceM: 1300, etaMinutes: 5 },
  { id: "st-3", name: "Garage Sud", address: "5 Av Sud", latitude: 48.84, longitude: 2.34, distanceM: 2100, etaMinutes: 7 },
];

describe("AlertQueue resolved removal", () => {
  it("removes resolved alerts from the service operator dashboard queue", () => {
    const alerts = [
      makeAlert({ id: 1, incidentId: 1, incidentReference: "INC-1001", status: "SENT" }),
      makeAlert({ id: 2, incidentId: 2, incidentReference: "INC-1002", status: "EN_ROUTE", canAccept: false, canUpdate: true, assignedOperator: "Police 1" }),
      makeAlert({ id: 3, incidentId: 3, incidentReference: "INC-1003", status: "RESOLVED", canAccept: false, canUpdate: false, assignedOperator: "Police 1", resolvedAt: "2026-10-20T10:20:00Z" }),
    ];

    render(
      <MemoryRouter>
        <AlertQueue
          alerts={alerts}
          error={null}
          onRetry={vi.fn()}
          operator={{ displayName: "Police 1", status: "BUSY" }}
          selectedIncidentId={2}
          linkFor={(id) => `?incident=${id}`}
          filter="all"
          onFilter={vi.fn()}
        />
      </MemoryRouter>,
    );

    const items = within(screen.getByRole("list")).getAllByRole("link");
    expect(items).toHaveLength(2);
    expect(screen.queryByText("INC-1003")).toBeNull();
    expect(screen.getByText("INC-1001")).toBeTruthy();
    expect(screen.getByText("INC-1002")).toBeTruthy();
  });
});

describe("AlertFollowUp quick reroute", () => {
  it("only offers reassignment when the server confirms the capability", () => {
    render(<AlertFollowUp alert={makeIncidentAlert({ canRemind: true, canReassign: undefined })} onChanged={vi.fn()} />);

    expect(screen.queryByRole("button", { name: "Send to another unit" })).toBeNull();
    expect(screen.getByRole("button", { name: "Follow up now" })).toBeTruthy();
  });

  it("lets the operator send an unanswered alert to another unit or backup station", async () => {
    const reassignSpy = vi.spyOn(api, "reassignAlert").mockResolvedValue(makeAlert({ id: 9, station: stations[1] }));
    const onChanged = vi.fn();
    try {
      render(
        <AlertFollowUp
          alert={makeIncidentAlert({ id: 9, serviceType: "DEPANNAGE", station: stations[0], canRemind: true, canReassign: true })}
          stations={stations}
          onChanged={onChanged}
        />,
      );

      // Next nearest station after st-1 (st-2: Garage Central) is pre-selected automatically
      const select = screen.getByLabelText("Alternative station") as HTMLSelectElement;
      expect(select.value).toBe("st-2");

      await userEvent.selectOptions(select, "st-3");
      await userEvent.click(screen.getByRole("button", { name: "Send to another unit" }));

      expect(reassignSpy).toHaveBeenCalledWith(9, "st-3");
      expect(onChanged).toHaveBeenCalled();
    } finally {
      reassignSpy.mockRestore();
    }
  });
});
