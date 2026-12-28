import type { SiteLabels } from "./types";

// Neutral wording for the labels of this page that an author has not set in the siteSettings document.
const DEFAULT_LABELS: SiteLabels = {
  present: "Present",
  resume: "Resume",
};

export function resolveLabels(labels?: Partial<SiteLabels> | null): SiteLabels {
  const isSet = ([, value]: [string, unknown]) => typeof value === "string" && value.trim() !== "";

  return { ...DEFAULT_LABELS, ...Object.fromEntries(Object.entries(labels ?? {}).filter(isSet)) };
}
