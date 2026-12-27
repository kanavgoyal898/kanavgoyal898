import type { Theme } from "./colors.ts";
import type { Draw, Drawing } from "./components.ts";

export type Tile = { alt: string; draw: Draw; kind: string; url?: string };
/** One picture. A row has count of them, each as wide as the others, so its size can be a percentage of the page. */
export type Cell = { count: number; index: number; tile: Tile };
export type Layout = { gap: number; maxWindow?: number; width: number };

// Pictures scale with the README column. Each layout is drawn at a width in the middle of the ones it is shown at, so
// its text keeps a readable size. The last one is for every larger window.
export const LAYOUTS: Layout[] = [
  { gap: 8, maxWindow: 479, width: 310 },
  { gap: 10, maxWindow: 1099, width: 580 },
  { gap: 12, width: 844 },
];

export function toRow(tiles: Tile[]): Cell[] {
  return tiles.map((tile, index) => ({ count: tiles.length, index, tile }));
}

/** The picture of a cell. It holds its part of the gaps, so pictures stand side by side without space between them. */
export function drawCell({ count, index, tile }: Cell, { gap, width }: Layout, theme: Theme): Drawing & { width: number } {
  const { body, css, height } = tile.draw(theme, (width - (count - 1) * gap) / count);
  const offset = (index * gap) / count;
  return { body: offset ? `<g transform="translate(${offset} 0)">${body}</g>` : body, css, height: height + gap, width: width / count };
}
