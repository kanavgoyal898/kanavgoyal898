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

/** An icon that fails is left out with a warning: its link then shows only text. */
export async function fetchIcons({ socials }: Content): Promise<Icons> {
  const classNames = new Set([...Object.values(LINK_ICONS), ...socials.flatMap(({ className }) => className || [])]);
  const icons: Icons = new Map();
  await Promise.all(
    [...classNames].map(async (className) => {
      try {
        icons.set(className, await fetchIcon(className));
      } catch (error) {
        console.warn(`Left out the icon "${className}": ${error instanceof Error ? error.message : error}`);
      }
    }),
  );
  return icons;
}
