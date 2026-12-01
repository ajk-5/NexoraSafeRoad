import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../../services/api";
import { makeOperator } from "../../test/fixtures";
import { CreateAccount, SuperadminAccounts } from "./Accounts";

const api = vi.hoisted(() => ({ createOperator: vi.fn(), operators: vi.fn(), unlockOperator: vi.fn() }));

vi.mock("../../services/auth", () => ({ useOperator: () => makeOperator({ id: 1, role: "SUPERADMIN" }) }));

vi.mock("../../services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return { ...actual, api };
});

// Braces matter: a function returned from beforeEach is run as a cleanup step after each test.
beforeEach(() => {
  api.createOperator.mockReset();
  api.operators.mockReset();
  api.unlockOperator.mockReset();
});

it("shows pending unlock requests and clears a request after the super admin unlocks the account", async () => {
  const unlocked = makeOperator({ id: 2, displayName: "Police Dispatcher", username: "police1", locked: false });
  const locked = { ...unlocked, locked: true, unlockRequestedAt: "2026-10-20T10:05:00Z" };
  api.operators.mockResolvedValueOnce([locked]).mockResolvedValue([unlocked]);
  api.unlockOperator.mockResolvedValue(unlocked);
  render(<MemoryRouter><SuperadminAccounts /></MemoryRouter>);

  expect(await screen.findByText("1 unlock request")).toBeTruthy();
  const account = screen.getByText("police1").closest("tr")!;
  expect(within(account).getByText("Locked")).toBeTruthy();
  expect(within(account).getByText(/Requested/)).toBeTruthy();
  await userEvent.click(within(account).getByRole("button", { name: "Unlock police1" }));
  expect(api.unlockOperator).toHaveBeenCalledWith(2);
  await waitFor(() => expect(within(account).getByText("Allowed")).toBeTruthy());
  expect(screen.queryByText("1 unlock request")).toBeNull();
});

async function fill(password = "Three otters cross 2 rivers!", confirm = password) {
  await userEvent.type(screen.getByLabelText("Full name"), "Police Operator 02");
  await userEvent.type(screen.getByLabelText("Username"), "police2");
  await userEvent.selectOptions(screen.getByLabelText("Role"), "POLICE");
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.type(screen.getByLabelText("Confirm password"), confirm);
}

describe("create an account (super admin)", () => {
  it("creates the account and says so once the server confirmed", async () => {
    api.createOperator.mockResolvedValue(makeOperator({ username: "police2", role: "POLICE", status: "OFFLINE" }));
    const onCreated = vi.fn();
    render(<CreateAccount onCreated={onCreated} />);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(api.createOperator).toHaveBeenCalledWith({ displayName: "Police Operator 02", username: "police2", role: "POLICE", password: "Three otters cross 2 rivers!" });
    expect(await screen.findByText(/created \(Police\)/)).toBeTruthy();
    expect(onCreated).toHaveBeenCalled();
  });

  it("will not submit two different passwords", async () => {
    render(<CreateAccount onCreated={vi.fn()} />);
    await fill("Three otters cross 2 rivers!", "different1");
    expect(screen.getByText("The two passwords are different.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Create account" }) as HTMLButtonElement).disabled).toBe(true);
    expect(api.createOperator).not.toHaveBeenCalled();
  });

  it("explains why the server refused it", async () => {
    api.createOperator.mockRejectedValue(new ApiError(409, "USERNAME_TAKEN", "The username 'police2' is already used."));
    render(<CreateAccount onCreated={vi.fn()} />);
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText(/already used/)).toBeTruthy();
  });
});
