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

const MONTH = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const RISE_SPREAD_S = 1.6;
const WEEK_WIDTH = 10;

/** Whether private work led a day, for each day. */
function getPrivateDays(days: Contribution[]) {
  const { categories } = getDayCategories(days, 0);
  return days.map(({ count }, index) => count > 0 && (categories[index] ?? PRIVATE_CATEGORY) === PRIVATE_CATEGORY);
}

export function hasPrivateDay(days: Contribution[]) {
  return getPrivateDays(days).includes(true);
}

/** The year, or one half of it. Both halves have the same scale. */
export function drawSkyline(year: Contribution[], theme: Theme, half?: 0 | 1) {
  const { accent, border, muted, other } = THEMES[theme];
  const middle = Math.ceil(year.length / DAYS_PER_WEEK / 2) * DAYS_PER_WEEK;
  const days = half === undefined ? year : half ? year.slice(middle) : year.slice(0, middle);
  const privateDays = getPrivateDays(days);
  const { buildings, getMarkerPosition, height, top, width } = getSkyline(
    days.map(({ count }) => count),
    DAYS_PER_WEEK,
    Math.max(...year.map(({ count }) => count)),
  );
  const label: TextStyle = { fill: muted, font: "body", size: 10.5 };
  const styles = [
    `.ground{fill:${border}}`,
    `.private polygon{fill:none;stroke:${other};stroke-width:.7;stroke-linejoin:round}`,
    `.public .t{fill:${accent}}.public .l{fill:color-mix(in oklab,${accent},black 15%)}.public .r{fill:color-mix(in oklab,${accent},black 35%)}`,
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
    const slot = privateDays[index] ? "private" : "public";
    const delay = ((index / days.length) * RISE_SPREAD_S).toFixed(2);
    return `<g class="b ${slot}" style="animation-delay:${delay}s"><polygon class="l" points="${left}"/><polygon class="r" points="${right}"/><polygon class="t" points="${roof}"/></g>`;
  });

  return {
    // The drawing starts at the highest roof.
    body: `<g transform="translate(0 ${(-top).toFixed(1)})">${labels.join("")}${city.join("")}</g>`,
    css: styles.join(""),
    /** The lower end of the month names at x. */
    getFloor: (x: number) => getMarkerPosition(Math.max(0, x / WEEK_WIDTH)).y + 14 - top,
    /** The highest roof between two places. */
    getRoof: (fromX: number, toX = Infinity) => {
      const roofs = buildings.filter(({ right }) => {
        const x = Number(right.split(",")[0]);
        return x >= fromX && x <= toX;
      });
      return Math.min(height, ...roofs.map(({ roofY }) => roofY)) - top;
    },
    height: height - top,
    width,
  };
}
