import type { Contribution, ProjectCount } from "./types";

export type RepositoryActivity = {
  count: number;
  date: string;
  isPrivate: boolean;
  name: string;
};

const ORGANIZATION_OWNER_TYPE = "Organization";
const OTHER_CATEGORY = "Other";
export const PRIVATE_CATEGORY = "Private";

// Projects are told apart by "owner/name", since two owners can use the same name.
export function getProjectLabel(name: string) {
  return name.slice(name.indexOf("/") + 1);
}

export function isPublicOrganizationRepository(repository: { isPrivate: boolean; owner: { __typename: string } }) {
  return !repository.isPrivate && repository.owner.__typename === ORGANIZATION_OWNER_TYPE;
}

function toSortedCounts(counts: Map<string, number>): ProjectCount[] {
  return [...counts]
    .map(([name, count]) => ({ count, name }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function getPublicProjectsByDate(activities: RepositoryActivity[]) {
  const countsByDate = new Map<string, Map<string, number>>();

  for (const { count, date, isPrivate, name } of activities) {
    if (isPrivate) {
      continue;
    }

    const counts = countsByDate.get(date) ?? new Map<string, number>();
    counts.set(name, (counts.get(name) ?? 0) + count);
    countsByDate.set(date, counts);
  }

  return new Map([...countsByDate].map(([date, counts]) => [date, toSortedCounts(counts)]));
}

function getPrivateCount(day: Contribution) {
  const publicCount = day.projects.reduce((sum, { count }) => sum + count, 0);

  return Math.max(0, day.count - publicCount);
}

export function getProjectTotals(days: Contribution[]) {
  const counts = new Map<string, number>();

  for (const { count, name } of days.flatMap((day) => day.projects)) {
    counts.set(name, (counts.get(name) ?? 0) + count);
  }

  return {
    privateCount: days.reduce((sum, day) => sum + getPrivateCount(day), 0),
    projects: toSortedCounts(counts),
  };
}

function getDayLeader(day: Contribution, namesByTotal: string[]) {
  if (day.count === 0) {
    return null;
  }

  const highest = Math.max(0, ...day.projects.map(({ count }) => count));
  if (getPrivateCount(day) > highest) {
    return PRIVATE_CATEGORY;
  }

  const leaders = day.projects.filter(({ count }) => count === highest).map(({ name }) => name);
  return namesByTotal.find((name) => leaders.includes(name)) ?? null;
}

// Repos are ranked by days led, because a day is what the graph colors: a repo with a huge total
// from a few busy days would take a color that hardly appears.
export function getDayCategories(contributions: Contribution[], limit: number) {
  const namesByTotal = getProjectTotals(contributions).projects.map(({ name }) => name);
  const leaders = contributions.map((day) => getDayLeader(day, namesByTotal));
  const countDays = (names: (string | null)[], name: string) => names.filter((other) => other === name).length;
  const ranking = namesByTotal
    .filter((name) => leaders.includes(name))
    .sort((a, b) => countDays(leaders, b) - countDays(leaders, a))
    .slice(0, limit);
  const categories = leaders.map((name) =>
    name === null || name === PRIVATE_CATEGORY || ranking.includes(name) ? name : OTHER_CATEGORY,
  );
  const legend = [...ranking, OTHER_CATEGORY, PRIVATE_CATEGORY]
    .map((name) => ({ days: countDays(categories, name), name }))
    .filter(({ days }) => days > 0);

  return { categories, legend, ranking };
}
