import { changeLanguage, language, type Language } from "./language";

export function LanguageSelect({ className }: { className?: string }) {
  const label = language === "fr" ? "Langue" : "Language";
  return (
    <select aria-label={label} className={className} value={language}
      onChange={(event) => changeLanguage(event.target.value as Language)}>
      <option lang="fr" value="fr">Français</option>
      <option lang="en" value="en">English</option>
    </select>
  );
}
