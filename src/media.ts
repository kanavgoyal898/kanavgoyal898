import { parseBrandIcon } from "./brand-icon.ts";
import { THEME_NAMES, THEMES, type Theme } from "./colors.ts";
import type { Content } from "./types.ts";

const REQUEST_TIMEOUT_MS = 30_000;
/** Icons of links that have none in Sanity. */
export const LINK_ICONS = { mail: "fa-solid fa-envelope", resume: "fa-solid fa-file-arrow-down" };

/** Icons as data addresses by class name, because an SVG shown as an image cannot load other files. */
export type Icons = Map<string, Record<Theme, string>>;

export async function download(url: string | URL) {
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`${new URL(url).host} answered with status ${response.status}.`);
  }
  return response;
}

async function fetchIcon(className: string) {
  const icon = parseBrandIcon(className);
  if (!icon) {
    throw new Error("it is not a Font Awesome class.");
  }
  const svg = await (await download(icon.url)).text();
  const paint = (theme: Theme) => {
    const painted = svg.replace("<svg ", `<svg fill="${THEMES[theme].foreground}" `);
    return `data:image/svg+xml;base64,${Buffer.from(painted).toString("base64")}`;
  };
  return Object.fromEntries(THEME_NAMES.map((theme) => [theme, paint(theme)])) as Record<Theme, string>;
}

/** One icon that fails stops the build, because the last good page is better than a new one without icons. */
export async function fetchIcons({ socials }: Content): Promise<Icons> {
  const classNames = new Set([...Object.values(LINK_ICONS), ...socials.flatMap(({ className }) => className || [])]);
  return new Map(
    await Promise.all(
      [...classNames].map(async (className) => {
        try {
          return [className, await fetchIcon(className)] as const;
        } catch (error) {
          throw new Error(`The icon "${className}" could not be loaded: ${error instanceof Error ? error.message : error}`);
        }
      }),
    ),
  );
}
