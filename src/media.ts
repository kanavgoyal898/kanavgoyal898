import { Resvg } from "@resvg/resvg-js";

import { parseBrandIcon } from "./brand-icon.ts";
import { THEME_NAMES, THEMES, type Theme } from "./colors.ts";
import type { Icon } from "./components.ts";
import { isDarkLogo } from "./logo-tone.ts";
import type { Content } from "./types.ts";

const REQUEST_TIMEOUT_MS = 30_000;
const SAMPLE_SIZE = 32;
/** Icons of links that have none in Sanity. */
export const LINK_ICONS = { mail: "fa-solid fa-envelope", resume: "fa-solid fa-file-arrow-down", song: "fa-brands fa-spotify" };

/** Everything that must be downloaded, because an SVG shown as an image cannot load other files. */
export type Media = {
  /** By class name, one per theme. */
  brandIcons: Map<string, Record<Theme, Icon>>;
  logos: Map<string, Icon>;
};

export async function download(url: string | URL) {
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`${new URL(url).host} answered with status ${response.status}.`);
  }
  return response;
}

function toDataUri(type: string, bytes: Uint8Array | string) {
  return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
}

export function isDark(data: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SAMPLE_SIZE}" height="${SAMPLE_SIZE}"><image href="${data}" width="${SAMPLE_SIZE}" height="${SAMPLE_SIZE}"/></svg>`;
  return isDarkLogo(new Resvg(svg).render().pixels);
}

async function fetchLogo(url: string): Promise<Icon> {
  const response = await download(url);
  const type = response.headers.get("content-type")?.split(";")[0] ?? "";
  if (!type.startsWith("image/")) {
    throw new Error(`${url} is not an image.`);
  }
  const data = toDataUri(type, new Uint8Array(await response.arrayBuffer()));
  return { data, isDark: isDark(data) };
}

async function fetchBrandIcon(className: string) {
  const icon = parseBrandIcon(className);
  if (!icon) {
    throw new Error(`"${className}" is not a Font Awesome class.`);
  }
  const svg = await (await download(icon.url)).text();
  const paint = (theme: Theme): Icon => {
    const color = className === LINK_ICONS.song ? THEMES[theme].success : THEMES[theme].foreground;
    return { data: toDataUri("image/svg+xml", svg.replace("<svg ", `<svg fill="${color}" `)) };
  };
  return Object.fromEntries(THEME_NAMES.map((theme) => [theme, paint(theme)])) as Record<Theme, Icon>;
}

/** A file that fails is left out with a warning: one missing logo should not stop the page. */
async function fetchAll<T>(keys: (string | undefined)[], fetchOne: (key: string) => Promise<T>) {
  const unique = [...new Set(keys.filter((key): key is string => Boolean(key)))];
  const entries = await Promise.all(
    unique.map(async (key): Promise<[string, T][]> => {
      try {
        return [[key, await fetchOne(key)]];
      } catch (error) {
        console.warn(`Left out ${key}: ${error instanceof Error ? error.message : error}`);
        return [];
      }
    }),
  );
  return new Map(entries.flat());
}

export async function fetchMedia({ skills, socials, song }: Content): Promise<Media> {
  const [brandIcons, logos] = await Promise.all([
    fetchAll([...Object.values(LINK_ICONS), song?.className, ...socials.map(({ className }) => className)], fetchBrandIcon),
    fetchAll(skills.flatMap(({ options = [] }) => options.map(({ imageURL }) => imageURL)), fetchLogo),
  ]);
  return { brandIcons, logos };
}
