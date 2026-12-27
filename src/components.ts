import { THEMES, type Theme } from "./colors.ts";
import { escape } from "./html.ts";
import { defineGlyphs, drawLine, drawLines, measure, type TextStyle, wrapText } from "./text.ts";

const RADIUS = 8;
/** Tiles narrower than this are the ones for phones and the halves of a tablet. */
const NARROW = 320;

export type Drawing = { body: string; css?: string; height: number };
export type Icon = { data: string; isDark?: boolean };
/** Draws a tile at least minHeight tall. Its content spreads over the height, so no part stays empty. */
export type Draw = (theme: Theme, width: number, minHeight: number) => Drawing;

export function toSvg(width: number, { body, css, height }: Drawing) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${css ? `<style>${css}</style>` : ""}${defineGlyphs(body)}${body}</svg>`;
}

const getPadding = (width: number) => (width < NARROW ? 18 : 22);

function drawSurface(width: number, height: number, fill: string) {
  return `<rect width="${width}" height="${height.toFixed(1)}" rx="${RADIUS}" fill="${fill}"/>`;
}

/** The small arrow beside every link of the portfolio. x and y are its lower left corner. */
function drawArrow(x: number, y: number, color: string) {
  return `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" d="M0 0L7-7M1-7H7V-1" fill="none" stroke="${color}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function drawIcon({ data, isDark }: Icon, x: number, y: number, size: number, theme: Theme, isGray = false) {
  const filters = [isGray ? "grayscale(1)" : "", isDark && theme === "dark" ? "invert(1)" : ""].filter(Boolean).join(" ");
  const filter = filters ? ` style="filter:${filters}"` : "";
  return `<image href="${escape(data)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${size}" height="${size}"${filter}/>`;
}

function drawEyebrow(text: string, padding: number, maxWidth: number, fill: string) {
  const style: TextStyle = { fill, font: "label", size: 11, tracking: 0.1 };
  return drawLines(wrapText(text.toUpperCase(), maxWidth, style, 1), padding, padding + 9, 0, style);
}

/** The name and an introduction, with the blob as the only color of the page. */
export function drawProfile(
  profile: { blob: string; details: string; intro?: string; name: string; username: string },
): Draw {
  return (theme, width, minHeight) => {
    const { foreground, muted, secondary } = THEMES[theme];
    const padding = getPadding(width);
    const inner = width - 2 * padding;
    const nameStyle: TextStyle = { fill: foreground, font: "title", size: 44, tracking: -0.03 };
    const name = { ...nameStyle, size: Math.min(44, (44 * inner) / measure(profile.name, nameStyle)) };
    const detail: TextStyle = { fill: muted, font: "label", size: 13 };
    const intro: TextStyle = { fill: foreground, font: "body", size: 14.5 };
    const introLines = wrapText(profile.intro ?? "", inner, intro);
    const username = `@${profile.username}`;
    const place = (details: string) => {
      const detailLines = wrapText(details, inner, detail);
      const below = name.size + 14 + detailLines.length * 18 + (introLines.length ? introLines.length * 21 + 10 : 0);
      const height = Math.max(minHeight, 2 * padding + 100 + below);
      return { blobSize: Math.min(inner * 0.75, height - 2 * padding - below - 6), detailLines, height };
    };
    // The username stands in the corner. Where the blob needs that space, it joins the details.
    const beside = place(profile.details);
    const isInCorner = beside.blobSize + 14 + measure(username, detail) <= inner;
    const { blobSize, detailLines, height } = isInCorner ? beside : place(`${username} · ${profile.details}`);
    // The blob covers the middle 57% of its own picture.
    const box = blobSize / 0.57;
    const margin = box * 0.215;
    const introY = height - padding - 4 - (introLines.length - 1) * 21;
    const detailY = (introLines.length ? introY - 31 : height - padding - 4) - (detailLines.length - 1) * 18;

    return {
      body: [
        drawSurface(width, height, secondary),
        profile.blob.replace(
          /^<svg/,
          `<svg x="${(padding - margin).toFixed(1)}" y="${(padding - margin).toFixed(1)}" width="${box.toFixed(1)}" height="${box.toFixed(1)}"`,
        ),
        isInCorner ? drawLine(username, width - padding, padding + 10, detail, "end") : "",
        drawLine(profile.name, padding - 2, detailY - 26, name),
        drawLines(detailLines, padding, detailY, 18, detail),
        drawLines(introLines, padding, introY, 21, intro),
      ].join(""),
      height,
    };
  };
}

/** An icon and a text. In a small tile the text is shorter, in the smallest one it stands below the icon. */
export function drawLink({ icons, shortText, text }: { icons?: Record<Theme, Icon>; shortText: string; text: string }): Draw {
  return (theme, width, minHeight) => {
    const { foreground, muted, secondary } = THEMES[theme];
    const isTiny = width < 100;
    const height = Math.max(minHeight, isTiny ? 58 : 52);
    const surface = drawSurface(width, height, secondary);
    if (isTiny) {
      const style: TextStyle = { fill: foreground, font: "label", size: 10.5 };
      const [label] = wrapText(shortText, width - 8, style, 1);
      return {
        body: `${surface}${icons ? drawIcon(icons[theme], width / 2 - 9, 11, 18, theme) : ""}${drawLine(label, width / 2, height - 12, style, "middle")}`,
        height,
      };
    }
    const isSmall = width < 160;
    const padding = isSmall ? 13 : 18;
    const style: TextStyle = { fill: foreground, font: "label", size: 13 };
    const left = padding + (icons ? 25 : 0);
    const space = width - padding - left;
    const arrowSpace = isSmall ? 0 : 15;
    const shown = measure(text, style) + arrowSpace <= space ? text : shortText;

    return {
      body: [
        surface,
        icons ? drawIcon(icons[theme], padding, height / 2 - 8, 16, theme) : "",
        drawLines(wrapText(shown, space - arrowSpace, style, 1), left, height / 2 + 4.6, 16, style),
        isSmall ? "" : drawArrow(width - padding - 7, height / 2 + 3.5, muted),
      ].join(""),
      height,
    };
  };
}

export function drawRole(role: { eyebrow?: string; isCurrent?: boolean; meta: string[]; organization: string; title: string }): Draw {
  return (theme, width, minHeight) => {
    const { accent, foreground, muted, secondary } = THEMES[theme];
    const padding = getPadding(width);
    const inner = width - 2 * padding;
    const heading: TextStyle = { fill: foreground, font: "title", size: 21, tracking: -0.02 };
    const meta: TextStyle = { fill: muted, font: "label", size: 12 };
    const headingLines = wrapText(role.organization, inner, heading);
    const metaLines = wrapText(role.meta.join(" · "), inner, meta);
    const titleStyle: TextStyle = { fill: foreground, font: "label", size: 14 };
    const titleLeft = padding + (role.isCurrent ? 18 : 0);
    const titleLines = wrapText(role.title, width - padding - titleLeft, titleStyle);
    const text = (headingLines.length - 1) * 26 + 26 + (titleLines.length - 1) * 19 + metaLines.length * 18;
    const height = Math.max(minHeight, padding + 48 + text + padding - 2);
    const metaY = height - padding - 3 - (metaLines.length - 1) * 18;
    const titleY = metaY - 21 - (titleLines.length - 1) * 19;

    return {
      body: [
        drawSurface(width, height, secondary),
        role.eyebrow ? drawEyebrow(role.eyebrow, padding, inner, muted) : "",
        drawLines(headingLines, padding, titleY - 25 - (headingLines.length - 1) * 26, 26, heading),
        role.isCurrent
          ? `<g transform="translate(${padding + 5} ${titleY - 5})"><circle class="ping" r="4" fill="${accent}"/><circle r="4" fill="${accent}"/></g>`
          : "",
        drawLines(titleLines, titleLeft, titleY, 19, titleStyle),
        drawLines(metaLines, padding, metaY, 18, meta),
      ].join(""),
      css: ".ping{opacity:0}@media (prefers-reduced-motion:no-preference){.ping{animation:ping 2s cubic-bezier(0,0,.2,1) infinite}}@keyframes ping{from{opacity:.6}80%,to{opacity:0;transform:scale(2.4)}}",
      height,
    };
  };
}

const LOGO = { maxColumns: 13, minPitch: 28, size: 18 };

/** The number of columns that leaves the fewest places of the last row empty. */
export function getLogoColumns(count: number, width: number) {
  const max = Math.min(count, LOGO.maxColumns, Math.floor((width - LOGO.size) / LOGO.minPitch) + 1);
  const getEmpty = (columns: number) => (columns - (count % columns)) % columns;
  let best = max;
  for (let columns = max; columns > max / 2; columns--) {
    if (getEmpty(columns) < getEmpty(best)) {
      best = columns;
    }
  }
  return best;
}

export function drawLogos({ eyebrow, logos }: { eyebrow?: string; logos: Icon[] }): Draw {
  return (theme, width, minHeight) => {
    const { muted, secondary } = THEMES[theme];
    const padding = getPadding(width);
    const inner = width - 2 * padding;
    const columns = getLogoColumns(logos.length, inner);
    const rows = Math.ceil(logos.length / columns);
    const top = padding + (eyebrow ? 28 : 0);
    const height = Math.max(minHeight, top + (rows - 1) * 34 + LOGO.size + padding);
    const pitchX = (inner - LOGO.size) / Math.max(1, columns - 1);
    const pitchY = (height - top - padding - LOGO.size) / Math.max(1, rows - 1);
    const drawn = logos.map((logo, index) =>
      drawIcon(logo, padding + (index % columns) * pitchX, top + Math.floor(index / columns) * pitchY, LOGO.size, theme, true),
    );

    return { body: drawSurface(width, height, secondary) + (eyebrow ? drawEyebrow(eyebrow, padding, inner, muted) : "") + drawn.join(""), height };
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
    const captionLines = isNarrow ? wrapText("The last six months", inner, text) : wrapText(caption, 320, text);
    const eyebrowWidth = isNarrow ? inner : inner - Math.max(...captionLines.map((line) => measure(line, text))) - 20;
    const numberY = padding + (eyebrow ? 66 : 36);
    const beside = padding + measure(total, number) + 12;
    // Clear of the comma in the number, which hangs below the line.
    const top = numberY + (isNarrow ? 60 : 30);
    const height = Math.max(minHeight, top + city.height * scale + padding - (isNarrow ? 4 : 12));

    return {
      body: [
        drawSurface(width, height, secondary),
        eyebrow ? drawEyebrow(eyebrow, padding, eyebrowWidth, muted) : "",
        drawLine(total, padding, numberY, number),
        isNarrow
          ? drawLines([unit, ...captionLines], padding, numberY + 26, 18, text)
          : drawLine(unit, beside, numberY, { ...text, size: 15 }) +
            captionLines.map((line, index) => drawLine(line, width - padding, padding + 10 + index * 18, text, "end")).join(""),
        `<g transform="translate(${padding} ${top}) scale(${scale.toFixed(4)})">${city.body}</g>`,
      ].join(""),
      css: city.css,
      height,
    };
  };
}
