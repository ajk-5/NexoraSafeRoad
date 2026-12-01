import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

import { UnlockAccount } from "../pages/Login";
import { ApiError } from "../services/api";
import { makeOperator } from "../test/fixtures";
import { ChangePassword } from "./ChangePassword";

const changePassword = vi.hoisted(() => vi.fn());
vi.mock("../services/auth", () => ({ useAuth: () => ({ changePassword, operator: makeOperator({ username: "admin1" }) }) }));
beforeEach(() => { changePassword.mockReset(); });

function renderSettings() {
  render(<MemoryRouter initialEntries={["/admin/settings"]}><Routes>
    <Route path="/admin/settings" element={<ChangePassword />} />
    <Route path="/unlock" element={<UnlockAccount />} />
  </Routes></MemoryRouter>);
}

async function fill(password: string, confirm = password) {
  await userEvent.type(screen.getByLabelText("Current password"), "existing-password");
  await userEvent.type(screen.getByLabelText("New password"), password);
  await userEvent.type(screen.getByLabelText("Confirm new password"), confirm);
  await userEvent.click(screen.getByRole("button", { name: "Update password" }));
}

it("changes the password and clears all password fields", async () => {
  changePassword.mockResolvedValue(undefined);
  renderSettings();
  await fill("Three otters cross 2 rivers!");
  expect(changePassword).toHaveBeenCalledWith("existing-password", "Three otters cross 2 rivers!");
  expect(await screen.findByRole("status")).toBeTruthy();
  expect((screen.getByLabelText("Current password") as HTMLInputElement).value).toBe("");
  expect((screen.getByLabelText("New password") as HTMLInputElement).value).toBe("");
  expect((screen.getByLabelText("Confirm new password") as HTMLInputElement).value).toBe("");
});

it("rejects a weak password before sending it", async () => {
  renderSettings();
  await fill("passwordpassword");
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(changePassword).not.toHaveBeenCalled();
});

it("rejects mismatched confirmation before sending it", async () => {
  renderSettings();
  await fill("Three otters cross 2 rivers!", "A different long password 42!");
  expect(await screen.findByText("The two passwords are different.")).toBeTruthy();
  expect(changePassword).not.toHaveBeenCalled();
});

it("opens the unlock form when a wrong current password locks the account", async () => {
  changePassword.mockRejectedValue(new ApiError(423, "ACCOUNT_LOCKED", "This account is locked."));
  renderSettings();
  await fill("Three otters cross 2 rivers!");
  expect(await screen.findByRole("heading", { name: "Request an account unlock" })).toBeTruthy();
  expect((screen.getByLabelText("Username") as HTMLInputElement).value).toBe("admin1");
});
