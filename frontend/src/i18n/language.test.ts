import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  vi.resetModules();
});

it("uses the first supported browser language and preserves names in translated messages", async () => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["de-DE", "fr-CA", "en"]);
  const { t } = await import("./messages");
  expect(document.documentElement.lang).toBe("fr");
  expect(t("Assigned to {0}", "Map")).toBe("Attribué à Map");
  const { apiErrorText } = await import("./serverText");
  expect(apiErrorText("Wrong username or password. After 3 failed attempts in a row a super admin must unlock the account."))
    .toContain("Après 3 tentatives");
});

it("translates generated dispatch reasons and preserves an operator's own words", async () => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-FR"]);
  const { suggestionText } = await import("./serverText");
  expect(suggestionText("Secure the scene and manage traffic")).toBe("Sécuriser les lieux et réguler la circulation");
  expect(suggestionText("Remove 3 damaged vehicles")).toBe("Enlever les 3 véhicules endommagés");
  expect(suggestionText("Map")).toBe("Map");
});

it("keeps the active settings URL and uses the saved choice on the next visit", async () => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(["fr-FR"]);
  const reload = vi.fn();
  vi.stubGlobal("location", { href: "http://localhost/admin/settings", search: "", reload });
  const { changeLanguage } = await import("./language");
  changeLanguage("en");
  expect(reload).toHaveBeenCalledOnce();
  vi.resetModules();
  const { language } = await import("./language");
  expect(language).toBe("en");
  const { t } = await import("./messages");
  expect(t("Sign in")).toBe("Sign in");
});

it("carries an explicit selection to login when browser storage is blocked", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
  vi.stubGlobal("location", { href: "http://localhost/?lang=fr#faq", search: "?lang=fr", replace: vi.fn() });
  const { changeLanguage, loginHref } = await import("./language");
  expect(loginHref).toBe("/login?lang=fr");
  changeLanguage("en");
  expect(location.replace).toHaveBeenCalledWith("http://localhost/?lang=en#faq");
});
