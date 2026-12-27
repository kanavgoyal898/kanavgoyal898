import { Resvg } from "@resvg/resvg-js";

import { parseBrandIcon } from "./brand-icon.ts";
import { THEME_NAMES, THEMES, type Theme } from "./colors.ts";
import type { Icon } from "./components.ts";
import { escape } from "./html.ts";
import { isDarkLogo } from "./logo-tone.ts";
import type { Content } from "./types.ts";

const REQUEST_TIMEOUT_MS = 30_000;
const IMAGE_TYPE = /^image\/(gif|jpeg|png|svg\+xml)$/;
// Answers that a later try can change: a timeout, too many requests and errors of the server.
const isTemporary = (status: number) => status === 408 || status === 429 || status >= 500;

/** A file that is gone or unusable, as opposed to a host that is down for a while. */
class UnusableFileError extends Error {}
const SAMPLE_SIZE = 32;
/** Icons of links that have none in Sanity. */
export const LINK_ICONS = { mail: "fa-solid fa-envelope", resume: "fa-solid fa-file-arrow-down", site: "fa-solid fa-globe", song: "fa-brands fa-spotify" };

/** Everything that must be downloaded, because an SVG shown as an image cannot load other files. */
export type Media = {
  /** By class name, one per theme. */
  brandIcons: Map<string, Record<Theme, Icon>>;
  logos: Map<string, Icon>;
};

export async function download(url: string | URL) {
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) {
    const Failure = isTemporary(response.status) ? Error : UnusableFileError;
    throw new Failure(`${new URL(url).host} answered with status ${response.status}.`);
  }
  return response;
}

function toDataUri(type: string, bytes: Uint8Array | string) {
  return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
}

export function isDark(data: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SAMPLE_SIZE}" height="${SAMPLE_SIZE}"><image href="${escape(data)}" width="${SAMPLE_SIZE}" height="${SAMPLE_SIZE}"/></svg>`;
  return isDarkLogo(new Resvg(svg).render().pixels);
}

async function fetchLogo(url: string): Promise<Icon> {
  const response = await download(url);
  const type = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
  if (!IMAGE_TYPE.test(type)) {
    throw new UnusableFileError("it is not a GIF, JPEG, PNG or SVG image.");
  }
  const data = toDataUri(type, new Uint8Array(await response.arrayBuffer()));
  return { data, isDark: isDark(data) };
}

async function fetchBrandIcon(className: string) {
  const icon = parseBrandIcon(className);
  if (!icon) {
    throw new UnusableFileError(`"${className}" is not a Font Awesome class.`);
  }
  const svg = await (await download(icon.url)).text();
  const paint = (theme: Theme): Icon => {
    return { data: toDataUri("image/svg+xml", svg.replace("<svg ", `<svg fill="${THEMES[theme].foreground}" `)) };
  };
  return Object.fromEntries(THEME_NAMES.map((theme) => [theme, paint(theme)])) as Record<Theme, Icon>;
}

/**
 * A file that is gone is left out with a warning. An outage stops the build, because the last good page is better than a
 * new one without images.
 */
async function fetchAll<T>(keys: (string | undefined)[], fetchOne: (key: string) => Promise<T>) {
  const unique = [...new Set(keys.filter((key): key is string => Boolean(key)))];
  const entries = await Promise.all(
    unique.map(async (key): Promise<[string, T][]> => {
      try {
        return [[key, await fetchOne(key)]];
      } catch (error) {
        const reason = error instanceof Error ? error.message : error;
        if (!(error instanceof UnusableFileError)) {
          throw new Error(`${key} could not be loaded: ${reason}`);
        }
        console.warn(`Left out ${key}: ${reason}`);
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
