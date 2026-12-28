import type { Theme } from "./colors.ts";
import type { Draw, Drawing } from "./components.ts";

/**
 * Panels share one picture, because side by side on a desktop they are below each other on a phone. Links are small.
 * Banners and full tiles have a row of their own: a banner below the panels, a full tile between the links.
 */
export type Tile = { alt: string; draw: Draw; kind: string; size: "banner" | "full" | "link" | "panel"; url?: string };
/** One picture. It spans some columns of its row, so its size can be a percentage of the page. */
export type Cell = { columns: number; row: Cell[]; span: number; start: number; tiles: Tile[] };
type Layout = { gap: number; maxWindow?: number; width: number };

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

/** Places tiles side by side. The spans add up to all columns. */
function toRow(stacks: Tile[][], spans: number[]) {
  const columns = spans.reduce((sum, span) => sum + span, 0);
  const row: Cell[] = [];
  let start = 0;
  stacks.forEach((tiles, index) => {
    row.push({ columns, row, span: spans[index], start, tiles });
    start += spans[index];
  });
  return row;
}

// The last links are wider when there are fewer than four, so the gaps of all rows are on the same four columns.
const SPANS = [[], [4], [2, 2], [1, 1, 2], [1, 1, 1, 1]];

/** Rows of up to four links, without a single one at the end of several. */
function toLinkRows(tiles: Tile[]) {
  const rows: Cell[][] = [];
  for (let start = 0; start < tiles.length; ) {
    const left = tiles.length - start;
    const count = left === LINKS_PER_ROW + 1 ? LINKS_PER_ROW - 1 : Math.min(left, LINKS_PER_ROW);
    rows.push(toRow(tiles.slice(start, start + count).map((tile) => [tile]), SPANS[count]));
    start += count;
  }
  return rows;
}

/** Panels and banners come first and the full tiles stand between two groups of links, which gives the page its rhythm. */
export function arrange(tiles: Tile[]): Cell[][] {
  const pick = (size: Tile["size"]) => tiles.filter((tile) => tile.size === size);
  const panels = pick("panel");
  const links = toLinkRows(pick("link"));
  const toRows = (size: Tile["size"]) => pick(size).map((tile) => toRow([[tile]], [1]));
  return [...(panels.length ? [toRow([panels], [1])] : []), ...toRows("banner"), ...links.slice(0, 1), ...toRows("full"), ...links.slice(1)];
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

function drawTiles({ columns, span, tiles }: Cell, { gap, width }: Layout, theme: Theme, minHeight = 0) {
  const tileWidth = ((width + gap) / columns) * span - gap;
  return tiles.length > 1 && width >= MIN_WIDTH_FOR_COLUMNS
    ? drawColumns(tiles, theme, tileWidth, gap)
    : drawStack(tiles, theme, tileWidth, gap, minHeight);
}

/** The picture of a cell. It holds its part of the gaps, so pictures stand side by side without space between them. */
export function drawCell(cell: Cell, layout: Layout, theme: Theme): Drawing & { width: number } {
  const { columns, row, span, start } = cell;
  const { gap, width } = layout;
  const rowHeight = Math.ceil(Math.max(...row.map((other) => drawTiles(other, layout, ANY_THEME).height)));
  const { body, css } = drawTiles(cell, layout, theme, rowHeight);
  const offset = (start * gap) / columns;
  return { body: offset ? `<g transform="translate(${offset} 0)">${body}</g>` : body, css, height: rowHeight + gap, width: (width / columns) * span };
}
