export const policyIds = ["terms", "privacy", "cookies", "notice"] as const;
export type PolicyId = (typeof policyIds)[number];

export function matchLegalPath(pathname: string): PolicyId | "index" | null {
  const path = pathname.replace(/\/+$/, "");
  if (path === "/legal") return "index";
  return policyIds.find((id) => path === `/legal/${id}`) ?? null;
}
