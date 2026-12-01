import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./landing.css";

import { createRoot } from "react-dom/client";
import { language } from "../i18n/language";
import { Landing } from "./Landing";

document.title = language === "fr"
  ? "Nexora | Une ville plus sûre, plus connectée"
  : "Nexora | A safer, more connected city";
document.body.className = "relative antialiased text-slate-800 bg-white";
createRoot(document.getElementById("root")!).render(<Landing />);
