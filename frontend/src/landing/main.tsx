import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./landing.css";

import { createRoot } from "react-dom/client";
import { language } from "../i18n/language";
import { Landing } from "./Landing";
import { getPolicy } from "./legalContent";
import { matchLegalPath } from "./legalPaths";
import { LegalPage } from "./LegalPolicies";

const legalRoute = matchLegalPath(location.pathname);
const policyId = legalRoute === "index" ? undefined : legalRoute ?? undefined;
const legalTitle = policyId ? getPolicy(policyId).title : language === "fr" ? "Informations légales" : "Legal information";
document.title = legalRoute === null
  ? (language === "fr" ? "Nexora | Une ville plus sûre, plus connectée" : "Nexora | A safer, more connected city")
  : `${legalTitle} | Nexora SafeRoad`;
document.body.className = "relative antialiased text-slate-800 bg-white";
createRoot(document.getElementById("root")!).render(legalRoute === null ? <Landing /> : <LegalPage policyId={policyId} />);
