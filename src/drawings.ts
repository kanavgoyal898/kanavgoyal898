import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { blobatar } from "blobatar";

import { hash, THEMES, type Theme } from "./colors.ts";
import { escape } from "./html.ts";
import { getDayCategories, PRIVATE_CATEGORY } from "./projects.ts";
import { getSkyline } from "./skyline.ts";
import { drawLine, type TextStyle } from "./text.ts";
import type { Contribution } from "./types.ts";

const DAYS_PER_WEEK = 7;

// An SVG shown as an image cannot load a stylesheet, so blobatar's own goes inside it. Such an SVG is
// parsed as XML, where the "<number>" in the stylesheet would be a broken tag.
const MOTION_CSS = escape(readFileSync(fileURLToPath(import.meta.resolve("blobatar/motion.css")), "utf8"));
// Silhouettes the portfolio picks from. There a visit chooses one; here a day does.
const BLOB_SHAPES = [0.1, 0.34, 0.54, 0.932, 0.965];

export function drawBlob(username: string, day: string) {
  const seed = hash(`${username}:${day}`);
  const svg = blobatar(username, {
    animate: "always",
    hue: seed % 360,
    traits: { shape: BLOB_SHAPES[seed % BLOB_SHAPES.length] },
  });

  return svg.replace(/^<svg[^>]*>/, (tag) => `${tag}<style>${MOTION_CSS}</style>`);
}

/** A light tint of the color the blob has that day. */
export function getDayColor(username: string, day: string) {
  return `hsl(${hash(`${username}:${day}`) % 360} 55% 82%)`;
}

function getLegend(days: Contribution[]) {
  return getDayCategories(days, THEMES.light.repositories.length);
}

function getSlot(category: string, ranking: string[]) {
  if (category === PRIVATE_CATEGORY) {
    return "private";
  }
  const index = ranking.indexOf(category);
  return index < 0 ? "other" : `r${index + 1}`;
}

const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const RISE_SPREAD_S = 1.6;

export function hasPrivateDay(days: Contribution[]) {
  return getLegend(days).legend.some(({ name }) => name === PRIVATE_CATEGORY);
}

/** The last weeks of the year, or all of it. A repository has the same color in both. */
export function drawSkyline(year: Contribution[], theme: Theme, weeks = Math.ceil(year.length / DAYS_PER_WEEK)) {
  const { border, muted, other, repositories } = THEMES[theme];
  const start = Math.max(0, Math.ceil(year.length / DAYS_PER_WEEK) - weeks) * DAYS_PER_WEEK;
  const days = year.slice(start);
  const { categories, ranking } = getLegend(year);
  const { buildings, getMarkerPosition, height, top, width } = getSkyline(
    days.map(({ count }) => count),
    DAYS_PER_WEEK,
  );
  const label: TextStyle = { fill: muted, font: "body", size: 10.5 };
  const solids = [...repositories.map((color, index) => [`r${index + 1}`, color]), ["other", other]];
  const styles = [
    `.ground{fill:${border}}`,
    `.private polygon{fill:none;stroke:${other};stroke-width:.7;stroke-linejoin:round}`,
    ...solids.map(
      ([slot, color]) =>
        `.${slot} .t{fill:${color}}.${slot} .l{fill:color-mix(in oklab,${color},black 15%)}.${slot} .r{fill:color-mix(in oklab,${color},black 35%)}`,
    ),
    "@media (prefers-reduced-motion:no-preference){.b{animation:rise .9s cubic-bezier(.16,1,.3,1) backwards}}",
    "@keyframes rise{from{opacity:0;transform:translateY(14px)}}",
  ];
  const labels = days.flatMap(({ date }, index) => {
    // A week gets the name of the month that begins in it.
    if (index % DAYS_PER_WEEK || Number(date.slice(-2)) > DAYS_PER_WEEK) {
      return [];
    }
    const { x, y } = getMarkerPosition(index / DAYS_PER_WEEK);
    return drawLine(MONTH.format(new Date(date)), x, y + 10, label, "middle");
  });
  const city = days.flatMap(({ count, isPadding }, index) => {
    if (isPadding) {
      return [];
    }
    const { left, right, top: roof } = buildings[index];
    if (!count) {
      return `<polygon class="ground" points="${roof}"/>`;
    }
    const slot = getSlot(categories[start + index] ?? PRIVATE_CATEGORY, ranking);
    const delay = ((index / days.length) * RISE_SPREAD_S).toFixed(2);
    return `<g class="b ${slot}" style="animation-delay:${delay}s"><polygon class="l" points="${left}"/><polygon class="r" points="${right}"/><polygon class="t" points="${roof}"/></g>`;
  });

  return {
    // The drawing starts at the highest roof.
    body: `<g transform="translate(0 ${(-top).toFixed(1)})">${labels.join("")}${city.join("")}</g>`,
    css: styles.join(""),
    height: height - top,
    width,
  };
}
