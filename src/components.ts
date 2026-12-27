import { getSeededColor, INK, THEMES, type Theme } from "./colors.ts";
import { defineGlyphs, drawLine, drawLines, measure, type TextStyle, wrapText } from "./text.ts";

const RADIUS = 8;
const CHIP = { gap: 6, height: 28, icon: 14, iconGap: 6, padding: 10 };
/** Tiles narrower than this are the ones for phones and the quarters of the page. */
const NARROW = 300;

export type Drawing = { body: string; css?: string; height: number };
export type Icon = { data: string; isDark?: boolean };
/** Draws a tile at least minHeight tall. Its content spreads over the height, so no part stays empty. */
export type Draw = (theme: Theme, width: number, minHeight: number) => Drawing;

export function toSvg(width: number, { body, css, height }: Drawing) {
  const [w, h] = [Math.ceil(width), Math.ceil(height)];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${css ? `<style>${css}</style>` : ""}${defineGlyphs(body)}${body}</svg>`;
}

const getPadding = (width: number) => (width < NARROW ? 18 : 22);

function drawSurface(width: number, height: number, fill: string) {
  return `<rect width="${width}" height="${height.toFixed(1)}" rx="${RADIUS}" fill="${fill}"/>`;
}

/** The small arrow beside every link of the portfolio. x and y are its lower left corner. */
function drawArrow(x: number, y: number, color: string) {
  return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" d="M0 0L7-7M1-7H7V-1" fill="none" stroke="${color}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function drawIcon({ data, isDark }: Icon, x: number, y: number, size: number, theme: Theme) {
  // Turns black into white. The rotation gives any color in the logo its own hue back.
  const filter = isDark && theme === "dark" ? ' style="filter:invert(1) hue-rotate(180deg)"' : "";
  return `<image href="${data}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${size}" height="${size}"${filter}/>`;
}

function drawEyebrow(text: string, padding: number, fill: string) {
  return drawLine(text.toUpperCase(), padding, padding + 9, { fill, font: "label", size: 11, tracking: 0.1 });
}

/** The largest of the sizes that fits, or the last one. */
function fit<T>(sizes: number[], layOut: (size: number) => T, fits: (result: T) => boolean) {
  const results = sizes.map(layOut);
  return results.find(fits) ?? results[results.length - 1];
}

/** The name over a color of the day, with a large blob. */
export function drawProfile(
  profile: { blob: string; color: string; name: string; place?: string; title?: string; username: string },
): Draw {
  return (_, width, minHeight) => {
    const padding = getPadding(width);
    const inner = width - 2 * padding;
    const blobSize = inner * 0.5;
    const height = Math.max(minHeight, blobSize + 150);
    // The blob covers the middle 57% of its own picture.
    const box = Math.min(height - 150, inner * (width < NARROW ? 0.52 : 0.62)) / 0.57;
    const margin = box * 0.215;
    const detail: TextStyle = { fill: INK.soft, font: "label", size: 15 };
    const nameSize = Math.min(60, (44 * inner) / measure(profile.name, { fill: "", font: "title", size: 44, tracking: -0.03 }));
    const details = [profile.title, profile.place].filter(Boolean).join(" · ");
    const bottom = height - padding - 3;

    return {
      body: [
        drawSurface(width, height, profile.color),
        profile.blob.replace(
          /^<svg/,
          `<svg x="${(width - padding - box + margin).toFixed(1)}" y="${(padding - margin).toFixed(1)}" width="${box.toFixed(1)}" height="${box.toFixed(1)}"`,
        ),
        drawLine(`@${profile.username}`, padding, padding + 12, width < NARROW ? { ...detail, size: 13 } : detail),
        drawLine(profile.name, padding - 2, bottom - 30, { fill: INK.strong, font: "title", size: nameSize, tracking: -0.03 }),
        drawLine(details, padding, bottom, { ...detail, size: Math.min(15, (15 * inner) / measure(details, detail)) }),
      ].join(""),
      height,
    };
  };
}

export function drawBio(paragraphs: string[]): Draw {
  return (theme, width, minHeight) => {
    const { foreground, secondary } = THEMES[theme];
    const padding = getPadding(width);
    const { blocks, natural, style } = fit(
      [17, 16.5, 16, 15.5, 15, 14.5, 14],
      (size) => {
        const style: TextStyle = { fill: foreground, font: "body", size };
        const blocks = paragraphs.map((paragraph) => wrapText(paragraph, width - 2 * padding, style));
        // A gap between paragraphs is half a line.
        const units = blocks.flat().length - 1 + (blocks.length - 1) / 2;
        return { blocks, natural: units * size * 1.45 + size + 2 * padding, style, units };
      },
      (result) => result.natural <= minHeight,
    );
    const height = Math.max(minHeight, natural);
    const units = blocks.flat().length - 1 + (blocks.length - 1) / 2;
    const lineHeight = (height - 2 * padding - style.size) / Math.max(1, units);
    let y = padding + style.size * 0.86;
    const text = blocks.map((lines) => {
      const drawn = drawLines(lines, padding, y, lineHeight, style);
      y += (lines.length + 0.5) * lineHeight;
      return drawn;
    });

    return { body: drawSurface(width, height, secondary) + text.join(""), height };
  };
}

/** One line for a link: its icon, its text and an arrow. */
export function drawLink({ icons, text }: { icons?: Record<Theme, Icon>; text: string }): Draw {
  return (theme, width, minHeight) => {
    const { foreground, muted, secondary } = THEMES[theme];
    const padding = width < 160 ? 13 : 18;
    const style: TextStyle = { fill: foreground, font: "label", size: 13 };
    const height = Math.max(minHeight, 52);
    const left = padding + (icons ? 25 : 0);
    const right = width - padding - 7;

    return {
      body: [
        drawSurface(width, height, secondary),
        icons ? drawIcon(icons[theme], padding, height / 2 - 8, 16, theme) : "",
        drawLines(wrapText(text, right - 6 - left, style, 1), left, height / 2 + 4.6, 16, style),
        drawArrow(right, height / 2 + 3.5, muted),
      ].join(""),
      height,
    };
  };
}

export function drawExperience(
  role: { eyebrow?: string; hasLink: boolean; isCurrent?: boolean; meta: string[]; organization: string; points: string[]; title: string },
): Draw {
  return (theme, width, minHeight) => {
    const { accent, foreground, muted, secondary } = THEMES[theme];
    const padding = getPadding(width);
    const inner = width - 2 * padding;
    const heading: TextStyle = { fill: foreground, font: "title", size: 22, tracking: -0.02 };
    const title: TextStyle = { fill: foreground, font: "label", size: 14 };
    const meta: TextStyle = { fill: muted, font: "label", size: 12 };
    const headingLines = wrapText(role.organization, inner, heading);
    const metaLines = wrapText(role.meta.join(" · "), inner, meta);
    const headingY = padding + (role.eyebrow ? 42 : 18);
    const titleY = headingY + (headingLines.length - 1) * 26 + 26;
    const metaY = titleY + 20;
    const pointsY = metaY + (metaLines.length - 1) * 17 + 30;
    const { blocks, natural, style, units } = fit(
      [15.5, 15, 14.5, 14, 13.5, 13],
      (size) => {
        const style: TextStyle = { fill: muted, font: "body", size };
        const blocks = role.points.map((point) => wrapText(point, inner - 16, style));
        const units = Math.max(0, blocks.flat().length - 1 + (blocks.length - 1) / 2);
        return { blocks, natural: blocks.length ? pointsY + units * size * 1.42 + padding + 3 : pointsY - 27 + padding, style, units };
      },
      (result) => result.natural <= minHeight,
    );
    const height = Math.max(minHeight, natural);
    const lineHeight = units ? (height - padding - 3 - pointsY) / units : 0;
    let y = pointsY;
    const points = blocks.map((lines) => {
      const drawn = `<circle cx="${padding + 3}" cy="${(y - style.size * 0.34).toFixed(1)}" r="2.5" fill="${accent}"/>${drawLines(lines, padding + 16, y, lineHeight, style)}`;
      y += (lines.length + 0.5) * lineHeight;
      return drawn;
    });

    return {
      body: [
        drawSurface(width, height, secondary),
        role.eyebrow ? drawEyebrow(role.eyebrow, padding, muted) : "",
        role.hasLink ? drawArrow(width - padding - 7, padding + 8, muted) : "",
        drawLines(headingLines, padding, headingY, 26, heading),
        role.isCurrent
          ? `<g transform="translate(${padding + 5} ${titleY - 5})"><circle class="ping" r="4" fill="${accent}"/><circle r="4" fill="${accent}"/></g>`
          : "",
        drawLine(role.title, padding + (role.isCurrent ? 18 : 0), titleY, title),
        drawLines(metaLines, padding, metaY, 17, meta),
        ...points,
      ].join(""),
      css: ".ping{opacity:0}@media (prefers-reduced-motion:no-preference){.ping{animation:ping 2s cubic-bezier(0,0,.2,1) infinite}}@keyframes ping{from{opacity:.6}80%,to{opacity:0;transform:scale(2.4)}}",
      height,
    };
  };
}

/** Splits widths into as few rows as possible, with rows of about the same length. */
export function toBalancedRows(widths: number[], maxWidth: number, gap: number) {
  const split = (limit: number) => {
    const rows: number[][] = [];
    let used = Infinity;
    widths.forEach((width, index) => {
      if (used + gap + width > limit) {
        rows.push([index]);
        used = width;
      } else {
        rows[rows.length - 1].push(index);
        used += gap + width;
      }
    });
    return rows;
  };
  const count = split(maxWidth).length;
  let limit = Math.max(0, ...widths);
  while (limit < maxWidth && split(limit).length > count) {
    limit += 1;
  }
  return split(Math.min(limit, maxWidth));
}

export function drawChips({ chips, eyebrow }: { chips: { icon?: Icon; text: string }[]; eyebrow: string }): Draw {
  return (theme, width, minHeight) => {
    const { background, foreground, muted, secondary } = THEMES[theme];
    const padding = getPadding(width);
    const inner = width - 2 * padding;
    const style: TextStyle = { fill: foreground, font: "label", size: 12 };
    const contents = chips.map(({ icon, text }) => measure(text, style) + (icon ? CHIP.icon + CHIP.iconGap : 0));
    const widths = contents.map((content) => content + 2 * CHIP.padding);
    const rows = toBalancedRows(widths, inner, CHIP.gap);
    const top = padding + 24;
    const gaps = (rows.length - 1) * CHIP.gap;
    const height = Math.max(minHeight, top + rows.length * CHIP.height + gaps + padding);
    const chipHeight = (height - top - padding - gaps) / rows.length;
    const drawn = rows.flatMap((row, rowIndex) => {
      const y = top + rowIndex * (chipHeight + CHIP.gap);
      // Every row reaches both edges: its chips share the space that is left.
      const spare = (inner - row.reduce((sum, index) => sum + widths[index], (row.length - 1) * CHIP.gap)) / row.length;
      let x = padding;
      return row.map((index) => {
        const { icon, text } = chips[index];
        const chipWidth = widths[index] + spare;
        const left = x + (chipWidth - contents[index]) / 2;
        const chip = [
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${chipWidth.toFixed(1)}" height="${chipHeight.toFixed(1)}" rx="${RADIUS - 2}" fill="${background}"/>`,
          icon ? drawIcon(icon, left, y + (chipHeight - CHIP.icon) / 2, CHIP.icon, theme) : "",
          drawLine(text, left + (icon ? CHIP.icon + CHIP.iconGap : 0), y + chipHeight / 2 + 4.3, style),
        ].join("");
        x += chipWidth + CHIP.gap;
        return chip;
      });
    });

    return { body: drawSurface(width, height, secondary) + drawEyebrow(eyebrow, padding, muted) + drawn.join(""), height };
  };
}

/** A colored tile for an award, a certificate, a test score or an item of a custom section. */
export function drawHighlight(
  item: { description?: string; eyebrow?: string; hasLink?: boolean; id: string; isResult?: boolean; label?: string; subtitle?: string; title: string },
): Draw {
  return (_, width, minHeight) => {
    // The same in every width, so the labels of a row are on one line.
    const padding = 18;
    const inner = width - 2 * padding;
    const right = width - padding;
    const small: TextStyle = { fill: INK.soft, font: "label", size: 12 };
    // A result, such as a rank, is what matters in a score. Elsewhere it is the title.
    const [main, side] = item.isResult ? [item.subtitle ?? "", item.title] : [item.title, item.subtitle ?? ""];
    const sideLines = [side, item.description ?? ""].flatMap((text) => wrapText(text, inner, small));
    const { lineHeight, lines, natural, strong } = fit(
      width < NARROW ? [16] : [26, 24, 22, 20, 18, 17, 16],
      (size) => {
        const strong: TextStyle = { fill: INK.strong, font: "strong", size, tracking: -0.015 };
        const lines = wrapText(main, inner, strong);
        const lineHeight = size * 1.18;
        return { lineHeight, lines, natural: padding + 26 + lines.length * lineHeight + 8 + sideLines.length * 17 + padding, strong };
      },
      (result) => result.natural <= minHeight && result.lines.every((line) => !line.endsWith("…")),
    );
    const height = Math.max(minHeight, natural);
    const sideY = height - padding - 2 - (sideLines.length - 1) * 17;
    const mainY = sideY - (sideLines.length ? 21 : 0) - (lines.length - 1) * lineHeight;

    return {
      body: [
        drawSurface(width, height, getSeededColor(item.id, "card")),
        item.eyebrow ? drawEyebrow(item.eyebrow, padding, INK.soft) : "",
        item.label ? drawLine(item.label, item.hasLink ? right - 13 : right, padding + 9, { ...small, size: 11 }, "end") : "",
        item.hasLink ? drawArrow(right - 7, padding + 8, INK.strong) : "",
        drawLines(lines, padding, mainY, lineHeight, strong),
        drawLines(sideLines, padding, sideY, 17, small),
      ].join(""),
      height,
    };
  };
}

/** Entries on one line, latest first: side by side in a wide tile, below each other in a narrow one. */
export function drawTimeline(
  { entries, eyebrow }: { entries: { detail?: string; id: string; label?: string; subtitle?: string; title: string }[]; eyebrow?: string },
): Draw {
  return (theme, width, minHeight) => {
    const { border, foreground, muted, secondary } = THEMES[theme];
    const padding = getPadding(width);
    const isWide = width > 600;
    const columnGap = 24;
    const column = isWide ? (width - 2 * padding + columnGap) / entries.length : 0;
    const inner = isWide ? column - columnGap : width - 2 * padding - 22;
    const title: TextStyle = { fill: foreground, font: "title", size: 16, tracking: -0.01 };
    const label: TextStyle = { fill: muted, font: "label", size: 12 };
    const body: TextStyle = { fill: muted, font: "body", size: 12.5 };
    const top = padding + (eyebrow ? 34 : 8);
    let y = top;
    let last = top;
    let bottom = top;
    const drawn = entries.map((entry, index) => {
      const x = isWide ? padding + index * column : padding;
      const left = isWide ? x : x + 22;
      const textY = isWide ? y + 26 : y + 4;
      const titleLines = wrapText(entry.title, inner, title);
      const bodyLines = [entry.subtitle, entry.detail].flatMap((text) => wrapText(text ?? "", inner, body));
      const titleY = textY + (entry.label ? 21 : 0);
      const bodyY = titleY + titleLines.length * 20;
      const end = bodyY + (bodyLines.length - 1) * 18;
      const result = [
        `<circle cx="${(x + 5).toFixed(1)}" cy="${y}" r="5" fill="${getSeededColor(entry.id, "milestone")}"/>`,
        entry.label ? drawLine(entry.label, left, textY, label) : "",
        drawLines(titleLines, left, titleY, 20, title),
        drawLines(bodyLines, left, bodyY, 18, body),
      ].join("");
      last = isWide ? x + 5 : y;
      bottom = Math.max(bottom, end);
      y = isWide ? y : end + 26;
      return result;
    });
    const height = Math.max(minHeight, bottom + padding + 3);
    const line = isWide ? `M${padding + 5} ${top}H${width - padding}` : `M${padding + 5} ${top}V${last}`;

    return {
      body: [
        drawSurface(width, height, secondary),
        eyebrow ? drawEyebrow(eyebrow, padding, muted) : "",
        `<path d="${line}" stroke="${border}" stroke-width="2"/>`,
        ...drawn,
      ].join(""),
      height,
    };
  };
}

const NARROW_WEEKS = 26;

/** The year as a skyline below its total. A narrow tile shows the last half of it, because a year would be tiny. */
export function drawActivity(
  { caption, eyebrow, skyline, total, unit }: {
    caption: string;
    eyebrow?: string;
    skyline: (theme: Theme, weeks?: number) => Drawing & { width: number };
    total: string;
    unit: string;
  },
): Draw {
  return (theme, width, minHeight) => {
    const { foreground, muted, secondary } = THEMES[theme];
    const padding = getPadding(width);
    const inner = width - 2 * padding;
    const isNarrow = width < NARROW;
    const number: TextStyle = { fill: foreground, font: "title", size: 48, tracking: -0.04 };
    const text: TextStyle = { fill: muted, font: "label", size: 13 };
    const city = skyline(theme, isNarrow ? NARROW_WEEKS : undefined);
    const scale = inner / city.width;
    const numberY = padding + (eyebrow ? 58 : 36);
    const beside = padding + measure(total, number) + 12;
    const captionLines = isNarrow ? wrapText("The last six months", inner, text) : wrapText(caption, 320, text);
    const top = numberY + (isNarrow ? 50 : 6);
    const height = Math.max(minHeight, top + city.height * scale + padding - (isNarrow ? 4 : 12));

    return {
      body: [
        drawSurface(width, height, secondary),
        eyebrow ? drawEyebrow(eyebrow, padding, muted) : "",
        drawLine(total, padding - 2, numberY, number),
        isNarrow
          ? drawLines([unit, ...captionLines], padding, numberY + 22, 18, text)
          : drawLine(unit, beside, numberY, { ...text, size: 15 }) +
            captionLines.map((line, index) => drawLine(line, width - padding, padding + 10 + index * 18, text, "end")).join(""),
        `<g transform="translate(${padding} ${top}) scale(${scale.toFixed(4)})">${city.body}</g>`,
      ].join(""),
      css: city.css,
      height,
    };
  };
}
