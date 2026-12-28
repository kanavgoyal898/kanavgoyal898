const MAX_BUILDING_HEIGHT = 80;

const MIN_BUILDING_HEIGHT = 5;
// Screen offset of one step along each ground axis. Weeks run right, days run toward the viewer.
// Flatter than on the portfolio, so the skyline fills its tile.
const WEEK_STEP = { x: 10, y: 2 };
const DAY_STEP = { x: -6, y: 5 };
const BUILDING_INSET = 0.1;
const MARKER_DAY_OFFSET = 0.9;
const PADDING = { bottom: 14, left: 11, right: 2, top: 2 };

type SkylineBuilding = {
  left: string;
  right: string;
  roofY: number;
  top: string;
};

function getBuildingHeight(count: number, maxCount: number) {
  if (count === 0) {
    return 0;
  }

  // Square root keeps small days visible next to a very busy one.
  return MIN_BUILDING_HEIGHT + (MAX_BUILDING_HEIGHT - MIN_BUILDING_HEIGHT) * Math.sqrt(count / maxCount);
}

export function getSkyline(counts: number[], daysPerWeek: number, maxCount: number) {
  const columns = Math.ceil(counts.length / daysPerWeek);
  const origin = {
    x: PADDING.left - daysPerWeek * DAY_STEP.x,
    y: PADDING.top + MAX_BUILDING_HEIGHT,
  };

  function project(week: number, day: number, height = 0) {
    return {
      x: origin.x + week * WEEK_STEP.x + day * DAY_STEP.x,
      y: origin.y + week * WEEK_STEP.y + day * DAY_STEP.y - height,
    };
  }

  function toFace(corners: [number, number, number][]) {
    return corners
      .map(([week, day, height]) => project(week, day, height))
      .map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(" ");
  }

  // Weeks then days is back to front, so nearer buildings are drawn over the ones behind them.
  const buildings = counts.map((count, index): SkylineBuilding => {
    const height = getBuildingHeight(count, maxCount);
    const week = Math.floor(index / daysPerWeek) + BUILDING_INSET;
    const day = (index % daysPerWeek) + BUILDING_INSET;
    const nextWeek = week + 1 - 2 * BUILDING_INSET;
    const nextDay = day + 1 - 2 * BUILDING_INSET;

    return {
      left: toFace([
        [week, nextDay, height],
        [nextWeek, nextDay, height],
        [nextWeek, nextDay, 0],
        [week, nextDay, 0],
      ]),
      right: toFace([
        [nextWeek, day, height],
        [nextWeek, nextDay, height],
        [nextWeek, nextDay, 0],
        [nextWeek, day, 0],
      ]),
      roofY: project(week, day, height).y,
      top: toFace([
        [week, day, height],
        [nextWeek, day, height],
        [nextWeek, nextDay, height],
        [week, nextDay, height],
      ]),
    };
  });

  return {
    buildings,
    getMarkerPosition: (week: number) => project(week + 0.5, daysPerWeek + MARKER_DAY_OFFSET),
    height: project(columns, daysPerWeek).y + PADDING.bottom,
    // The tallest building may stand near the front, so the drawing starts at the highest roof.
    top: Math.min(...buildings.map(({ roofY }) => roofY)) - PADDING.top,
    width: project(columns, 0).x + PADDING.right,
  };
}
