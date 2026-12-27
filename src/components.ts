import { getSeededColor, INK, THEMES, type Theme } from "./colors.ts";
import { defineGlyphs, drawLine, drawLines, measure, type TextStyle, wrapText } from "./text.ts";

// The portfolio's components as drawings. None is wider than CARD_WIDTH, so on a phone they wrap
// below each other instead of shrinking until the text is too small to read.
const CARD_WIDTH = 400;
const ENTRY_WIDTH = 272;
const PADDING = 20;
const RADIUS = 8;
// Pictures in a README get the width of a space between them but nothing below, so boxes bring their own gap.
const GAP = 5;
const ROW_WIDTH = CARD_WIDTH - 16;

export type Drawing = { height: number; svg: string };
export type Icon = { data: string; isDark?: boolean };

export function toSvg(width: number, height: number, body: string, css = ""): Drawing {
  const [w, h] = [Math.ceil(width), Math.ceil(height)];
  return {
    height: h,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${css && `<style>${css}</style>`}${defineGlyphs(body)}${body}</svg>`,
  };
}

/** Draws items that stand side by side, all as tall as the tallest. */
export function drawEqual<T>(items: T[], draw: (item: T, minHeight: number) => Drawing) {
  const height = Math.max(0, ...items.map((item) => draw(item, 0).height));
  return items.map((item) => draw(item, height).svg);
}

/** The small arrow beside every link of the portfolio. x and y are its lower left corner. */
function drawArrow(x: number, y: number, color: string) {
  return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" d="M0 0L7-7M1-7H7V-1" fill="none" stroke="${color}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export function drawHeading(text: string, theme: Theme, size = 24) {
  const style: TextStyle = { fill: THEMES[theme].foreground, font: "title", size, tracking: -0.02 };
  return toSvg(measure(text, style) + 2, size * 1.3, drawLine(text, 0, size, style)).svg;
}

export function drawSubtitle(text: string, theme: Theme) {
  const style: TextStyle = { fill: THEMES[theme].muted, font: "body", size: 15 };
  return toSvg(measure(text, style) + 2, 20, drawLine(text, 0, 15, style)).svg;
}

export function drawEyebrow(text: string, theme: Theme) {
  const style: TextStyle = { fill: THEMES[theme].muted, font: "label", size: 12, tracking: 0.1 };
  const label = text.toUpperCase();
  return toSvg(measure(label, style) + 2, 16, drawLine(label, 0, 12, style)).svg;
}

export function drawChip(
  text: string,
  theme: Theme,
  { hasArrow, icon, note, swatch }: { hasArrow?: boolean; icon?: Icon; note?: string; swatch?: { color: string; isHollow?: boolean } } = {},
) {
  const { foreground, muted, secondary } = THEMES[theme];
  const height = 30;
  const style: TextStyle = { fill: foreground, font: "label", size: 12 };
  const noteStyle: TextStyle = { ...style, fill: muted };
  const parts: string[] = [];
  let x = 12;

  if (icon) {
    // Turns black into white. The rotation gives any color in the logo its own hue back.
    const filter = icon.isDark && theme === "dark" ? ' style="filter:invert(1) hue-rotate(180deg)"' : "";
    parts.push(`<image href="${icon.data}" x="${x}" y="8" width="14" height="14"${filter}/>`);
    x += 20;
  }
  if (swatch) {
    const paint = swatch.isHollow ? `fill="none" stroke="${swatch.color}" stroke-width="1.5"` : `fill="${swatch.color}"`;
    parts.push(`<rect x="${x + 1}" y="11" width="8" height="8" rx="2" ${paint}/>`);
    x += 16;
  }
  parts.push(drawLine(text, x, 19.3, style));
  x += measure(text, style);
  if (note) {
    parts.push(drawLine(note, x + 5, 19.3, noteStyle));
    x += 5 + measure(note, noteStyle);
  }
  if (hasArrow) {
    parts.push(drawArrow(x + 6, 18.5, muted));
    x += 13;
  }
  const width = Math.ceil(x + 12);

  return toSvg(width, height, `<rect width="${width}" height="${height}" rx="15" fill="${secondary}"/>${parts.join("")}`).svg;
}

export function drawScore(score: { id: string; label?: string; subtitle?: string; title: string }, minHeight: number) {
  const inner = CARD_WIDTH - 2 * PADDING;
  const label: TextStyle = { fill: INK.soft, font: "label", size: 12 };
  const title: TextStyle = { fill: INK.strong, font: "strong", size: 15 };
  const result: TextStyle = { fill: INK.strong, font: "strong", size: 20, tracking: -0.01 };
  const lines = wrapText(score.subtitle ?? "", inner, result);
  const height = Math.max(minHeight, 100 + lines.length * 24 + GAP);

  return toSvg(
    CARD_WIDTH,
    height,
    [
      `<rect width="${CARD_WIDTH}" height="${height - GAP}" rx="${RADIUS}" fill="${getSeededColor(score.id, "card")}"/>`,
      drawLine(score.label ?? "", PADDING, 30, label),
      drawLine(score.title, PADDING, 54, title),
      drawLines(lines, PADDING, height - GAP - PADDING - (lines.length - 1) * 24, 24, result),
    ].join(""),
  );
}

export function drawRow(
  row: { description?: string; href?: string; label?: string; subtitle?: string; title: string },
  theme: Theme,
  minHeight: number,
) {
  const { border, foreground, muted } = THEMES[theme];
  const title: TextStyle = { fill: foreground, font: "title", size: 15, tracking: -0.01 };
  const body: TextStyle = { fill: muted, font: "body", size: 13 };
  const label: TextStyle = { fill: muted, font: "body", size: 12 };
  const labelWidth = row.label ? measure(row.label, label) + 16 : 0;
  const titleLines = wrapText(row.title, ROW_WIDTH - labelWidth - 16, title);
  const bodyLines = [row.subtitle, row.description].flatMap((text) => wrapText(text ?? "", ROW_WIDTH - labelWidth, body));
  const bodyTop = 27 + titleLines.length * 20;
  const height = Math.max(minHeight, bodyTop + bodyLines.length * 19 - 3);
  const lastLine = titleLines.length - 1;

  return toSvg(
    CARD_WIDTH,
    height,
    [
      `<path d="M0 .5H${ROW_WIDTH}" stroke="${border}"/>`,
      drawLines(titleLines, 0, 26, 20, title),
      row.href ? drawArrow(measure(titleLines[lastLine], title) + 6, 25 + lastLine * 20, muted) : "",
      drawLines(bodyLines, 0, bodyTop, 19, body),
      row.label ? drawLine(row.label, ROW_WIDTH, 26, label, "end") : "",
    ].join(""),
  );
}

/** A stop on a line. Placed without space between them, the stops share one continuous line. */
export function drawEntry(
  entry: { detail?: string; id: string; label?: string; subtitle?: string; title: string },
  theme: Theme,
  minHeight: number,
) {
  const { accent, foreground, muted } = THEMES[theme];
  const inner = ENTRY_WIDTH - 20;
  const title: TextStyle = { fill: foreground, font: "title", size: 15, tracking: -0.01 };
  const badge: TextStyle = { fill: foreground, font: "label", size: 11.5 };
  const body: TextStyle = { fill: muted, font: "body", size: 13 };
  const color = getSeededColor(entry.id, "milestone");
  const titleLines = wrapText(entry.title, inner, title);
  const bodyLines = [entry.subtitle, entry.detail].flatMap((text) => wrapText(text ?? "", inner, body));
  const badgeTop = 26 + titleLines.length * 20;
  const bodyTop = badgeTop + (entry.label ? 40 : 16);
  const height = Math.max(minHeight, bodyTop + bodyLines.length * 19);

  return toSvg(
    ENTRY_WIDTH,
    height,
    [
      `<path d="M0 8H${ENTRY_WIDTH}" stroke="${accent}" stroke-width="2"/><circle cx="6" cy="8" r="6" fill="${color}"/>`,
      drawLines(titleLines, 0, 38, 20, title),
      entry.label
        ? `<rect y="${badgeTop}" width="${(measure(entry.label, badge) + 16).toFixed(1)}" height="20" rx="10" fill="${color}" fill-opacity=".25"/>${drawLine(entry.label, 8, badgeTop + 14, badge)}`
        : "",
      drawLines(bodyLines, 0, bodyTop, 19, body),
    ].join(""),
  );
}

export function drawRole(
  role: { href?: string; isCurrent?: boolean; meta: string[]; organization: string; title: string },
  theme: Theme,
) {
  const { accent, foreground, muted } = THEMES[theme];
  const left = 28;
  const organization: TextStyle = { fill: foreground, font: "title", size: 16, tracking: -0.01 };
  const title: TextStyle = { ...organization, size: 14 };
  const meta: TextStyle = { fill: muted, font: "label", size: 12 };
  const lines = wrapText(role.organization, CARD_WIDTH - left - 16, organization);
  const metaLines = wrapText(role.meta.join(" · "), CARD_WIDTH - left, meta);
  const titleY = 26 + lines.length * 20;
  const height = titleY + 8 + metaLines.length * 17;

  return toSvg(
    CARD_WIDTH,
    height,
    [
      role.isCurrent ? `<circle class="ping" cx="8" cy="12" r="5" fill="${accent}"/>` : "",
      `<circle cx="8" cy="12" r="4.5" fill="${role.isCurrent ? accent : "none"}" stroke="${accent}" stroke-width="1.5"/>`,
      drawLines(lines, left, 17, 20, organization),
      role.href ? drawArrow(left + measure(lines[lines.length - 1], organization) + 7, 16 + (lines.length - 1) * 20, muted) : "",
      drawLine(role.title, left, titleY, title),
      drawLines(metaLines, left, titleY + 19, 17, meta),
    ].join(""),
    ".ping{opacity:0;transform-origin:8px 12px}@media (prefers-reduced-motion:no-preference){.ping{animation:ping 2s cubic-bezier(0,0,.2,1) infinite}}@keyframes ping{from{opacity:.6}80%,to{opacity:0;transform:scale(1.7)}}",
  ).svg;
}
