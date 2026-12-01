import { expect, it } from "vitest";
import { passwordError, passwordRules } from "./passwordPolicy";

it.each([
  "short", "Sh0rt!pass", "passwordpassword", "PASSWORD-PASSWORD", "123456789012345", "a".repeat(20), "abcd".repeat(8), " ".repeat(20),
  "Aa1!".repeat(33), "alllowercase123!", "ALLUPPERCASE123!", "NoDigitsHere!!!", "NoSpecial123456", "Password1234!",
  "Several otters cross 2 rivers",
])("rejects a weak or invalid password: %s", (password) => {
  expect(passwordError(password)).toBeTruthy();
});

it.each(["Three otters cross 2 rivers!", "aB3!dE6@gH9#", "Une longue phrase française n°1", "Bonjour-2026-Paris"])("allows a strong password: %s", (password) => {
  expect(passwordError(password)).toBeNull();
});

it("rejects a password containing the username", () => {
  expect(passwordError("Police1-is-great!", "police1")).toBeTruthy();
  expect(passwordError("Police1-is-great!", "admin2")).toBeNull();
});

it("reports each missing category", () => {
  const unmet = (password: string) => passwordRules(password).filter((rule) => !rule.met).map((rule) => rule.label);
  expect(unmet("abcdefghij1!")).toEqual(["An uppercase letter"]);
  expect(unmet("Abcdefghijk1")).toEqual(["A symbol such as ! @ # % & *"]);
  expect(unmet("Abcdefghij 1")).toEqual(["A symbol such as ! @ # % & *"]);
});
