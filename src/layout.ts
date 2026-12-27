import type { Theme } from "./colors.ts";
import type { Draw, Drawing } from "./components.ts";

/**
 * A panel holds a lot of text and may stand beside a stack of shorter panels. Cards are short and share rows of two or
 * three. Links are tiny and share one row. A full tile has a row of its own.
 */
export type Tile = { alt: string; draw: Draw; kind: string; size: "card" | "full" | "link" | "panel"; url?: string };
/** One picture: a tile, or several above each other. */
export type Cell = { height: number; tiles: Tile[]; width: number };

export const PAGE_WIDTH = 840;
const HALF = PAGE_WIDTH / 2;
// The height of a tile is the same in both themes.
const ANY_THEME: Theme = "light";

const getHeight = (tile: Tile, width: number) => tile.draw(ANY_THEME, width, 0).height;

function toRow(tiles: Tile[]): Cell[] {
  const width = tiles[0].size === "full" ? PAGE_WIDTH : Math.min(HALF, Math.floor(PAGE_WIDTH / tiles.length));
  const height = Math.max(...tiles.map((tile) => getHeight(tile, width)));
  return tiles.map((tile) => ({ height, tiles: [tile], width }));
}

/** Rows of two, and one of three when the count is odd, so no card is left alone. */
function toCardRows(tiles: Tile[]) {
  const rows: Cell[][] = [];
  for (let start = 0; start < tiles.length; ) {
    const left = tiles.length - start;
    const size = left === 3 ? 3 : 2;
    rows.push(toRow(tiles.slice(start, start + size)));
    start += size;
  }
  return rows;
}

/** Puts each panel beside as many of the next ones as come closest to its height. */
function toPanelRows(tiles: Tile[]) {
  const rows: Cell[][] = [];
  for (let start = 0; start < tiles.length; ) {
    const first = tiles[start];
    const firstHeight = getHeight(first, HALF);
    const stack: Tile[] = [];
    let stackHeight = 0;
    for (const tile of tiles.slice(start + 1)) {
      const height = getHeight(tile, HALF);
      // A picture holds one link, so a tile with a link cannot share its picture.
      if (stack.length && (tile.url || stack[0].url || stackHeight + height / 2 > firstHeight)) {
        break;
      }
      stack.push(tile);
      stackHeight += height;
    }
    const height = Math.max(firstHeight, stackHeight);
    rows.push([{ height, tiles: [first], width: HALF }, ...(stack.length ? [{ height, tiles: stack, width: HALF }] : [])]);
    start += 1 + stack.length;
  }
  return rows;
}

/** Arranges tiles in rows and keeps their order. */
export function arrange(tiles: Tile[]): Cell[][] {
  const runs: Tile[][] = [];
  for (const tile of tiles) {
    const run = runs[runs.length - 1];
    if (run && run[0].size === tile.size && tile.size !== "full") {
      run.push(tile);
    } else {
      runs.push([tile]);
    }
  }
  return runs.flatMap((run) => {
    switch (run[0].size) {
      case "card":
        return toCardRows(run);
      case "panel":
        return toPanelRows(run);
      default:
        return [toRow(run)];
    }
  });
}

export function drawCell({ height, tiles, width }: Cell, theme: Theme): Drawing {
  const extra = (height - tiles.reduce((sum, tile) => sum + getHeight(tile, width), 0)) / tiles.length;
  const css = new Set<string>();
  let y = 0;
  const bodies = tiles.map((tile) => {
    const drawing = tile.draw(theme, width, getHeight(tile, width) + extra);
    const body = y ? `<g transform="translate(0 ${y.toFixed(1)})">${drawing.body}</g>` : drawing.body;
    if (drawing.css) {
      css.add(drawing.css);
    }
    y += drawing.height;
    return body;
  });
  return { body: bodies.join(""), css: [...css].join(""), height };
}
