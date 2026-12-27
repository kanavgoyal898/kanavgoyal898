import type { Theme } from "./colors.ts";
import type { Draw, Drawing } from "./components.ts";

/**
 * The page has four columns and every tile spans one, two or all of them, so the gaps line up from top to bottom.
 * Panels hold a lot of text and take two columns. Cards and links are short and take one, or more to fill their row.
 */
export type Tile = { alt: string; draw: Draw; kind: string; size: "card" | "full" | "link" | "panel"; url?: string };
export type Layout = "phone" | "wide";
type Placed = { gap: number; height: number; width: number };
/** One picture: a tile, or several above each other. */
export type Cell = Record<Layout, Placed> & { tiles: Tile[] };

const COLUMNS = 4;
export const GAP = 12;
/** The README column of a profile is 846 pixels wide on a desktop, and 278 on the smallest common phone. */
export const WIDTHS: Record<Layout, number> = { phone: 276, wide: 844 };
// The height of a tile is the same in both themes.
const ANY_THEME: Theme = "light";

const getColumnsWidth = (layout: Layout, count: number, columns: number) => ((WIDTHS[layout] + GAP) / columns) * count - GAP;

function getStackHeight(tiles: Tile[], width: number) {
  return tiles.reduce((sum, tile) => sum + tile.draw(ANY_THEME, width, 0).height + GAP, -GAP);
}

/** Places cells side by side. spans add up to all the columns. */
function toRow(stacks: Tile[][], spans: number[]): Cell[] {
  const isPair = (index: number) => stacks[index][0].size === "link" && spans[index] === 1;
  const measureStack = (index: number, width: number) => Math.ceil(getStackHeight(stacks[index], width));
  const wideWidths = spans.map((span) => getColumnsWidth("wide", span, COLUMNS));
  const wideHeight = Math.max(...stacks.map((_, index) => measureStack(index, wideWidths[index])));
  let pairs = 0;

  return stacks.map((tiles, index) => {
    // On a phone a short link has half of the width and everything else has all of it.
    const phoneWidth = getColumnsWidth("phone", 1, isPair(index) ? 2 : 1);
    const isFirstOfPair = isPair(index) && pairs++ % 2 === 0;
    return {
      phone: { gap: isFirstOfPair ? GAP : 0, height: measureStack(index, phoneWidth), width: phoneWidth },
      tiles,
      wide: { gap: index < stacks.length - 1 ? GAP : 0, height: wideHeight, width: wideWidths[index] },
    };
  });
}

/** Rows of up to four. The first tiles of a shorter row are wider, so it still reaches the edge. */
function toFilledRows(tiles: Tile[]) {
  const SPANS = [[], [4], [2, 2], [2, 1, 1], [1, 1, 1, 1]];
  const rows: Cell[][] = [];
  for (let start = 0; start < tiles.length; ) {
    const left = tiles.length - start;
    // Five tiles are three and two, because a single one would be very wide.
    const count = left === COLUMNS + 1 ? COLUMNS - 1 : Math.min(left, COLUMNS);
    rows.push(toRow(tiles.slice(start, start + count).map((tile) => [tile]), SPANS[count]));
    start += count;
  }
  return rows;
}

/** Puts each panel beside as many of the next ones as come closest to its height. */
function toPanelRows(tiles: Tile[]) {
  const width = getColumnsWidth("wide", 2, COLUMNS);
  const rows: Cell[][] = [];
  for (let start = 0; start < tiles.length; ) {
    const first = tiles[start];
    const firstHeight = getStackHeight([first], width);
    const stack: Tile[] = [];
    for (const tile of tiles.slice(start + 1)) {
      const height = getStackHeight([tile], width);
      // A picture holds one link, so a tile with a link cannot share its picture.
      if (stack.length && (tile.url || stack[0].url || getStackHeight(stack, width) + height / 2 > firstHeight)) {
        break;
      }
      stack.push(tile);
    }
    rows.push(stack.length ? toRow([[first], stack], [2, 2]) : toRow([[first]], [COLUMNS]));
    start += 1 + stack.length;
  }
  return rows;
}

/** Arranges the tiles of each section in rows. Cards that do not fill a row wait and share the last ones. */
export function arrange(sections: Tile[][]): Cell[][] {
  const runs: Tile[][] = [];
  const waiting: Tile[] = [];
  for (const section of sections) {
    const cards = section.filter(({ size }) => size === "card");
    const full = cards.length - (cards.length % COLUMNS);
    waiting.push(...cards.slice(full));
    for (const tile of [...cards.slice(0, full), ...section.filter(({ size }) => size !== "card")]) {
      const run = runs[runs.length - 1];
      if (run && run[0].size === tile.size && tile.size !== "full") {
        run.push(tile);
      } else {
        runs.push([tile]);
      }
    }
  }
  return [...runs, waiting].flatMap((run) => {
    switch (run[0]?.size) {
      case "full":
        return [toRow([run], [COLUMNS])];
      case "panel":
        return toPanelRows(run);
      default:
        return toFilledRows(run);
    }
  });
}

/** The picture of a cell, with the gaps to its right and below it. */
export function drawCell(cell: Cell, layout: Layout, theme: Theme): Drawing & { width: number } {
  const { gap, height, width } = cell[layout];
  const extra = (height - getStackHeight(cell.tiles, width)) / cell.tiles.length;
  const css = new Set<string>();
  let y = 0;
  const bodies = cell.tiles.map((tile) => {
    const drawing = tile.draw(theme, width, tile.draw(ANY_THEME, width, 0).height + extra);
    const body = y ? `<g transform="translate(0 ${y.toFixed(1)})">${drawing.body}</g>` : drawing.body;
    if (drawing.css) {
      css.add(drawing.css);
    }
    y += drawing.height + GAP;
    return body;
  });
  return { body: bodies.join(""), css: [...css].join(""), height: height + GAP, width: width + gap };
}
