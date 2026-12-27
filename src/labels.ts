import type { SiteLabels } from "./types";

// Neutral wording for every label an author has not set in the siteSettings document.
export const DEFAULT_LABELS: SiteLabels = {
  contact: "Contact",
  emptyPage: "Coming Soon",
  footer: "Colophon",
  liveLink: "Preview",
  notFoundLink: "Back to home",
  notFoundMessage: "This page may have moved, or it never existed.",
  notFoundTitle: "Page not found",
  present: "Present",
  resume: "Resume",
  rights: "All rights reserved.",
  score: "Score",
  sourceLink: "Source Code",
  statusCurrent: "Reading",
  statusDone: "Completed",
  statusPlanned: "Wishlist",
};

export function resolveLabels(labels?: Partial<SiteLabels> | null): SiteLabels {
  const isSet = ([, value]: [string, unknown]) => typeof value === "string" && value.trim() !== "";

  return { ...DEFAULT_LABELS, ...Object.fromEntries(Object.entries(labels ?? {}).filter(isSet)) };
}
