export type Activity = {
  /** Days in order, starting with the first day of a week. */
  contributions: { count: number }[];
  totalContributions: number;
};

export type SiteLabels = Record<string, string>;

export type Content = {
  labels?: SiteLabels;
  socials: { className?: string; name: string; URL?: string }[];
  user?: {
    city?: string;
    country?: string;
    fullName: string;
    mails?: { address: string }[];
    resumeUrl?: string;
    timeZone?: string;
    title?: string;
    username: string;
  };
};
