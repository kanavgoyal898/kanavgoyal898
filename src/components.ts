import { THEMES, type Theme } from "./colors.ts";
import { defineGlyphs, drawLine, drawLines, measure, type TextStyle, wrapText } from "./text.ts";

const RADIUS = 8;
const PADDING = 28;

export type Drawing = { body: string; css?: string; height: number };
/** Draws a tile. Everything in it is centered, so the page is the same on both sides of its middle. */
export type Draw = (theme: Theme, width: number) => Drawing;

export function toSvg(width: number, { body, css, height }: Drawing) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${css ? `<style>${css}</style>` : ""}${defineGlyphs(body)}${body}</svg>`;
}

function drawSurface(width: number, height: number, theme: Theme) {
  return `<rect width="${width}" height="${height}" rx="${RADIUS}" fill="${THEMES[theme].secondary}"/>`;
}

export function drawProfile({ blob, details, name }: { blob: string; details: string; name: string }): Draw {
  return (theme, width) => {
    const { foreground, muted } = THEMES[theme];
    const inner = width - 2 * PADDING;
    const blobSize = 104;
    // The blob covers the middle 57% of its own picture.
    const box = blobSize / 0.57;
    const title: TextStyle = { fill: foreground, font: "title", size: 44, tracking: -0.03 };
    const detail: TextStyle = { fill: muted, font: "label", size: 14 };
    // A dot between two details is not needed at the end of a line.
    const lines = wrapText(details, inner, detail).map((line) => line.replace(/ ·$/, ""));
    const nameY = PADDING + blobSize + 52;
    const height = nameY + 28 + (lines.length - 1) * 21 + PADDING + 2;

    return {
      body: [
        drawSurface(width, height, theme),
        blob.replace(
          /^<svg/,
          `<svg x="${((width - box) / 2).toFixed(1)}" y="${(PADDING - (box - blobSize) / 2).toFixed(1)}" width="${box.toFixed(1)}" height="${box.toFixed(1)}"`,
        ),
        drawLine(name, width / 2, nameY, { ...title, size: Math.min(44, (44 * inner) / measure(name, title)) }, "middle"),
        drawLines(lines, width / 2, nameY + 28, 21, detail, "middle"),
      ].join(""),
      height,
    };
  };
}

/** An icon and its name, or only the icon where the name does not fit. */
export function drawLink({ icons, text }: { icons?: Record<Theme, string>; text: string }): Draw {
  return (theme, width) => {
    const style: TextStyle = { fill: THEMES[theme].foreground, font: "label", size: 13 };
    const height = 52;
    const iconSize = icons ? 16 : 0;
    const gap = icons ? 8 : 0;
    const hasText = !icons || iconSize + gap + measure(text, style) <= width - 16;
    const [label] = wrapText(text, width - 16, style, 1);
    const left = (width - iconSize - (hasText ? gap + measure(label, style) : 0)) / 2;

    return {
      body: [
        drawSurface(width, height, theme),
        icons ? `<image href="${icons[theme]}" x="${left.toFixed(1)}" y="${(height - iconSize) / 2}" width="${iconSize}" height="${iconSize}"/>` : "",
        hasText ? drawLine(label, left + iconSize + gap, height / 2 + 4.6, style) : "",
      ].join(""),
      height,
    };
  };
}

const BAR = { max: 96, min: 4, share: 0.6 };

/** The total above one bar per week. The bars grow up and down from the same line. */
export function drawActivity({ total, unit, weeks }: { total: string; unit: string; weeks: number[] }): Draw {
  return (theme, width) => {
    const { accent, foreground, muted } = THEMES[theme];
    const pitch = (width - 2 * PADDING) / (weeks.length - 1 + BAR.share);
    const barWidth = pitch * BAR.share;
    const numberY = PADDING + 34;
    const middle = numberY + 24 + 28 + BAR.max / 2;
    const height = middle + BAR.max / 2 + PADDING;
    const busiest = Math.max(1, ...weeks);
    const bars = weeks.map((count, index) => {
      // The square root keeps a quiet week visible next to a very busy one.
      const barHeight = BAR.min + (BAR.max - BAR.min) * Math.sqrt(count / busiest);
      const x = PADDING + index * pitch;
      return `<rect class="bar" x="${x.toFixed(2)}" y="${(middle - barHeight / 2).toFixed(1)}" width="${barWidth.toFixed(2)}" height="${barHeight.toFixed(1)}" rx="${(Math.min(barWidth, barHeight) / 2).toFixed(2)}" fill="${accent}"${count ? "" : ' fill-opacity=".35"'}/>`;
    });

    return {
      body: [
        drawSurface(width, height, theme),
        drawLine(total, width / 2, numberY, { fill: foreground, font: "title", size: 44, tracking: -0.03 }, "middle"),
        drawLine(unit, width / 2, numberY + 24, { fill: muted, font: "label", size: 14 }, "middle"),
        ...bars,
      ].join(""),
      css: ".bar{transform-box:fill-box;transform-origin:center}@media (prefers-reduced-motion:no-preference){.bar{animation:grow .9s cubic-bezier(.16,1,.3,1) backwards}}@keyframes grow{from{transform:scaleY(0)}}",
      height,
    };
  };
}
