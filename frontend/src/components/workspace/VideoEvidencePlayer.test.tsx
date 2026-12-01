import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { VideoEvidence } from "./VideoEvidencePlayer";

const evidence = { url: "/media/INC-1001.mp4", cameraId: "cam-01", detectedAt: "2026-11-30T10:00:00Z" };

it("collapses the player when an incident is confirmed", () => {
  const { container, rerender } = render(<VideoEvidence {...evidence} reviewOnly={false} />);
  expect(container.querySelector("video")).toBeTruthy();
  rerender(<VideoEvidence {...evidence} reviewOnly />);
  expect(container.querySelector("video")).toBeNull();
  expect(screen.getByRole("button", { name: "Review accident video" })).toBeTruthy();
});

it("loads the confirmed incident's clip on request and releases it when closed", () => {
  const { container } = render(<VideoEvidence {...evidence} reviewOnly />);
  fireEvent.click(screen.getByRole("button", { name: "Review accident video" }));
  expect(container.querySelector("video")?.getAttribute("src")).toBe(evidence.url);
  expect(screen.getByRole("button", { name: "Hide accident video" }).getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Hide accident video" }));
  expect(container.querySelector("video")).toBeNull();
  expect(screen.getByRole("button", { name: "Review accident video" }).getAttribute("aria-expanded")).toBe("false");
});
