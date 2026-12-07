import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { api } from "../../services/api";
import { makeAlert, makeIncident, makeIncidentAlert, makeOperator } from "../../test/fixtures";
import type { ServiceType } from "../../types/api";
import { OperatorWorkspace } from "./OperatorWorkspace";

let currentRole: ServiceType = "POLICE";

vi.mock("../../services/auth", () => ({
  useOperator: () => makeOperator({ id: 7, username: "unit1", displayName: "Unit 01", role: currentRole }),
  useAuth: () => ({ update: vi.fn() }),
}));

vi.mock("../../services/live", () => ({
  useLive: () => ({
    alerts: { reload: vi.fn() },
    incidents: { reload: vi.fn() },
  }),
}));

vi.mock("../maps/LocationMap", () => ({
  LocationMap: () => <div data-testid="location-map" />,
}));

describe("OperatorWorkspace video evidence and compact layout", () => {
  it.each<ServiceType>(["POLICE", "DEPANNAGE", "AMBULANCE", "POMPIERS"])(
    "shows the open video player before %s accepts the alert",
    async (role) => {
      currentRole = role;
      const serviceAlert = makeIncidentAlert({ id: 42, serviceType: role, status: "SENT" });
      const incident = makeIncident({
        id: 5,
        reference: "INC-1005",
        cameraId: "cam-07",
        videoUrl: "/media/INC-1005.mp4",
        status: "ALERT_SENT",
        alerts: [serviceAlert],
      });
      const alert = makeAlert({
        id: 42,
        incidentId: 5,
        incidentReference: "INC-1005",
        cameraId: "cam-07",
        videoUrl: "/media/INC-1005.mp4",
        serviceType: role,
        status: "SENT",
      });

      const getIncident = vi.spyOn(api, "incident").mockResolvedValue(incident);
      const getAlert = vi.spyOn(api, "alert").mockResolvedValue(alert);
      try {
        const { container } = render(
          <MemoryRouter>
            <OperatorWorkspace id={5} />
          </MemoryRouter>,
        );

        expect(await screen.findByText("Video evidence")).toBeTruthy();
        expect(container.querySelector(".ws-col-main video")?.getAttribute("src")).toBe("/media/INC-1005.mp4");
        expect(container.querySelector(".ws-col-side .decision-card")).not.toBeNull();
      } finally {
        getIncident.mockRestore();
        getAlert.mockRestore();
      }
    },
  );

  it("collapses the video into 'Review accident video' and moves Police intervention in its place once accepted", async () => {
    currentRole = "POLICE";
    const serviceAlert = makeIncidentAlert({
      id: 42,
      serviceType: "POLICE",
      status: "ACCEPTED",
      assignedOperator: "Unit 01",
      acceptedAt: "2026-10-20T10:06:00Z",
    });
    const incident = makeIncident({
      id: 5,
      reference: "INC-1005",
      cameraId: "cam-07",
      videoUrl: "/media/INC-1005.mp4",
      status: "IN_PROGRESS",
      alerts: [serviceAlert],
    });
    const alert = makeAlert({
      id: 42,
      incidentId: 5,
      incidentReference: "INC-1005",
      cameraId: "cam-07",
      videoUrl: "/media/INC-1005.mp4",
      serviceType: "POLICE",
      status: "ACCEPTED",
      assignedOperator: "Unit 01",
      acceptedAt: "2026-10-20T10:06:00Z",
      canAccept: false,
      canUpdate: true,
    });

    const getIncident = vi.spyOn(api, "incident").mockResolvedValue(incident);
    const getAlert = vi.spyOn(api, "alert").mockResolvedValue(alert);
    try {
      const { container } = render(
        <MemoryRouter>
          <OperatorWorkspace id={5} />
        </MemoryRouter>,
      );

      const reviewButton = await screen.findByRole("button", { name: "Review accident video" });
      expect(reviewButton).toBeTruthy();
      expect(container.querySelector("video")).toBeNull();
      // Police intervention moved into the main column where the video player was
      expect(container.querySelector(".ws-col-main .decision-card")).not.toBeNull();
      expect(container.querySelector(".ws-col-side .decision-card")).toBeNull();

      // Clicking the button re-opens the clip on demand
      fireEvent.click(reviewButton);
      expect(container.querySelector("video")?.getAttribute("src")).toBe("/media/INC-1005.mp4");
      fireEvent.click(screen.getByRole("button", { name: "Hide accident video" }));
      expect(container.querySelector("video")).toBeNull();
    } finally {
      getIncident.mockRestore();
      getAlert.mockRestore();
    }
  });
});
