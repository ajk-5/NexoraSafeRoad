import { useEffect, useRef, useState, type MouseEvent } from "react";

import { BrandIcon, BrandWordmarkDark } from "../components/BrandLogo";
import { LanguageSelect } from "../i18n/LanguageSelect";
import { language } from "../i18n/language";
import { getPolicy, landingHref, legalHref } from "./legalContent";
import { policyIds, type PolicyId } from "./legalPaths";

const copy = (english: string, french: string) => language === "fr" ? french : english;
const textLink = "rounded-sm font-semibold text-nexora-600 underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-nexora-600";
const footerLink = "inline-flex min-h-11 items-center rounded-sm px-1 text-slate-300 transition hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300";

function PolicySections({ policy, heading: Heading }: { policy: ReturnType<typeof getPolicy>; heading: "h2" | "h3" }) {
  return (
    <div className="space-y-6 break-words">
      {policy.sections.map((section) => (
        <section key={section.title} className="space-y-2">
          <Heading className="font-heading text-lg font-bold text-slate-900">{section.title}</Heading>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph} className="leading-relaxed text-slate-700">{paragraph}</p>
          ))}
          {section.links && (
            <ul className="space-y-1">
              {section.links.map((link) => (
                <li key={link.href}><a className={textLink} href={link.href}>{link.label}</a></li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

export function LegalFooterLinks() {
  const [selected, setSelected] = useState<PolicyId | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLAnchorElement | null>(null);
  const policy = selected === null ? null : getPolicy(selected);

  useEffect(() => {
    if (selected !== null && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [selected]);

  function preview(event: MouseEvent<HTMLAnchorElement>, id: PolicyId) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return;
    event.preventDefault();
    opener.current = event.currentTarget;
    setSelected(id);
  }

  return (
    <>
      <nav aria-label={copy("Legal information", "Informations légales")} className="text-sm">
        <ul className="flex flex-wrap justify-center gap-x-4">
          {policyIds.map((id) => (
            <li key={id}>
              <a className={footerLink} href={legalHref(id)} onClick={(event) => preview(event, id)} aria-haspopup="dialog">
                {getPolicy(id).title}
              </a>
            </li>
          ))}
          <li><a className={footerLink} href={legalHref()}>{copy("All policies", "Toutes les politiques")}</a></li>
        </ul>
      </nav>

      <dialog
        ref={dialog}
        id="legal-policy-dialog"
        aria-labelledby={policy ? "legal-dialog-title" : undefined}
        onClose={() => {
          setSelected(null);
          opener.current?.focus();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100%-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-800 shadow-2xl backdrop:bg-slate-950/75 open:flex"
      >
        {selected !== null && policy && (
          <>
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-7 sm:py-5">
              <h2 id="legal-dialog-title" className="min-w-0 break-words pt-2 font-heading text-xl font-extrabold text-slate-900 sm:text-2xl">{policy.title}</h2>
              <button
                type="button"
                aria-label={copy("Close", "Fermer")}
                onClick={() => dialog.current?.close()}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nexora-600"
              >
                <i className="fa-solid fa-xmark" aria-hidden="true" />
              </button>
            </div>
            <div tabIndex={0} className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-nexora-600 sm:px-7 sm:py-6 sm:text-base">
              <p className="mb-6 break-words text-base leading-relaxed text-slate-700">{policy.summary}</p>
              <PolicySections policy={policy} heading="h3" />
            </div>
            <div className="flex shrink-0 justify-end border-t border-slate-200 bg-slate-50 px-4 py-2 sm:px-7 sm:py-3">
              <a className="inline-flex min-h-11 items-center rounded-lg bg-nexora-600 px-4 py-2 text-center text-sm font-bold text-white transition hover:bg-nexora-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nexora-600" href={legalHref(selected)}>
                {copy("Read full page", "Lire la page complète")}
              </a>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}

export function LegalPage({ policyId }: { policyId?: PolicyId }) {
  const policy = policyId === undefined ? null : getPolicy(policyId);
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5">
          <a className="flex min-h-11 items-center gap-3 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-nexora-600" href={landingHref()} aria-label={copy("Nexora SafeRoad home", "Accueil Nexora SafeRoad")}>
            <BrandIcon className="h-9 w-9 shrink-0 rounded-lg" alt="" />
            <BrandWordmarkDark className="h-[18px] w-auto" alt="" />
          </a>
          <LanguageSelect className="min-h-11 rounded-full border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nexora-600" />
        </div>
      </header>

      <main className={`mx-auto px-4 py-7 sm:px-6 sm:py-10 ${policy ? "max-w-3xl" : "max-w-5xl"}`}>
        <a className={`${textLink} mb-4 inline-flex min-h-11 items-center gap-2 text-sm`} href={policy ? legalHref() : landingHref()}>
          <i className="fa-solid fa-arrow-left text-xs" aria-hidden="true" />
          {policy ? copy("All policies", "Toutes les politiques") : copy("Back to home", "Retour à l’accueil")}
        </a>

        {policy ? (
          <>
            <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 lg:p-10">
              <h1 className="break-words font-heading text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{policy.title}</h1>
              <p className="mb-7 mt-3 max-w-prose break-words text-base leading-relaxed text-slate-700">{policy.summary}</p>
              <div className="max-w-prose border-t border-slate-200 pt-7">
                <PolicySections policy={policy} heading="h2" />
              </div>
            </article>
            <nav aria-label={copy("Related policies", "Politiques associées")} className="mt-4">
              <ul className="flex flex-wrap gap-x-6">
                {policyIds.filter((id) => id !== policyId).map((id) => (
                  <li key={id}><a className={`${textLink} inline-flex min-h-11 items-center text-sm`} href={legalHref(id)}>{getPolicy(id).title}</a></li>
                ))}
              </ul>
            </nav>
          </>
        ) : (
          <>
            <h1 className="mb-6 font-heading text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{copy("Legal information", "Informations légales")}</h1>
            <ul className="grid gap-4 sm:grid-cols-2">
              {policyIds.map((id) => {
                const item = getPolicy(id);
                return (
                  <li key={id}>
                    <a href={legalHref(id)} className="group block h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-nexora-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-nexora-600 sm:p-6">
                      <h2 className="flex items-start justify-between gap-3 break-words font-heading text-lg font-bold text-slate-900 sm:text-xl">
                        {item.title}<i className="fa-solid fa-arrow-right mt-1 shrink-0 text-sm text-nexora-600" aria-hidden="true" />
                      </h2>
                      <p className="mt-2 break-words text-sm leading-relaxed text-slate-700">{item.summary}</p>
                    </a>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
