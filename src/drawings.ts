import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { blobatar } from "blobatar";

import { hash } from "./colors.ts";
import { escape } from "./html.ts";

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
