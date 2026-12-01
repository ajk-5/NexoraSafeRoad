import { useRef, useState } from "react";
import { LanguageSelect } from "../i18n/LanguageSelect";
import { language, loginHref } from "../i18n/language";
import { faqs } from "./faqs";

const copy = (english: string, french: string) => language === "fr" ? french : english;

export function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [tab, setTab] = useState(1);
  const [openFaqs, setOpenFaqs] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  function openDemo() {
    setSubmitted(false);
    dialog.current?.showModal();
  }
  function toggleFaq(index: number) {
    setOpenFaqs(previous => previous.includes(index) ? previous.filter(i => i !== index) : [...previous, index]);
  }
  function tabButton(index: number) {
    const state = tab === index ? "bg-white text-nexora-600 shadow-sm" : "text-slate-600 hover:text-slate-900";
    return "px-5 py-2.5 rounded-xl text-sm font-bold transition-all " + state;
  }

  return <>
    {/* HERO BACKGROUND DECORATION */}
    <div className="absolute top-0 right-0 w-full lg:w-2/3 h-[900px] hero-bg-gradient pointer-events-none -z-10"></div>
    <div className="absolute top-0 left-0 w-full h-[600px] bg-grid-pattern opacity-60 pointer-events-none -z-10"></div>

    {/* NAVIGATION HEADER */}
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-100 transition-all duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">

            {/* BRAND LOGO (Exact 1:1 SVG Recreation of Nexora Logo) */}
            <a href="#" className="flex items-center gap-3 group">
                <div className="w-10 h-10 flex items-center justify-center transition-transform group-hover:scale-105">
                    <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md">
                        <defs>
                            {/* Tower Gradients */}
                            <linearGradient id="towerGradLeft" x1="0%" y1="100%" x2="0%" y2="0%">
                                <stop offset="0%" stopColor="#0052cc"/>
                                <stop offset="100%" stopColor="#38bdf8"/>
                            </linearGradient>
                            <linearGradient id="towerGradMid" x1="0%" y1="100%" x2="0%" y2="0%">
                                <stop offset="0%" stopColor="#0066ff"/>
                                <stop offset="50%" stopColor="#38bdf8"/>
                                <stop offset="100%" stopColor="#ffffff"/>
                            </linearGradient>
                            <linearGradient id="towerGradRight" x1="0%" y1="100%" x2="0%" y2="0%">
                                <stop offset="0%" stopColor="#0040b3"/>
                                <stop offset="100%" stopColor="#0099ff"/>
                            </linearGradient>
                            {/* Foreground N Gradient */}
                            <linearGradient id="nForegroundGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#ffffff"/>
                                <stop offset="70%" stopColor="#f0f7ff"/>
                                <stop offset="100%" stopColor="#cbe3ff"/>
                            </linearGradient>
                            <linearGradient id="nFoldShadow" x1="0%" y1="0%" x2="100%" y2="100%">
                                <stop offset="0%" stopColor="#0088ff"/>
                                <stop offset="100%" stopColor="#0052cc"/>
                            </linearGradient>
                        </defs>

                        {/* 3 BACKGROUND TOWERS WITH SLANTED TOPS */}
                        <polygon points="28,28 38,23 38,65 28,65" fill="url(#towerGradLeft)"/>
                        <polygon points="42,15 55,10 55,75 42,75" fill="url(#towerGradMid)"/>
                        <polygon points="59,23 67,19 67,72 59,72" fill="url(#towerGradRight)"/>

                        {/* FOREGROUND N STRUCTURE */}
                        <polygon points="22,41 35,34 35,88 22,88" fill="url(#nForegroundGrad)"/>
                        <polygon points="35,41 70,72 70,88 35,56" fill="url(#nForegroundGrad)"/>
                        {/* Ribbon Fold Shadow */}
                        <polygon points="60,63 70,72 70,88" fill="url(#nFoldShadow)" opacity="0.9"/>
                        <polygon points="70,42 83,42 83,88 70,88" fill="url(#nForegroundGrad)"/>
                    </svg>
                </div>
                <span className="font-heading font-extrabold text-2xl tracking-tight text-slate-900">Nexora</span>
            </a>

            {/* NAV LINKS */}
            <nav className="hidden lg:flex items-center gap-6">
                <a href="#solution" className="text-sm font-semibold text-nexora-600 relative after:absolute after:bottom-[-6px] after:left-0 after:w-full after:h-[2px] after:bg-nexora-600">Solution</a>
                <a href="#avantages" className="text-sm font-medium text-slate-600 hover:text-nexora-600 transition-colors">{copy("Benefits", "Avantages")}</a>
                <a href="#faq" className="text-sm font-medium text-slate-600 hover:text-nexora-600 transition-colors">FAQ</a>
                <a href="#contact" className="text-sm font-medium text-slate-600 hover:text-nexora-600 transition-colors">Contact</a>
            </nav>

            {/* NAV CTA */}
            <div className="hidden lg:flex items-center gap-4">
                <LanguageSelect className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm" />
                <a href={loginHref} className="text-sm font-semibold text-nexora-600 hover:underline">{copy("Sign in", "Se connecter")}</a>
                <button onClick={openDemo} className="px-5 py-2.5 rounded-full bg-slate-900 hover:bg-nexora-600 text-white text-sm font-semibold transition-all duration-300 shadow-md hover:shadow-nexora-600/30 flex items-center gap-2 group">
                    <span>{copy("Request a demo", "Demander une démo")}</span>
                    <i className="fa-solid fa-arrow-right text-xs transition-transform group-hover:translate-x-1"></i>
                </button>
            </div>

            {/* MOBILE MENU BUTTON */}
            <button onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu" aria-controls="mobileMenu" aria-expanded={menuOpen} className="lg:hidden p-2 text-slate-600 hover:text-slate-900 focus:outline-none">
                <i className="fa-solid fa-bars text-xl" id="menuIcon"></i>
            </button>
        </div>

        {/* MOBILE MENU CONTAINER */}
        <div id="mobileMenu" hidden={!menuOpen} className="lg:hidden bg-white border-b border-slate-100 px-4 pt-2 pb-6 space-y-3">
            <a href="#solution" onClick={() => setMenuOpen(!menuOpen)} className="block py-2 text-base font-semibold text-nexora-600">Solution</a>
            <a href="#avantages" onClick={() => setMenuOpen(!menuOpen)} className="block py-2 text-base font-medium text-slate-600">{copy("Benefits", "Avantages")}</a>
            <a href="#faq" onClick={() => setMenuOpen(!menuOpen)} className="block py-2 text-base font-medium text-slate-600">FAQ</a>
            <a href="#contact" onClick={() => setMenuOpen(!menuOpen)} className="block py-2 text-base font-medium text-slate-600">Contact</a>
            <LanguageSelect className="rounded-md border border-slate-200 px-3 py-2" />
            <a href={loginHref} className="block py-2 font-semibold text-nexora-600">{copy("Sign in", "Se connecter")}</a>
            <button onClick={() => { setMenuOpen(false); openDemo(); }} className="w-full mt-2 py-3 rounded-full bg-nexora-600 text-white font-semibold text-center flex items-center justify-center gap-2">
                <span>{copy("Request a demo", "Demander une démo")}</span>
                <i className="fa-solid fa-arrow-right text-xs"></i>
            </button>
        </div>
    </header>

    <main>
        {/* HERO SECTION */}
        <section className="pt-10 pb-16 md:pt-16 md:pb-24 overflow-hidden" id="solution">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">

                    {/* LEFT COLUMN: COPY & CTA */}
                    <div className="lg:col-span-5 space-y-6 text-left">

                        {/* Pill Badge */}
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-nexora-50 border border-nexora-200 text-nexora-600 text-sm font-semibold">
                            <span className="w-2 h-2 rounded-full bg-nexora-500 animate-pulse"></span>
                            {copy("For more responsive local government", "Pour des collectivités plus réactives")}
                        </div>

                        {/* Main Heading */}
                        <h1 className="font-heading text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
                            {copy("Nexora, a", "Nexora, une ville")} <span className="text-nexora-600">{copy("safer", "plus sûre")}</span>{copy(", more connected city.", ", plus connectée.")}
                        </h1>

                        {/* Subtitle */}
                        <p className="text-lg text-slate-600 leading-relaxed max-w-xl">
                            {copy("An intelligent solution to anticipate incidents, coordinate local operations and keep your community safe.", "Une solution intelligente pour anticiper les incidents, optimiser la gestion de votre territoire et renforcer la sécurité de vos citoyens.")}
                        </p>

                        {/* Primary CTA Button */}
                        <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
                            <button onClick={openDemo} className="px-8 py-4 rounded-full bg-nexora-600 hover:bg-nexora-700 text-white text-base font-bold transition-all shadow-lg shadow-nexora-600/30 hover:shadow-nexora-600/50 flex items-center justify-center gap-3 transform hover:-translate-y-0.5">
                                <span>{copy("Request a demo", "Demander une démo")}</span>
                                <i className="fa-solid fa-arrow-right text-sm"></i>
                            </button>
                            <a href="#avantages" className="px-6 py-4 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-center transition-colors">
                                {copy("Explore the system", "Découvrir le système")}
                            </a>
                        </div>

                        {/* Trust micro-copy */}
                        <div className="pt-4 flex items-center gap-6 text-xs font-medium text-slate-500">
                            <span className="flex items-center gap-1.5"><i className="fa-solid fa-shield-halved text-emerald-500 text-sm"></i> {copy("GDPR certified & sovereign", "Certifié RGPD & Souverain")}</span>
                            <span className="flex items-center gap-1.5"><i className="fa-solid fa-bolt text-amber-500 text-sm"></i> {copy("Rapid deployment", "Déploiement rapide")}</span>
                        </div>
                    </div>

                    {/* RIGHT COLUMN: INTERACTIVE LAPTOP DASHBOARD MOCKUP */}
                    <div className="lg:col-span-7 relative">
                        {/* Ambient Glow */}
                        <div className="absolute -inset-1 bg-gradient-to-r from-nexora-500 to-cyan-400 rounded-3xl blur-2xl opacity-20 animate-pulse-glow pointer-events-none"></div>

                        {/* LAPTOP FRAME */}
                        <div className="relative mx-auto max-w-[780px] bg-slate-900 rounded-t-2xl p-2 sm:p-2.5 shadow-2xl border border-slate-700">

                            {/* Screen Bezel & Web Camera */}
                            <div className="relative bg-slate-950 rounded-xl overflow-hidden border border-slate-800 shadow-inner">
                                <div className="w-full bg-slate-900 h-6 flex items-center px-4 justify-between border-b border-slate-800/80">
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80"></div>
                                        <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80"></div>
                                        <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80"></div>
                                    </div>
                                    <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                                        <i className="fa-solid fa-lock text-emerald-400"></i> nexora.collectivites.fr/operations-console
                                    </div>
                                    <div className="w-3"></div>
                                </div>

                                {/* DASHBOARD APP UI (SafeRoad / Nexora Operations Console) */}
                                <div className="grid grid-cols-12 min-h-[440px] sm:min-h-[500px] bg-slate-100 text-slate-800 font-sans text-[11px]">

                                    {/* 1. LEFT NAVIGATION SIDEBAR (Dark Navy) */}
                                    <div className="col-span-2 bg-[#0b1426] text-white p-2.5 border-r border-slate-800 flex flex-col justify-between select-none">
                                        <div className="space-y-4">
                                            {/* Logo Header */}
                                            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
                                                <div className="w-6 h-6 flex items-center justify-center shrink-0">
                                                    <svg viewBox="0 0 100 100" className="w-full h-full">
                                                        <polygon points="28,28 38,23 38,65 28,65" fill="#38bdf8"/>
                                                        <polygon points="42,15 55,10 55,75 42,75" fill="#ffffff"/>
                                                        <polygon points="59,23 67,19 67,72 59,72" fill="#0066ff"/>
                                                        <polygon points="22,41 35,34 35,88 22,88" fill="#ffffff"/>
                                                        <polygon points="35,41 70,72 70,88 35,56" fill="#ffffff"/>
                                                        <polygon points="70,42 83,42 83,88 70,88" fill="#ffffff"/>
                                                    </svg>
                                                </div>
                                                <div className="hidden sm:block leading-tight">
                                                    <div className="font-bold text-xs text-white">Nexora</div>
                                                    <div className="text-[9px] text-slate-400">{copy("Operations console", "Console des opérations")}</div>
                                                </div>
                                            </div>

                                            {/* Nav List */}
                                            <nav className="space-y-1">
                                                <a href="#" className="flex items-center gap-2 px-2 py-1.5 rounded-md bg-blue-600 text-white font-medium">
                                                    <i className="fa-solid fa-table-cells-large text-xs"></i>
                                                    <span className="hidden sm:inline">{copy("Dashboard", "Tableau de bord")}</span>
                                                </a>
                                                <a href="#" className="flex items-center gap-2 px-2 py-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/50">
                                                    <i className="fa-solid fa-bell text-xs"></i>
                                                    <span className="hidden sm:inline">{copy("Incidents", "Incidents")}</span>
                                                </a>
                                                <a href="#" className="flex items-center gap-2 px-2 py-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/50">
                                                    <i className="fa-solid fa-map-location-dot text-xs"></i>
                                                    <span className="hidden sm:inline">{copy("Map", "Carte")}</span>
                                                </a>
                                                <a href="#" className="flex items-center gap-2 px-2 py-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/50">
                                                    <i className="fa-solid fa-clock-rotate-left text-xs"></i>
                                                    <span className="hidden sm:inline">{copy("History", "Historique")}</span>
                                                </a>
                                            </nav>
                                        </div>
                                    </div>

                                    {/* MAIN CONSOLE AREA */}
                                    <div className="col-span-10 flex flex-col bg-slate-50">

                                        {/* Top Header Bar */}
                                        <div className="h-10 bg-white border-b border-slate-200 px-3 flex items-center justify-between">
                                            <span className="font-bold text-slate-800 text-xs">{copy("Dashboard", "Tableau de bord")}</span>

                                            <div className="flex items-center gap-3 text-[10px]">
                                                <span className="flex items-center gap-1 font-semibold text-emerald-600"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> {copy("Live", "En direct")}</span>
                                                <span className="flex items-center gap-1 font-semibold text-slate-600"><span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span> {copy("Busy", "Occupé")}</span>
                                                <span className="flex items-center gap-1 font-semibold text-slate-500"><i className="fa-solid fa-pause text-[9px]"></i> {copy("Pause", "Pause")}</span>

                                                <div className="h-4 w-px bg-slate-200"></div>

                                                <button className="text-slate-400 hover:text-slate-600"><i className="fa-regular fa-bell text-xs"></i></button>

                                                <div className="flex items-center gap-1.5">
                                                    <div className="w-5 h-5 rounded-full bg-slate-900 text-white font-bold text-[9px] flex items-center justify-center">AO</div>
                                                    <span className="font-semibold text-slate-700 hidden sm:inline">{copy("Admin Operator 01", "Opérateur 01")}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Dashboard Sub-grid: Incidents Column (Left 3.5) + Main Workspace (Right 8.5) */}
                                        <div className="grid grid-cols-12 flex-1 p-2.5 gap-2.5 overflow-hidden">

                                            {/* LEFT SUB-PANEL: Incident Queue */}
                                            <div className="col-span-4 bg-white rounded-lg border border-slate-200 p-2 flex flex-col gap-2">
                                                {/* Queue Header & Filters */}
                                                <div className="flex items-center justify-between pb-1">
                                                    <span className="font-bold text-slate-800 text-[11px]">{copy("Incident queue", "File d’attente des incidents")}</span>
                                                    <i className="fa-solid fa-magnifying-glass text-slate-400 text-[10px]"></i>
                                                </div>

                                                {/* Filter Pill Tabs */}
                                                <div className="flex items-center gap-1 text-[9px] bg-slate-100 p-0.5 rounded-md">
                                                    <button className="px-2 py-0.5 rounded bg-white font-bold text-slate-800 shadow-sm">{copy("All 3", "Tous 3")}</button>
                                                    <button className="px-2 py-0.5 rounded text-slate-500 font-medium">{copy("Waiting 0", "En attente 0")}</button>
                                                    <button className="px-2 py-0.5 rounded text-slate-500 font-medium">{copy("Mine 3", "Mes dossiers 3")}</button>
                                                    <button className="px-2 py-0.5 rounded text-slate-500 font-medium">{copy("High 0", "Gravité élevée 0")}</button>
                                                </div>

                                                {/* Sort Dropdowns */}
                                                <div className="flex items-center justify-between text-[9px] text-slate-500 pt-1">
                                                    <span>{copy("Order", "Ordre")}</span>
                                                    <div className="flex items-center gap-1">
                                                        <span className="px-1.5 py-0.5 border border-slate-200 rounded font-semibold text-slate-700">{copy("Priority", "Priorité")}</span>
                                                        <span className="px-1.5 py-0.5 border border-slate-200 rounded text-slate-500">{copy("Newest", "Plus récents")}</span>
                                                    </div>
                                                </div>

                                                {/* Incident Cards List */}
                                                <div className="space-y-1.5 overflow-y-auto text-[10px]">
                                                    {/* CARD 1 (Active Selected) */}
                                                    <div className="p-2 rounded-lg border-2 border-blue-500 bg-blue-50/40 space-y-1 relative shadow-sm">
                                                        <div className="flex items-center justify-between">
                                                            <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-700 font-bold text-[9px]">{copy("● Medium", "● Moyenne")}</span>
                                                            <span className="text-slate-500 text-[9px]">{copy("Assigned to you", "Vous est attribué")}</span>
                                                            <span className="text-slate-400 text-[9px] font-mono">44 s</span>
                                                        </div>
                                                        <div className="font-bold text-slate-900">{copy("Possible road accident", "Suspicion d’accident de la route")}</div>
                                                        <div className="text-[9px] text-slate-500 flex items-center gap-1"><i className="fa-solid fa-location-dot"></i> 48.8566, 2.3522</div>
                                                        <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-[9px]">
                                                            <span className="text-blue-600 font-medium flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse"></span> {copy("Being reviewed", "En cours de vérification")}</span>
                                                            <span className="text-slate-400 font-mono">INC-1009</span>
                                                        </div>
                                                    </div>

                                                    {/* CARD 2 */}
                                                    <div className="p-2 rounded-lg border border-slate-200 bg-white space-y-1 hover:border-slate-300">
                                                        <div className="flex items-center justify-between">
                                                            <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-700 font-bold text-[9px]">{copy("● Medium", "● Moyenne")}</span>
                                                            <span className="text-slate-400 text-[9px] font-mono">480 h 25 min</span>
                                                        </div>
                                                        <div className="font-bold text-slate-800">{copy("Road accident", "Accident de la route")}</div>
                                                        <div className="text-[9px] text-slate-500 flex items-center gap-1"><i className="fa-solid fa-location-dot"></i> 48.8566, 2.3522</div>
                                                        <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[9px]">
                                                            <span className="text-slate-600 font-medium">{copy("Services responding", "Services en intervention")}</span>
                                                            <span className="text-slate-400 font-mono">INC-1001</span>
                                                        </div>
                                                        <div className="text-[8px] text-slate-400">{copy("Handled by Admin Operator 01", "Pris en charge par l’opérateur 01")}</div>
                                                    </div>

                                                    {/* CARD 3 */}
                                                    <div className="p-2 rounded-lg border border-slate-200 bg-white space-y-1 hover:border-slate-300">
                                                        <div className="flex items-center justify-between">
                                                            <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-700 font-bold text-[9px]">{copy("● Medium", "● Moyenne")}</span>
                                                            <span className="text-slate-400 text-[9px] font-mono">480 h 24 min</span>
                                                        </div>
                                                        <div className="font-bold text-slate-800">{copy("Collision - 2 vehicles", "Collision - 2 véhicules")}</div>
                                                        <div className="text-[9px] text-slate-500 flex items-center gap-1"><i className="fa-solid fa-location-dot"></i> 48.8566, 2.3522</div>
                                                        <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[9px]">
                                                            <span className="text-slate-600 font-medium">{copy("Services responding", "Services en intervention")}</span>
                                                            <span className="text-slate-400 font-mono">INC-1002</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* RIGHT MAIN WORKSPACE */}
                                            <div className="col-span-8 flex flex-col gap-2.5 overflow-y-auto">

                                                {/* Incident Main Title Header */}
                                                <div className="bg-white p-2.5 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                                    <div className="space-y-0.5">
                                                        <div className="flex items-center gap-2">
                                                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 font-bold text-[9px]">{copy("● Medium", "● Moyenne")}</span>
                                                            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 font-medium text-[9px]">{copy("Being reviewed", "En cours de vérification")}</span>
                                                        </div>
                                                        <h2 className="font-extrabold text-sm text-slate-900">{copy("Possible road accident", "Suspicion d’accident de la route")}</h2>
                                                        <div className="flex items-center gap-3 text-[9px] text-slate-500 font-mono">
                                                            <span>INCIDENT <strong className="text-slate-700">INC-1009</strong></span>
                                                            <span>{copy("LOCATION", "LIEU")} <strong className="text-slate-700">48.8566, 2.3522</strong></span>
                                                            <span>{copy("DETECTED", "DÉTECTION")} <strong className="text-slate-700">{copy("11:43 AM - 43s ago", "11 h 43 - il y a 43 s")}</strong></span>
                                                            <span>{copy("HANDLED BY", "PRIS EN CHARGE PAR")} <strong className="text-slate-700">{copy("You", "Vous")}</strong></span>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Top Row: Video Player + Decision Box */}
                                                <div className="grid grid-cols-12 gap-2.5">

                                                    {/* Video Evidence Player (Left 8) */}
                                                    <div className="col-span-8 bg-white rounded-lg border border-slate-200 p-2 space-y-1.5 flex flex-col">
                                                        <div className="flex items-center justify-between text-[10px] text-slate-600 font-semibold">
                                                            <span><i className="fa-solid fa-video text-blue-600 mr-1"></i> {copy("Video evidence", "Preuve vidéo")}</span>
                                                        </div>

                                                        {/* Simulated Video Display Frame */}
                                                        <div className="relative bg-slate-950 rounded-md overflow-hidden aspect-video flex items-center justify-center border border-slate-800 group">
                                                            {/* Background Mockup Image Overlay */}
                                                            <span className="flex h-full w-full items-center justify-center bg-slate-800 text-xs text-slate-400">{copy("Cam-01 road stream", "Cam-01 · vue de la route")}</span>

                                                            {/* Live Bounding Box overlay simulation */}
                                                            <div className="absolute inset-x-12 inset-y-8 border-2 border-dashed border-amber-400 rounded-md pointer-events-none flex items-start p-1">
                                                                <span className="bg-amber-400 text-slate-900 text-[8px] font-bold px-1 rounded">{copy("Vehicle Collision 89%", "Collision de véhicules 89 %")}</span>
                                                            </div>

                                                            {/* Overlay Control Bar */}
                                                            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-950/90 to-transparent p-1.5 flex items-center justify-between text-white text-[9px]">
                                                                <div className="flex items-center gap-2">
                                                                    <button className="w-5 h-5 rounded bg-blue-600 flex items-center justify-center text-[10px]"><i className="fa-solid fa-play"></i></button>
                                                                    <button className="text-slate-300 hover:text-white"><i className="fa-solid fa-rotate-right"></i></button>
                                                                    <span className="font-mono text-[9px] text-slate-300">0:10 / 0:20</span>
                                                                </div>
                                                                {/* Scrubber line */}
                                                                <div className="flex-1 mx-3 bg-slate-700 h-1 rounded-full relative">
                                                                    <div className="bg-blue-500 h-full w-1/2 rounded-full"></div>
                                                                </div>
                                                                <div className="flex items-center gap-2 text-slate-300">
                                                                    <i className="fa-solid fa-volume-high"></i>
                                                                    <i className="fa-solid fa-expand"></i>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="text-[8px] text-slate-400 font-mono">{copy("Camera cam-01 • recorded around the detection at 11:43 AM • 0:20 long", "Caméra cam-01 • enregistrement autour de la détection à 11 h 43 • durée 0:20")}</div>
                                                    </div>

                                                    {/* Decision & Map Right Column (Col 4) */}
                                                    <div className="col-span-4 flex flex-col gap-2.5">

                                                        {/* Your Decision Card */}
                                                        <div className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-2">
                                                            <div className="font-bold text-[10px] text-slate-800 flex items-center gap-1">
                                                                <i className="fa-solid fa-circle-check text-blue-600"></i> {copy("Your decision", "Votre décision")}
                                                            </div>

                                                            {/* Step indicators */}
                                                            <div className="flex items-center justify-between text-[8px] text-slate-400 border-b border-slate-100 pb-1.5 font-medium">
                                                                <span className="text-blue-600 font-bold border-b-2 border-blue-600 pb-0.5">{copy("1. Verify clip", "1. Vérifier la vidéo")}</span>
                                                                <span>{copy("2. Choose services", "2. Choisir les services")}</span>
                                                                <span>{copy("3. Send alert", "3. Envoyer l’alerte")}</span>
                                                            </div>

                                                            <div className="text-[9px] font-semibold text-slate-700">{copy("Watch the clip. Is this a real accident?", "Visionnez la vidéo. S’agit-il d’un accident ?")}</div>

                                                            <button className="w-full py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] flex items-center justify-center gap-1 shadow-sm">
                                                                <i className="fa-solid fa-check text-[9px]"></i> {copy("Confirm accident", "Confirmer l’accident")}
                                                            </button>
                                                            <button className="w-full py-1.5 rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50 font-bold text-[10px] flex items-center justify-center gap-1">
                                                                <i className="fa-solid fa-xmark text-[9px]"></i> {copy("False alarm", "Fausse alerte")}
                                                            </button>

                                                            <p className="text-[8px] text-slate-400 leading-tight">{copy("Confirming does not alert anyone yet; you choose the services next.", "La confirmation n’envoie aucune alerte. Vous choisirez ensuite les services à prévenir.")}</p>
                                                        </div>

                                                        {/* Mini Map Card */}
                                                        <div className="bg-white rounded-lg border border-slate-200 p-2 space-y-1.5 flex-1 flex flex-col">
                                                            <div className="flex items-center justify-between text-[9px] text-slate-700 font-bold">
                                                                <span><i className="fa-solid fa-location-dot text-rose-500 mr-1"></i> {copy("Location", "Lieu")}</span>
                                                                <a href="#" className="text-blue-600 text-[8px] font-normal hover:underline">{copy("Full map", "Carte complète")} <i className="fa-solid fa-arrow-up-right-from-square text-[7px]"></i></a>
                                                            </div>

                                                            {/* Mini Map view */}
                                                            <div className="relative bg-slate-200 rounded-md overflow-hidden flex-1 min-h-[90px] border border-slate-300">
                                                                <svg className="w-full h-full object-cover" viewBox="0 0 300 150">
                                                                    <rect width="300" height="150" fill="#e2e8f0"/>
                                                                    <path d="M 0 50 Q 150 90 300 30" stroke="#94a3b8" strokeWidth="8" fill="none"/>
                                                                    <path d="M 120 0 V 150 M 210 0 V 150" stroke="#cbd5e1" strokeWidth="4"/>
                                                                    <circle cx="150" cy="70" r="6" fill="#3b82f6" stroke="#ffffff" strokeWidth="2"/>
                                                                    <circle cx="170" cy="80" r="5" fill="#ef4444" stroke="#ffffff" strokeWidth="2"/>
                                                                </svg>
                                                                <div className="absolute top-1 left-1 bg-white/90 px-1 rounded text-[7px] font-mono shadow-xs">+ / -</div>
                                                            </div>

                                                            <div className="text-[8px] text-slate-400 leading-tight font-mono">
                                                                {copy("No road name from this camera • 48.85660, 2.35220 - camera cam-01", "Aucun nom de rue pour cette caméra • 48.85660, 2.35220 - caméra cam-01")}
                                                            </div>
                                                        </div>

                                                    </div>
                                                </div>

                                                {/* AI Assessment Section (Bottom Full Row) */}
                                                <div className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-2">
                                                    <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                                                        <div className="font-bold text-[10px] text-slate-800 flex items-center gap-1.5">
                                                            <i className="fa-solid fa-brain text-blue-600"></i> {copy("AI assessment", "Évaluation de l’IA")}
                                                        </div>
                                                        <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 font-semibold text-[8px]"><i className="fa-solid fa-microchip"></i> {copy("AI prediction - not verified", "Prédiction de l’IA - non vérifiée")}</span>
                                                    </div>

                                                    <div className="grid grid-cols-3 gap-3 text-[9px]">
                                                        <div>
                                                            <div className="text-slate-400 uppercase font-semibold text-[8px]">{copy("Predicted Type", "Type prédit")}</div>
                                                            <div className="font-bold text-slate-800 mt-0.5">{copy("Possible road accident", "Suspicion d’accident de la route")}</div>
                                                        </div>

                                                        <div>
                                                            <div className="text-slate-400 uppercase font-semibold text-[8px]">{copy("Estimated Severity", "Gravité estimée")}</div>
                                                            <div className="mt-0.5"><span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-700 font-bold text-[8px]">{copy("● Medium", "● Moyenne")}</span></div>
                                                        </div>

                                                        <div>
                                                            <div className="text-slate-400 uppercase font-semibold text-[8px]">{copy("Model Confidence", "Confiance du modèle")}</div>
                                                            <div className="flex items-center gap-2 mt-0.5">
                                                                <div className="flex-1 bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200">
                                                                    <div className="bg-blue-600 h-full w-[59%]"></div>
                                                                </div>
                                                                <span className="font-bold text-slate-800 font-mono">59%</span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Tags list */}
                                                    <div className="flex flex-wrap items-center gap-1.5 text-[8px] pt-1">
                                                        <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded font-medium"><i className="fa-solid fa-car text-[7px] mr-1"></i> {copy("0 vehicles", "0 véhicule")}</span>
                                                        <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded font-medium"><i className="fa-solid fa-user text-[7px] mr-1"></i> {copy("1 person visible", "1 personne visible")}</span>
                                                        <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded font-medium"><i className="fa-solid fa-fire text-[7px] mr-1"></i> {copy("No fire detected", "Aucun incendie détecté")}</span>
                                                        <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded font-medium"><i className="fa-solid fa-triangle-exclamation text-[7px] mr-1"></i> {copy("No overturned vehicle", "Aucun véhicule retourné")}</span>
                                                    </div>

                                                    <div className="p-1.5 rounded bg-amber-50 border border-amber-200 text-[8px] text-amber-800">
                                                        <strong>{copy("OPERATOR VERIFICATION:", "VÉRIFICATION PAR L’OPÉRATEUR :")}</strong> {copy("Not verified yet — this is only the AI's suspicion.", "En attente de vérification. Il s’agit d’une suspicion de l’IA.")}
                                                    </div>

                                                    <div className="flex items-center justify-between text-[9px] pt-1 border-t border-slate-100">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-slate-500 font-semibold text-[8px]">{copy("AI RECOMMENDS:", "RECOMMANDATION DE L’IA :")}</span>
                                                            <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700">Police</span>
                                                            <span className="px-2 py-0.5 rounded bg-slate-100 font-semibold text-slate-700">Ambulance</span>
                                                        </div>
                                                        <div className="text-blue-600 font-medium cursor-pointer flex items-center gap-1 text-[8px]">
                                                            <span>{copy("Why did the AI flag this?", "Pourquoi l’IA a-t-elle signalé cet incident ?")}</span>
                                                            <i className="fa-solid fa-chevron-down text-[7px]"></i>
                                                        </div>
                                                    </div>
                                                </div>

                                            </div>
                                        </div>
                                    </div>

                                </div>
                            </div>
                        </div>

                        {/* Laptop Stand / Base Frame */}
                        <div className="relative mx-auto max-w-[840px] h-3.5 bg-gradient-to-b from-slate-700 to-slate-800 rounded-b-xl shadow-2xl flex justify-center border-t border-slate-600">
                            <div className="w-24 h-1.5 bg-slate-900 rounded-b-md"></div>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        {/* FEATURE CARDS STRIP (Matching screenshot bottom row) */}
        <section className="py-12 bg-slate-50 border-y border-slate-200/80">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 divide-y md:divide-y-0 md:divide-x divide-slate-200">

                    {/* Feature 1 */}
                    <div className="pt-6 md:pt-0 md:px-6 flex items-start gap-4 group">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-nexora-600 flex items-center justify-center text-xl shrink-0 shadow-sm group-hover:bg-nexora-600 group-hover:text-white transition-all">
                            <i className="fa-solid fa-shield-check"></i>
                        </div>
                        <div>
                            <h3 className="font-heading font-bold text-slate-900 text-lg">{copy("Anticipate incidents", "Anticiper les incidents")}</h3>
                            <p className="text-slate-600 text-sm mt-1 leading-relaxed">
                                {copy("With precise recommendations in real time.", "Grâce à des recommandations précises et en temps réel.")}
                            </p>
                        </div>
                    </div>

                    {/* Feature 2 */}
                    <div className="pt-6 md:pt-0 md:px-6 flex items-start gap-4 group">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-nexora-600 flex items-center justify-center text-xl shrink-0 shadow-sm group-hover:bg-nexora-600 group-hover:text-white transition-all">
                            <i className="fa-solid fa-users"></i>
                        </div>
                        <div>
                            <h3 className="font-heading font-bold text-slate-900 text-lg">{copy("Coordinate your response", "Optimiser vos interventions")}</h3>
                            <p className="text-slate-600 text-sm mt-1 leading-relaxed">
                                {copy("Give your teams the information they need.", "En donnant à vos équipes les bonnes informations.")}
                            </p>
                        </div>
                    </div>

                    {/* Feature 3 */}
                    <div className="pt-6 md:pt-0 md:px-6 flex items-start gap-4 group">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-nexora-600 flex items-center justify-center text-xl shrink-0 shadow-sm group-hover:bg-nexora-600 group-hover:text-white transition-all">
                            <i className="fa-solid fa-chart-line"></i>
                        </div>
                        <div>
                            <h3 className="font-heading font-bold text-slate-900 text-lg">{copy("Manage your community more effectively", "Améliorer la gestion de votre territoire")}</h3>
                            <p className="text-slate-600 text-sm mt-1 leading-relaxed">
                                {copy("With reliable data you can act on.", "Avec des données fiables et exploitables.")}
                            </p>
                        </div>
                    </div>

                </div>
            </div>
        </section>

        {/* INTERACTIVE DEEP DIVE TABS */}
        <section className="py-20 bg-white" id="avantages">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center max-w-3xl mx-auto mb-16">
                    <h2 className="font-heading text-3xl sm:text-4xl font-extrabold text-slate-900">
                        {copy("A platform designed for today’s urban challenges", "Une plateforme conçue pour les défis urbains modernes")}
                    </h2>
                    <p className="text-slate-600 text-base mt-4">
                        {copy("See how Nexora brings video monitoring, IoT sensors and local insights into one console.", "Explorez comment Nexora unifie la videoprotection, les capteurs IoT et l'intelligence territoriale dans un cockpit unique.")}
                    </p>
                </div>

                {/* TABS SWITCHER */}
                <div className="flex justify-center mb-10">
                    <div className="inline-flex flex-wrap justify-center p-1.5 bg-slate-100 rounded-2xl border border-slate-200 gap-2">
                        <button onClick={() => setTab(1)} aria-pressed={tab === 1} className={tabButton(1)}>
                            <i className="fa-solid fa-map-location-dot mr-2"></i>{copy("Real-time mapping", "Cartographie Temps Réel")}
                        </button>
                        <button onClick={() => setTab(2)} aria-pressed={tab === 2} className={tabButton(2)}>
                            <i className="fa-solid fa-brain mr-2"></i>{copy("Predictive AI analysis", "Analyse Prédictive IA")}
                        </button>
                        <button onClick={() => setTab(3)} aria-pressed={tab === 3} className={tabButton(3)}>
                            <i className="fa-solid fa-walkie-talkie mr-2"></i>{copy("Crisis management", "Gestion de Crise")}
                        </button>
                    </div>
                </div>

                {/* TAB PANELS CONTENT */}
                <div className="bg-slate-900 rounded-3xl p-6 sm:p-10 text-white shadow-2xl border border-slate-800">

                    {/* TAB 1 CONTENT */}
                    <div id="tab-content-1" hidden={tab !== 1} className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                        <div className="space-y-5">
                            <span className="text-nexora-400 font-mono text-xs uppercase tracking-wider font-semibold">{copy("Unified view", "Visualisation Unifiée")}</span>
                            <h3 className="font-heading text-2xl sm:text-3xl font-bold">{copy("Monitor public spaces across your community", "Supervisez l'ensemble de votre domaine public")}</h3>
                            <p className="text-slate-400 text-sm leading-relaxed">
                                {copy("Nexora brings your existing cameras, lighting sensors and field reports together on an interactive 2D/3D map.", "Nexora agrège toutes vos caméras existantes, capteurs d'éclairage et remontées terrain sur une carte interactive en 2D/3D ultra-fluide.")}
                            </p>
                            <ul className="space-y-3 text-sm text-slate-300">
                                <li className="flex items-center gap-3"><i className="fa-solid fa-circle-check text-nexora-400"></i> {copy("Compatible with your existing camera network", "Compatibilité totale avec le parc vidéo existant")}</li>
                                <li className="flex items-center gap-3"><i className="fa-solid fa-circle-check text-nexora-400"></i> {copy("Automatic location of municipal and national police patrols", "Géolocalisation automatique des patrouilles PM / PN")}</li>
                                <li className="flex items-center gap-3"><i className="fa-solid fa-circle-check text-nexora-400"></i> {copy("Layered filtering by risk type", "Filtrage multicouche par type de risque")}</li>
                            </ul>
                        </div>
                        <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700/80 shadow-lg">
                            <div className="flex items-center justify-between pb-3 border-b border-slate-700 text-xs text-slate-400">
                                <span><i className="fa-solid fa-video text-rose-400 mr-2"></i>{copy("Live video feed - Camera 402", "Flux vidéo direct - Caméra 402")}</span>
                                <span className="text-emerald-400 font-mono">{copy("LIVE HD", "LIVE HD")}</span>
                            </div>
                            <div className="relative mt-3 h-56 bg-slate-950 rounded-xl overflow-hidden flex items-center justify-center border border-slate-800">
                                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent"></div>
                                <i className="fa-solid fa-camera-rotate text-5xl text-slate-700"></i>
                                <div className="absolute bottom-3 left-3 bg-slate-900/90 backdrop-blur px-3 py-1 rounded-md text-[11px] font-mono text-cyan-300 border border-slate-700">
                                    {copy("Detection: Gathering of more than 15 people", "Détection: Rassemblement > 15 pers.")}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* TAB 2 CONTENT */}
                    <div id="tab-content-2" hidden={tab !== 2} className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                        <div className="space-y-5">
                            <span className="text-nexora-400 font-mono text-xs uppercase tracking-wider font-semibold">{copy("Ethical algorithms", "Algorithmes Ethiques")}</span>
                            <h3 className="font-heading text-2xl sm:text-3xl font-bold">{copy("Anticipate an incident before it happens", "Anticipez avant que l'événement ne surviene")}</h3>
                            <p className="text-slate-400 text-sm leading-relaxed">
                                {copy("Our algorithms analyze anonymized events to detect unusual behavior and congestion without facial recognition.", "Nos algorithmes d'analyse d'événements anonymisés détectent les anomalies de comportement et les encombrements sans reconnaissance faciale.")}
                            </p>
                            <ul className="space-y-3 text-sm text-slate-300">
                                <li className="flex items-center gap-3"><i className="fa-solid fa-circle-check text-nexora-400"></i> {copy("Privacy by design (GDPR)", "100% Respectueux de la vie privée (RGPD)")}</li>
                                <li className="flex items-center gap-3"><i className="fa-solid fa-circle-check text-nexora-400"></i> {copy("Early warnings of disturbances or illegal dumping", "Alertes précoce de débordements ou dépôts sauvages")}</li>
                                <li className="flex items-center gap-3"><i className="fa-solid fa-circle-check text-nexora-400"></i> {copy("Traffic and footfall forecasts", "Prévisions de trafic et de fréquentation")}</li>
                            </ul>
                        </div>
                        <div className="bg-slate-800 rounded-2xl p-6 border border-slate-700/80">
                            <h4 className="text-sm font-semibold text-slate-300 mb-4">{copy("Incident probability (next 6 hours)", "Probabilité d'incidents (Prochaines 6 heures)")}</h4>
                            <div className="space-y-4">
                                <div>
                                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                                        <span>{copy("Central station area", "Zone Gare Centrale")}</span>
                                        <span className="text-amber-400 font-bold">{copy("High (68%)", "Élevé (68%)")}</span>
                                    </div>
                                    <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                                        <div className="bg-amber-400 h-full w-[68%] rounded-full"></div>
                                    </div>
                                </div>
                                <div>
                                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                                        <span>{copy("Market square", "Place du Marché")}</span>
                                        <span className="text-emerald-400 font-bold">{copy("Low (14%)", "Faible (14%)")}</span>
                                    </div>
                                    <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                                        <div className="bg-emerald-400 h-full w-[14%] rounded-full"></div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* TAB 3 CONTENT */}
                    <div id="tab-content-3" hidden={tab !== 3} className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                        <div className="space-y-5">
                            <span className="text-nexora-400 font-mono text-xs uppercase tracking-wider font-semibold">{copy("Field coordination", "Coordination Terrain")}</span>
                            <h3 className="font-heading text-2xl sm:text-3xl font-bold">{copy("Dispatch the right resources immediately", "Dépêchez les bonnes ressources instantanément")}</h3>
                            <p className="text-slate-400 text-sm leading-relaxed">
                                {copy("Send critical information to municipal officers in the field through our secure mobile app.", "Transmettez les données critiques aux agents municipaux sur le terrain via notre application mobile sécurisée.")}
                            </p>
                            <ul className="space-y-3 text-sm text-slate-300">
                                <li className="flex items-center gap-3"><i className="fa-solid fa-circle-check text-nexora-400"></i> {copy("Synchronized electronic incident log", "Main courante électronique synchronisée")}</li>
                                <li className="flex items-center gap-3"><i className="fa-solid fa-circle-check text-nexora-400"></i> {copy("GPS guidance for response teams", "Guidage GPS optimisé pour interventions")}</li>
                                <li className="flex items-center gap-3"><i className="fa-solid fa-circle-check text-nexora-400"></i> {copy("Automated incident closure", "Clôture d'incidents automatisée")}</li>
                            </ul>
                        </div>
                        <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700/80 flex items-center justify-center">
                            <div className="w-48 bg-slate-900 border-4 border-slate-700 rounded-3xl p-3 text-center space-y-3 shadow-xl">
                                <div className="w-10 h-1.5 bg-slate-700 rounded-full mx-auto"></div>
                                <div className="text-[10px] bg-nexora-600/30 text-nexora-300 p-2 rounded-lg border border-nexora-500/40">
                                    <i className="fa-solid fa-paper-plane mr-1"></i> {copy("Mission order sent to Team Alpha", "Ordre de mission envoyé à l'équipe Alpha")}
                                </div>
                                <div className="h-24 bg-slate-950 rounded-xl flex items-center justify-center text-xs text-slate-500">
                                    {copy("[ Officer mobile interface ]", "[ Interface Mobile Agent ]")}
                                </div>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        </section>

        {/* STATS SECTION */}
        <section className="py-16 bg-nexora-navy text-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
                    <div>
                        <div className="font-heading text-4xl sm:text-5xl font-extrabold text-cyan-400">45+</div>
                        <div className="text-xs sm:text-sm text-slate-300 mt-2 font-medium">{copy("Local authorities equipped", "Collectivités équipées")}</div>
                    </div>
                    <div>
                        <div className="font-heading text-4xl sm:text-5xl font-extrabold text-cyan-400">{copy("< 3 min", "< 3 min")}</div>
                        <div className="text-xs sm:text-sm text-slate-300 mt-2 font-medium">{copy("Average response time", "Temps moyen de prise en charge")}</div>
                    </div>
                    <div>
                        <div className="font-heading text-4xl sm:text-5xl font-extrabold text-cyan-400">100%</div>
                        <div className="text-xs sm:text-sm text-slate-300 mt-2 font-medium">{copy("Sovereign hosting (France/EU)", "Hébergement Souverain (France/UE)")}</div>
                    </div>
                    <div>
                        <div className="font-heading text-4xl sm:text-5xl font-extrabold text-cyan-400">24/7</div>
                        <div className="text-xs sm:text-sm text-slate-300 mt-2 font-medium">{copy("Dedicated technical support", "Support technique dédié")}</div>
                    </div>
                </div>
            </div>
        </section>

        {/* FAQ SECTION */}
        <section className="py-20 bg-slate-50" id="faq">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center mb-12">
                    <h2 className="font-heading text-3xl font-extrabold text-slate-900">{copy("Frequently asked questions", "Questions Fréquentes")}</h2>
                    <p className="text-slate-600 mt-2">{copy("Deploying SafeRoad, reviewing detections and coordinating a response.", "Déployer SafeRoad, vérifier un signalement et coordonner une intervention.")}</p>
                </div>

                <div className="space-y-4" id="faqAccordion">
                    {faqs.map((faq) => {
                        const { question, answer } = faq[language];
                        const open = openFaqs.includes(faq.id);
                        const answerId = `faq-ans-${faq.id}`;
                        return (
                            <div key={faq.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                                <h3>
                                    <button type="button" onClick={() => toggleFaq(faq.id)} aria-expanded={open} aria-controls={answerId}
                                        className="w-full px-6 py-5 text-left font-bold text-slate-900 flex justify-between items-center gap-4 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-nexora-600">
                                        <span>{question}</span>
                                        <i aria-hidden="true" className={"fa-solid fa-chevron-down shrink-0 text-slate-400 transition-transform" + (open ? " rotate-180" : "")} />
                                    </button>
                                </h3>
                                <p id={answerId} hidden={!open} className="px-6 pb-5 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                                    {answer}
                                </p>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>

        {/* CTA FINAL BANNER */}
        <section className="py-20 bg-white" id="contact">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="bg-gradient-to-r from-nexora-navy via-nexora-800 to-slate-900 rounded-3xl p-8 sm:p-14 text-white text-center relative overflow-hidden shadow-2xl">
                    <div className="relative z-10 max-w-3xl mx-auto space-y-6">
                        <h2 className="font-heading text-3xl sm:text-5xl font-extrabold tracking-tight">
                            {copy("Ready to transform how you manage your community?", "Prêt à transformer la gestion de votre territoire ?")}
                        </h2>
                        <p className="text-slate-300 text-base sm:text-lg">
                            {copy("Join the local authorities using Nexora to improve urban safety today.", "Rejoignez les collectivités qui optimisent leur sécurité urbaine avec Nexora dès aujourd'hui.")}
                        </p>
                        <div className="pt-4 flex justify-center">
                            <button onClick={openDemo} className="px-8 py-4 rounded-full bg-nexora-600 hover:bg-nexora-500 text-white font-bold text-lg shadow-xl shadow-nexora-600/40 hover:scale-105 transition-all flex items-center gap-3">
                                <span>{copy("Schedule a tailored demo", "Planifier une démonstration sur-mesure")}</span>
                                <i className="fa-solid fa-arrow-right"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    </main>

    {/* FOOTER */}
    <footer className="bg-slate-950 text-slate-400 py-12 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-3">
                <div className="w-8 h-8 flex items-center justify-center">
                    <svg viewBox="0 0 100 100" className="w-full h-full">
                        <polygon points="28,28 38,23 38,65 28,65" fill="#38bdf8"/>
                        <polygon points="42,15 55,10 55,75 42,75" fill="#ffffff"/>
                        <polygon points="59,23 67,19 67,72 59,72" fill="#0066ff"/>
                        <polygon points="22,41 35,34 35,88 22,88" fill="#ffffff"/>
                        <polygon points="35,41 70,72 70,88 35,56" fill="#ffffff"/>
                        <polygon points="70,42 83,42 83,88 70,88" fill="#ffffff"/>
                    </svg>
                </div>
                <span className="font-heading font-bold text-white text-xl">Nexora</span>
            </div>
            <p className="text-xs text-slate-500">
                {copy("© 2026 Nexora Technologies. All rights reserved. A solution for local authorities and smart communities.", "© 2026 Nexora Technologies. Tous droits réservés. Solution pour collectivités et territoires intelligents.")}
            </p>
            <div className="flex gap-4 text-slate-400 text-sm">
                <a href="#" className="hover:text-white transition"><i className="fa-brands fa-linkedin"></i></a>
                <a href="#" className="hover:text-white transition"><i className="fa-brands fa-twitter"></i></a>
            </div>
        </div>
    </footer>

    {/* MODAL DEMANDER UNE DEMO */}
    <dialog ref={dialog} aria-labelledby="demo-title" className="m-auto w-[min(32rem,94vw)] rounded-3xl bg-transparent p-0 backdrop:bg-slate-900/80 backdrop:backdrop-blur-sm">
        <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-100 relative">
            <button aria-label={copy("Close", "Fermer")} onClick={() => dialog.current?.close()} className="absolute top-5 right-5 text-slate-400 hover:text-slate-700 focus:outline-none">
                <i className="fa-solid fa-xmark text-xl"></i>
            </button>

            <div className="mb-6">
                <div className="w-12 h-12 rounded-2xl bg-nexora-50 text-nexora-600 flex items-center justify-center text-xl mb-3">
                    <i className="fa-solid fa-calendar-check"></i>
                </div>
                <h3 id="demo-title" className="font-heading font-extrabold text-2xl text-slate-900">{copy("Request a demo", "Demander une démo")}</h3>
                <p className="text-slate-600 text-sm mt-1">{copy("Discover what Nexora can do for your community.", "Découvrez la puissance de Nexora adaptée à votre commune.")}</p>
            </div>

            <form id="demoForm" hidden={submitted} onSubmit={(event) => { event.preventDefault(); setSubmitted(true); }} className="space-y-4">
                <div>
                    <label htmlFor="demo-name" className="block text-xs font-bold uppercase text-slate-700 mb-1">{copy("Full name", "Nom complet")}</label>
                    <input id="demo-name" type="text" required placeholder="Jean Dupont" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-nexora-600 focus:ring-2 focus:ring-nexora-600/20 text-sm outline-none transition" />
                </div>

                <div>
                    <label htmlFor="demo-email" className="block text-xs font-bold uppercase text-slate-700 mb-1">{copy("Work email", "Email professionnel")}</label>
                    <input id="demo-email" type="email" required placeholder="j.dupont@ville-exemple.fr" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-nexora-600 focus:ring-2 focus:ring-nexora-600/20 text-sm outline-none transition" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="demo-city" className="block text-xs font-bold uppercase text-slate-700 mb-1">{copy("Local authority / City", "Collectivité / Ville")}</label>
                        <input id="demo-city" type="text" required placeholder="Mairie de Paris" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-nexora-600 focus:ring-2 focus:ring-nexora-600/20 text-sm outline-none transition" />
                    </div>
                    <div>
                        <label htmlFor="demo-role" className="block text-xs font-bold uppercase text-slate-700 mb-1">{copy("Your role", "Votre Rôle")}</label>
                        <select id="demo-role" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-nexora-600 focus:ring-2 focus:ring-nexora-600/20 text-sm outline-none transition bg-white">
                            <option>{copy("Mayor / Elected official", "Maire / Elu")}</option>
                            <option>{copy("Director of Security / City Manager", "Directeur Sécurité / DGS")}</option>
                            <option>{copy("IT Manager", "Responsable DSI / IT")}</option>
                            <option>{copy("Monitoring Center / Municipal Police Chief", "Chef CSU / Police Municipale")}</option>
                            <option>{copy("Other", "Autre")}</option>
                        </select>
                    </div>
                </div>

                <button type="submit" className="w-full py-3.5 rounded-xl bg-nexora-600 hover:bg-nexora-700 text-white font-bold text-sm shadow-lg shadow-nexora-600/30 transition-all mt-2">
                    {copy("Confirm my demo request", "Confirmer ma demande de démo")}
                </button>
            </form>

            <div id="demoSuccess" role="status" hidden={!submitted} className=" text-center py-8 space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 text-2xl flex items-center justify-center mx-auto">
                    <i className="fa-solid fa-check"></i>
                </div>
                <h4 className="font-heading font-bold text-xl text-slate-900">{copy("Demo preview complete", "Aperçu de la démo terminé")}</h4>
                <p className="text-slate-600 text-sm">{copy("This sample form does not send a request.", "Ce formulaire de démonstration n’envoie pas de demande.")}</p>
                <button onClick={() => dialog.current?.close()} className="px-6 py-2 rounded-xl bg-slate-100 font-semibold text-xs text-slate-700 mt-2">{copy("Close", "Fermer")}</button>
            </div>
        </div>
    </dialog>
  </>;
}
