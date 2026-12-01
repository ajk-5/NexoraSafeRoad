export type Language = "en" | "fr";

const storageKey = "saferoad.language";

function preferredLanguage(): Language {
  const override = new URLSearchParams(location.search).get("lang");
  if (override === "fr" || override === "en") return override;
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "fr" || saved === "en") return saved;
  } catch { /* Use the browser preference when storage is unavailable. */ }
  for (const locale of navigator.languages) {
    const primary = locale.split("-")[0]?.toLowerCase();
    if (primary === "fr" || primary === "en") return primary;
  }
  return "en";
}

export const language = preferredLanguage();
document.documentElement.lang = language;

// Back/forward navigation can restore an entire document from before a language change.
window.addEventListener("pageshow", (event) => {
  if (event.persisted && preferredLanguage() !== language) location.reload();
});

export const loginHref = new URLSearchParams(location.search).has("lang") ? `/login?lang=${language}` : "/login";

/** Reload the current view so route titles, charts and notifications all use the same language. */
export function changeLanguage(next: Language): void {
  if (next === language) return;
  const url = new URL(location.href);
  try {
    localStorage.setItem(storageKey, next);
    url.searchParams.delete("lang");
  } catch {
    url.searchParams.set("lang", next);
  }
  if (url.href === location.href) location.reload();
  else location.replace(url.href);
}
