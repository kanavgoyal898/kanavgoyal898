import type { Theme } from "./colors.ts";
import type { Draw, Drawing } from "./components.ts";

/** Panels share one picture, because side by side on a desktop they are below each other on a phone. Links are small. */
export type Tile = { alt: string; draw: Draw; kind: string; size: "full" | "link" | "panel"; url?: string };
/** One picture. A row has count of them, each as wide as the others, so its size can be a percentage of the page. */
export type Cell = { count: number; index: number; tiles: Tile[] };
export type Layout = { gap: number; maxWindow?: number; width: number };

const LINKS_PER_ROW = 4;
const MIN_WIDTH_FOR_COLUMNS = 480;
// Pictures scale with the README column. Each layout is drawn at a width in the middle of the ones it is shown at, so
// its text keeps a readable size. The last one is for every larger window.
export const LAYOUTS: Layout[] = [
  { gap: 8, maxWindow: 479, width: 310 },
  { gap: 10, maxWindow: 1099, width: 520 },
  { gap: 12, width: 844 },
];
// The height of a tile is the same in both themes.
const ANY_THEME: Theme = "light";

/** Rows of up to four links, without a single one at the end of several. */
function toLinkRows(tiles: Tile[]) {
  const rows: Cell[][] = [];
  for (let start = 0; start < tiles.length; ) {
    const left = tiles.length - start;
    const count = left === LINKS_PER_ROW + 1 ? LINKS_PER_ROW - 1 : Math.min(left, LINKS_PER_ROW);
    rows.push(tiles.slice(start, start + count).map((tile, index) => ({ count, index, tiles: [tile] })));
    start += count;
  }
  return rows;
}

/** Panels come first and the full tiles stand between two groups of links, which gives the page its rhythm. */
export function arrange(tiles: Tile[]): Cell[][] {
  const pick = (size: Tile["size"]) => tiles.filter((tile) => tile.size === size);
  const toRow = (shown: Tile[]) => [{ count: 1, index: 0, tiles: shown }];
  const panels = pick("panel");
  const links = toLinkRows(pick("link"));
  return [...(panels.length ? [toRow(panels)] : []), ...links.slice(0, 1), ...pick("full").map((tile) => toRow([tile])), ...links.slice(1)];
}

/** Draws tiles below each other and spreads the spare height over them. */
function drawStack(tiles: Tile[], theme: Theme, width: number, gap: number, minHeight = 0): Drawing {
  const heights = tiles.map((tile) => tile.draw(ANY_THEME, width, 0).height);
  const natural = heights.reduce((sum, height) => sum + height, (tiles.length - 1) * gap);
  const extra = Math.max(0, minHeight - natural) / tiles.length;
  const css = new Set<string>();
  let y = 0;
  const bodies = tiles.map((tile, index) => {
    const drawing = tile.draw(theme, width, heights[index] + extra);
    const body = `<g transform="translate(0 ${y.toFixed(1)})">${drawing.body}</g>`;
    if (drawing.css) {
      css.add(drawing.css);
    }
    y += drawing.height + gap;
    return body;
  });
  return { body: bodies.join(""), css: [...css].join(""), height: y - gap };
}

/** The first tile beside all others, equally tall. */
function drawColumns([first, ...others]: Tile[], theme: Theme, width: number, gap: number): Drawing {
  const column = (width - gap) / 2;
  const height = Math.max(drawStack([first], ANY_THEME, column, gap).height, drawStack(others, ANY_THEME, column, gap).height);
  const left = drawStack([first], theme, column, gap, height);
  const right = drawStack(others, theme, column, gap, height);
  return { body: `${left.body}<g transform="translate(${column + gap} 0)">${right.body}</g>`, css: `${left.css}${right.css}`, height };
}

/** The picture of a cell. It holds its part of the gaps, so pictures stand side by side without space between them. */
export function drawCell({ count, index, tiles }: Cell, { gap, width }: Layout, theme: Theme): Drawing & { width: number } {
  const tileWidth = (width - (count - 1) * gap) / count;
  const { body, css, height } =
    tiles.length > 1 && width >= MIN_WIDTH_FOR_COLUMNS
      ? drawColumns(tiles, theme, tileWidth, gap)
      : drawStack(tiles, theme, tileWidth, gap);
  const offset = (index * gap) / count;
  return { body: offset ? `<g transform="translate(${offset} 0)">${body}</g>` : body, css, height: Math.ceil(height) + gap, width: width / count };
}
