import { getSeededColor, INK, THEMES, type Theme } from "./colors.ts";
import { defineGlyphs, drawLine, drawLines, measure, type TextStyle, wrapText } from "./text.ts";

// Pictures stand side by side without space between them, so every tile leaves its own gap at the right and below.
export const GAP = 12;
const PADDING = 22;
const RADIUS = 8;
const CHIP = { gap: 6, height: 28 };

export type Drawing = { body: string; css?: string; height: number };
export type Icon = { data: string; isDark?: boolean };
/** Draws a tile at least minHeight tall. Both sizes include the gap. */
export type Draw = (theme: Theme, width: number, minHeight: number) => Drawing;

export function toSvg(width: number, { body, css, height }: Drawing) {
  const [w, h] = [Math.ceil(width), Math.ceil(height)];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${css ? `<style>${css}</style>` : ""}${defineGlyphs(body)}${body}</svg>`;
}

function drawSurface(width: number, height: number, fill: string) {
  return `<rect width="${(width - GAP).toFixed(1)}" height="${(height - GAP).toFixed(1)}" rx="${RADIUS}" fill="${fill}"/>`;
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

const EYEBROW = { font: "label", size: 11, tracking: 0.1 } as const;
const drawEyebrow = (text: string, fill: string) => drawLine(text.toUpperCase(), PADDING, PADDING + 9, { ...EYEBROW, fill });

/** The name over a color of the day, with the blob in the corner. */
export function drawProfile(
  profile: { blob: string; color: string; name: string; place?: string; title?: string; username: string },
): Draw {
  return (_, width, minHeight) => {
    const height = Math.max(minHeight, 340);
    const name: TextStyle = { fill: INK.strong, font: "title", size: 44, tracking: -0.03 };
    const detail: TextStyle = { fill: INK.soft, font: "label", size: 15 };
    const bottom = height - GAP - PADDING - 4;
    const details = [profile.title, profile.place].filter((text): text is string => Boolean(text));
    const nameY = bottom - details.length * 22 - 10;
    const size = 190;

    return {
      body: [
        drawSurface(width, height, profile.color),
        drawLine(`@${profile.username}`, PADDING, PADDING + 13, detail),
        profile.blob.replace(/^<svg/, `<svg x="${width - GAP - size - 6}" y="26" width="${size}" height="${size}"`),
        drawLine(profile.name, PADDING - 2, nameY, name),
        drawLines(details, PADDING, nameY + 32, 22, detail),
      ].join(""),
      height,
    };
  };
}

export function drawBio(paragraphs: string[]): Draw {
  return (theme, width, minHeight) => {
    const { foreground, secondary } = THEMES[theme];
    const style: TextStyle = { fill: foreground, font: "body", size: 14.5 };
    const lineHeight = 22;
    let y = PADDING + 13;
    const text = paragraphs.map((paragraph) => {
      const lines = wrapText(paragraph, width - GAP - 2 * PADDING, style);
      const drawn = drawLines(lines, PADDING, y, lineHeight, style);
      y += lines.length * lineHeight + 12;
      return drawn;
    });
    const height = Math.max(minHeight, y - 34 + PADDING + GAP + 4);

    return { body: drawSurface(width, height, secondary) + text.join(""), height };
  };
}

/** A small tile for one link: its icon above its name. */
export function drawLink({ icons, note, text }: { icons?: Record<Theme, Icon>; note?: string; text: string }): Draw {
  return (theme, width, minHeight) => {
    const { foreground, muted, secondary } = THEMES[theme];
    const left = 14;
    const style: TextStyle = { fill: foreground, font: "label", size: 12.5 };
    const height = Math.max(minHeight, 100 + GAP);
    const bottom = height - GAP - 15;

    return {
      body: [
        drawSurface(width, height, secondary),
        icons ? drawIcon(icons[theme], left, 15, 20, theme) : "",
        drawArrow(width - GAP - left - 7, 25, muted),
        note ? drawLine(note, left, bottom - 18, { ...style, fill: muted, size: 11 }) : "",
        drawLines(wrapText(text, width - GAP - 2 * left, style, 1), left, bottom, 16, style),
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
    const inner = width - GAP - 2 * PADDING;
    const heading: TextStyle = { fill: foreground, font: "title", size: 21, tracking: -0.02 };
    const title: TextStyle = { fill: foreground, font: "label", size: 14 };
    const meta: TextStyle = { fill: muted, font: "label", size: 12 };
    const body: TextStyle = { fill: muted, font: "body", size: 13 };
    const parts = [role.eyebrow ? drawEyebrow(role.eyebrow, muted) : ""];
    let y = PADDING + 44;

    const lines = wrapText(role.organization, inner - 20, heading);
    parts.push(drawLines(lines, PADDING, y, 26, heading));
    if (role.hasLink) {
      parts.push(drawArrow(width - GAP - PADDING - 7, PADDING + 8, muted));
    }
    y += (lines.length - 1) * 26 + 26;
    if (role.isCurrent) {
      parts.push(`<g transform="translate(${PADDING + 5} ${y - 5})"><circle class="ping" r="4" fill="${accent}"/><circle r="4" fill="${accent}"/></g>`);
    }
    parts.push(drawLine(role.title, PADDING + (role.isCurrent ? 18 : 0), y, title));
    const metaLines = wrapText(role.meta.join(" · "), inner, meta);
    parts.push(drawLines(metaLines, PADDING, y + 20, 17, meta));
    y += 20 + metaLines.length * 17 + 14;
    for (const point of role.points) {
      const pointLines = wrapText(point, inner - 16, body);
      parts.push(`<circle cx="${PADDING + 3}" cy="${y - 4.5}" r="2.5" fill="${accent}" fill-opacity=".6"/>`, drawLines(pointLines, PADDING + 16, y, 19, body));
      y += pointLines.length * 19 + 8;
    }
    const height = Math.max(minHeight, y - 27 + PADDING + GAP + 4);

    return {
      body: drawSurface(width, height, secondary) + parts.join(""),
      css: ".ping{opacity:0}@media (prefers-reduced-motion:no-preference){.ping{animation:ping 2s cubic-bezier(0,0,.2,1) infinite}}@keyframes ping{from{opacity:.6}80%,to{opacity:0;transform:scale(2.4)}}",
      height,
    };
  };
}

export function drawChips({ chips, eyebrow }: { chips: { icon?: Icon; text: string }[]; eyebrow: string }): Draw {
  return (theme, width, minHeight) => {
    const { background, foreground, muted, secondary } = THEMES[theme];
    const right = width - GAP - PADDING;
    const style: TextStyle = { fill: foreground, font: "label", size: 12 };
    let x = PADDING;
    let y = PADDING + 24;
    const drawn = chips.map(({ icon, text }) => {
      const chipWidth = measure(text, style) + (icon ? 42 : 22);
      if (x > PADDING && x + chipWidth > right) {
        x = PADDING;
        y += CHIP.height + CHIP.gap;
      }
      const chip = [
        `<rect x="${x.toFixed(1)}" y="${y}" width="${chipWidth.toFixed(1)}" height="${CHIP.height}" rx="${CHIP.height / 2}" fill="${background}"/>`,
        icon ? drawIcon(icon, x + 11, y + 7, 14, theme) : "",
        drawLine(text, x + (icon ? 31 : 11), y + 18.3, style),
      ].join("");
      x += chipWidth + CHIP.gap;
      return chip;
    });
    const height = Math.max(minHeight, y + CHIP.height + PADDING + GAP);

    return { body: drawSurface(width, height, secondary) + drawEyebrow(eyebrow, muted) + drawn.join(""), height };
  };
}

/** A colored tile for an award, a certificate, a test score or an item of a custom section. */
export function drawHighlight(
  item: { description?: string; eyebrow?: string; hasLink?: boolean; id: string; isResult?: boolean; label?: string; subtitle?: string; title: string },
): Draw {
  return (_, width, minHeight) => {
    const inner = width - GAP - 2 * PADDING;
    const right = width - GAP - PADDING;
    const small: TextStyle = { fill: INK.soft, font: "label", size: 12 };
    const strong: TextStyle = { fill: INK.strong, font: "strong", size: item.isResult ? 23 : 15.5, tracking: -0.01 };
    const lineHeight = strong.size * 1.25;
    // A result, such as a rank, is what matters in a score. Elsewhere it is the title.
    const [main, side] = item.isResult ? [item.subtitle ?? "", item.title] : [item.title, item.subtitle ?? ""];
    const mainLines = wrapText(main, inner, strong);
    const sideLines = [side, item.description ?? ""].flatMap((text) => wrapText(text, inner, small));
    const height = Math.max(minHeight, PADDING + 34 + mainLines.length * lineHeight + sideLines.length * 17 + PADDING + GAP);
    const sideY = height - GAP - PADDING - (sideLines.length - 1) * 17;
    const mainY = sideY - (sideLines.length ? 22 : 0) - (mainLines.length - 1) * lineHeight;
    const corner = item.hasLink ? right - 16 : right;

    return {
      body: [
        drawSurface(width, height, getSeededColor(item.id, "card")),
        item.eyebrow ? drawEyebrow(item.eyebrow, INK.soft) : "",
        item.label ? drawLine(item.label, corner, PADDING + 9, small, "end") : "",
        item.hasLink ? drawArrow(right - 7, PADDING + 8, INK.strong) : "",
        drawLines(mainLines, PADDING, mainY, lineHeight, strong),
        drawLines(sideLines, PADDING, sideY, 17, small),
      ].join(""),
      height,
    };
  };
}

/** Entries on one line, latest first. */
export function drawTimeline(
  { entries, eyebrow }: { entries: { detail?: string; id: string; label?: string; subtitle?: string; title: string }[]; eyebrow?: string },
): Draw {
  return (theme, width, minHeight) => {
    const { border, foreground, muted, secondary } = THEMES[theme];
    const left = PADDING + 24;
    const inner = width - GAP - PADDING - left;
    const title: TextStyle = { fill: foreground, font: "title", size: 15, tracking: -0.01 };
    const badge: TextStyle = { fill: foreground, font: "label", size: 11 };
    const body: TextStyle = { fill: muted, font: "body", size: 12.5 };
    const first = PADDING + (eyebrow ? 40 : 14);
    let y = first;
    let last = first;
    const drawn = entries.map(({ detail, id, label, subtitle, title: name }) => {
      const color = getSeededColor(id, "milestone");
      const badgeWidth = label ? measure(label, badge) + 14 : 0;
      const titleLines = wrapText(name, inner - badgeWidth - 10, title);
      const bodyLines = [subtitle, detail].flatMap((text) => wrapText(text ?? "", inner, body));
      const bodyY = y + titleLines.length * 19;
      const badgeX = width - GAP - PADDING - badgeWidth;
      const entry = [
        `<circle cx="${PADDING + 5}" cy="${y - 5}" r="5" fill="${color}"/>`,
        drawLines(titleLines, left, y, 19, title),
        label
          ? `<rect x="${badgeX.toFixed(1)}" y="${y - 14}" width="${badgeWidth.toFixed(1)}" height="19" rx="9.5" fill="${color}" fill-opacity=".28"/>${drawLine(label, badgeX + 7, y - 0.7, badge)}`
          : "",
        drawLines(bodyLines, left, bodyY, 17, body),
      ].join("");
      last = y;
      y = bodyY + bodyLines.length * 17 + 18;
      return entry;
    });
    const height = Math.max(minHeight, y - 32 + PADDING + GAP + 4);

    return {
      body: [
        drawSurface(width, height, secondary),
        eyebrow ? drawEyebrow(eyebrow, muted) : "",
        `<path d="M${PADDING + 5} ${first - 5}V${last - 5}" stroke="${border}" stroke-width="2"/>`,
        ...drawn,
      ].join(""),
      height,
    };
  };
}

/** The year as a skyline, with the total in the empty corner above it. */
export function drawActivity(
  { caption, eyebrow, skyline, total, unit }: {
    caption: string;
    eyebrow?: string;
    skyline: (theme: Theme) => Drawing & { width: number };
    total: string;
    unit: string;
  },
): Draw {
  return (theme, width, minHeight) => {
    const { foreground, muted, secondary } = THEMES[theme];
    const right = width - GAP - PADDING;
    const number: TextStyle = { fill: foreground, font: "title", size: 60, tracking: -0.04 };
    const text: TextStyle = { fill: muted, font: "label", size: 15 };
    const { body, css, height: skylineHeight, width: skylineWidth } = skyline(theme);
    const scale = (right - PADDING) / skylineWidth;
    const top = 62;
    const height = Math.max(minHeight, top + skylineHeight * scale + PADDING + GAP);
    const captionLines = wrapText(caption, 300, text);

    return {
      body: [
        drawSurface(width, height, secondary),
        eyebrow ? drawEyebrow(eyebrow, muted) : "",
        drawLine(total, right, PADDING + 45, number, "end"),
        drawLine(unit, right, PADDING + 72, text, "end"),
        drawLines(captionLines, PADDING, height - GAP - PADDING - (captionLines.length - 1) * 21 - 2, 21, text),
        `<g transform="translate(${PADDING} ${top}) scale(${scale.toFixed(4)})">${body}</g>`,
      ].join(""),
      css,
      height,
    };
  };
}

/** One repository of the skyline, under its color. */
export function drawRepository({ getSwatch, name, note }: { getSwatch: (theme: Theme) => { color: string; isHollow: boolean }; name: string; note: string }): Draw {
  return (theme, width, minHeight) => {
    const { foreground, muted, secondary } = THEMES[theme];
    const { color, isHollow } = getSwatch(theme);
    const left = 14;
    const style: TextStyle = { fill: foreground, font: "label", size: 12.5 };
    const height = Math.max(minHeight, 80 + GAP);
    const paint = isHollow ? `fill="none" stroke="${color}" stroke-width="1.5"` : `fill="${color}"`;

    return {
      body: [
        drawSurface(width, height, secondary),
        `<rect x="${left}" y="15" width="12" height="12" rx="3" ${paint}/>`,
        drawLines(wrapText(name, width - GAP - 2 * left, style, 1), left, 50, 16, style),
        drawLine(note, left, 66, { ...style, fill: muted, size: 11 }),
      ].join(""),
      height,
    };
  };
}
