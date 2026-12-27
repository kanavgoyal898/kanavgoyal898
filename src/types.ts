// The copied files (skyline, projects, labels) import these names from the portfolio's lib/types.ts.
export type ProjectCount = { count: number; name: string };

export type Contribution = {
  color: string;
  count: number;
  date: string;
  isPadding?: boolean;
  projects: ProjectCount[];
};

export type Activity = {
  contributions: Contribution[];
  hasProjects: boolean;
  totalContributions: number;
};

export type SiteLabels = Record<string, string>;

/** One entry of a simple section. The query gives every such document this shape. */
export type Row = {
  id: string;
  description?: string;
  href?: string;
  label?: string;
  score?: string;
  subtitle?: string;
  title: string;
};

export type Role = {
  current?: boolean;
  description?: string[];
  endMonth?: number;
  endYear?: number;
  location?: string;
  startMonth?: number;
  startYear?: number;
  title: string;
};

export type Section = {
  description?: string;
  items?: Row[];
  linkLabel?: string;
  linkURL?: string;
  title?: string;
  type: string;
};

export type Content = {
  academics: Row[];
  awards: Row[];
  certificates: Row[];
  experiences: { organization: string; roles?: Role[]; URL?: string }[];
  labels?: SiteLabels;
  pages: { name: string; sections?: Section[] }[];
  skills: { options?: { imageURL?: string; name: string; URL?: string }[]; title: string }[];
  socials: { className?: string; name: string; URL?: string }[];
  song?: { artist?: string; className?: string; title: string; URL?: string };
  testScores: Row[];
  user?: {
    city?: string;
    content?: string;
    country?: string;
    fullName: string;
    mails?: { address: string; type?: string }[];
    resumeUrl?: string;
    timeZone?: string;
    title?: string;
    username: string;
  };
};
