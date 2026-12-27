import { mkdir, readdir, rm, writeFile } from "node:fs/promises";

import { download, fetchMedia } from "./media.ts";
import { renderReadme } from "./readme.ts";
import type { Activity, Content } from "./types.ts";

const SANITY_API_VERSION = "2024-01-01";
const ASSETS_FOLDER = "assets";
// Orders and filters match the portfolio's lib/sanity/queries.ts.
const QUERY = `{
  "academics": *[_type == "academic"] | order(startYear asc, endYear asc, priority asc){
    "id": _id, title, score, "subtitle": organization,
    "label": array::join(array::unique(array::compact([string(startYear), string(endYear)])), " – ")
  },
  "awards": *[_type == "award"] | order(year desc, priority asc){"id": _id, title, "subtitle": description, "label": string(year), "href": URL},
  "certificates": *[_type == "certificate"] | order(year desc, priority asc){"id": _id, title, "subtitle": organization, "label": string(year), "href": URL},
  "experiences": *[_type == "experience"] | order(priority asc){organization, roles, URL},
  "labels": *[_type == "siteSettings"] | order(_updatedAt desc)[0].labels,
  "pages": *[_type == "page" && visible != false] | order(priority asc, _updatedAt desc){
    name,
    sections[]{description, linkLabel, linkURL, title, type, items[]{"id": _key, description, label, subtitle, title, "href": URL}}
  },
  "skills": *[_type == "skill"] | order(priority asc){title, "options": options[] | order(priority asc){name, URL, imageURL}},
  "socials": *[_type == "social"] | order(priority asc){className, name, URL},
  "song": *[_type == "song"] | order(_updatedAt desc)[0]{artist, className, title, URL},
  "testScores": *[_type == "testScore"] | order(year desc, priority asc){"id": _id, title, "subtitle": description, "label": string(year)},
  "user": *[_type == "user"] | order(_updatedAt desc)[0]{
    city, content, country, fullName, timeZone, title, username,
    "mails": mails[] | order(priority asc){address, type},
    "resumeUrl": resume.asset->url
  }
}`;

function readSetting(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Copy .env.example to .env and fill it in.`);
  }
  return value;
}

const fetchJson = async (url: string | URL) => (await download(url)).json();

// GROQ gives null for a missing field. Leaving those out lets the defaults in the renderers apply.
function dropNulls<T>(value: T): T {
  return JSON.parse(JSON.stringify(value), (_, item) => item ?? undefined);
}

async function fetchContent(): Promise<Content> {
  const url = new URL(
    `https://${readSetting("SANITY_PROJECT_ID")}.apicdn.sanity.io/v${SANITY_API_VERSION}/data/query/${readSetting("SANITY_DATASET")}`,
  );
  url.searchParams.set("query", QUERY);
  const { result } = await fetchJson(url);
  return dropNulls(result);
}

async function build() {
  const siteUrl = readSetting("SITE_URL").replace(/\/$/, "");
  const [content, activity]: [Content, Activity] = await Promise.all([fetchContent(), fetchJson(`${siteUrl}/api/github`)]);

  // Stopping here keeps the last good page instead of publishing an empty one.
  if (!content.user?.fullName || !content.user.username) {
    throw new Error("Sanity has no user document with a full name and a username.");
  }
  if (!content.pages.some(({ sections }) => sections?.length)) {
    throw new Error("Sanity has no visible page with sections.");
  }
  if (!activity.contributions?.length || !activity.hasProjects) {
    throw new Error("The portfolio returned no contributions, or none split by repository.");
  }

  // The Swedish locale formats dates as YYYY-MM-DD.
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: content.user.timeZone ?? "UTC" });
  const { drawings, readme } = renderReadme({ activity, content, media: await fetchMedia(content), today });

  await mkdir(ASSETS_FOLDER, { recursive: true });
  const stale = (await readdir(ASSETS_FOLDER)).filter((file) => file.endsWith(".svg") && !drawings.has(file));
  await Promise.all([...drawings].map(([file, svg]) => writeFile(`${ASSETS_FOLDER}/${file}`, svg)));
  await writeFile("README.md", readme);
  await Promise.all(stale.map((file) => rm(`${ASSETS_FOLDER}/${file}`)));
  console.log(`Wrote README.md and ${drawings.size} drawings for ${today}.`);
}

try {
  await build();
} catch (error) {
  console.error(`README not updated: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
