import { readFileSync } from "node:fs";
import opentype from "opentype.js";

// An SVG shown as an image cannot use web fonts, so text is drawn as outlines of the portfolio's two typefaces.
const load = (name: string) => {
  const { buffer, byteLength, byteOffset } = readFileSync(new URL(`../fonts/${name}.ttf`, import.meta.url));
  return opentype.parse(buffer.slice(byteOffset, byteOffset + byteLength));
};
const FONTS = {
  body: load("Geist-Regular"),
  label: load("Geist-Medium"),
  strong: load("InstrumentSans-SemiBold"),
  title: load("InstrumentSans-Medium"),
};
const ELLIPSIS = "…";

export type TextStyle = { fill: string; font: keyof typeof FONTS; size: number; tracking?: number };

export function measure(text: string, { font, size, tracking = 0 }: TextStyle) {
  return FONTS[font].getAdvanceWidth(text, size, { letterSpacing: tracking });
}

/** One line of text. y is the baseline. The letters refer to outlines that defineGlyphs adds to the drawing. */
export function drawLine(text: string, x: number, y: number, style: TextStyle, anchor: "end" | "middle" | "start" = "start") {
  const font = FONTS[style.font];
  const left = x - { end: 1, middle: 0.5, start: 0 }[anchor] * measure(text, style);
  const letters: string[] = [];
  // At this size one font unit is one pixel, so positions are whole numbers. The group scales them down.
  font.forEachGlyph(text, 0, 0, font.unitsPerEm, { letterSpacing: style.tracking ?? 0 }, (glyph, glyphX) => {
    if (glyph.index === 0) {
      throw new Error(`The fonts have no letter for a character in "${text}".`);
    }
    if (glyph.path.commands.length) {
      letters.push(`<use href="#${style.font}-${glyph.index}" x="${Math.round(glyphX)}"/>`);
    }
  });

  return `<g fill="${style.fill}" transform="translate(${left.toFixed(1)} ${y.toFixed(1)}) scale(${(style.size / font.unitsPerEm).toFixed(5)})">${letters.join("")}</g>`;
}

/** The outline of every letter used in a drawing, once each: repeating them made a card five times as large. */
export function defineGlyphs(body: string) {
  const ids = new Set([...body.matchAll(/<use href="#([a-z]+-\d+)"/g)].map(([, id]) => id));
  const outlines = [...ids].map((id) => {
    const [name, index] = id.split("-");
    const font = FONTS[name as keyof typeof FONTS];
    return `<path id="${id}" d="${font.glyphs.get(Number(index)).getPath(0, 0, font.unitsPerEm).toPathData(0)}"/>`;
  });
  return outlines.length ? `<defs>${outlines.join("")}</defs>` : "";
}

export function wrapText(text: string, maxWidth: number, style: TextStyle, maxLines = Infinity) {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const extended = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && measure(extended, style) <= maxWidth) {
      lines[lines.length - 1] = extended;
    } else {
      lines.push(word);
    }
  }
  const shown = lines.slice(0, maxLines);
  return shown.map((line, index) => {
    const isCut = index === shown.length - 1 && lines.length > shown.length;
    if (!isCut && measure(line, style) <= maxWidth) {
      return line;
    }
    let text = line;
    while (text.length > 1 && measure(text + ELLIPSIS, style) > maxWidth) {
      text = text.slice(0, -1).trimEnd();
    }
    return text + ELLIPSIS;
  });
}

export function drawLines(lines: string[], x: number, y: number, lineHeight: number, style: TextStyle) {
  return lines.map((line, index) => drawLine(line, x, y + index * lineHeight, style)).join("");
}
