import { t } from "../i18n/messages";
import { passwordRules } from "../services/passwordPolicy";
import { Icon } from "./Icon";

/** The password rules, ticked off live as the person types. */
export function PasswordChecklist({ password, username, id }: { password: string; username?: string; id?: string }) {
  return (
    <div className="password-checklist" id={id}>
      <ul aria-label={t("Password requirements")}>
        {passwordRules(password, username).map((rule) => (
          <li key={rule.label} className={rule.met ? "met" : undefined}>
            <Icon name={rule.met ? "check" : "x"} size="sm" />
            <span>{rule.label}<span className="visually-hidden">{rule.met ? t(" (met)") : t(" (required)")}</span></span>
          </li>
        ))}
      </ul>
      <p>{t("Longer passwords are harder to guess. Spaces are allowed alongside a symbol.")}</p>
    </div>
  );
}
