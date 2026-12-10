/**
 * Geometry and summary maths for drawing a grid MDP, shared by RewardShapingDemo and
 * MaxEntTemperatureDemo. Pure functions only, so they can be checked from Node.
 *
 * Pixel frame: cell (x, y) occupies [x * cell, (x + 1) * cell] x [y * cell, (y + 1) * cell],
 * y growing downward, matching the SVG.
 */

import { GRID_W, MOVES, type Vec } from './gridMdp.ts';
import { clamp } from './kinematics.ts';

/** Edge length of one grid cell in SVG units. */
export const CELL = 48;

/** Columns/rows of the block's middle column used to measure which corridor was taken (Demo C). */
export const CROSS_X = 5;
export const TOP_ROWS: readonly number[] = [0, 1];
export const BOTTOM_ROWS: readonly number[] = [6];

/** Effective planning horizon of a discount factor, 1 / (1 - gamma). */
export function effectiveHorizon(gamma: number): number {
  return 1 / (1 - gamma);
}

/** Maps a value into [0, 1] for a heatmap: 0 at `lo`, 1 at `hi`, clamped; 0 if the range is empty. */
export function intensity(v: number, lo: number, hi: number): number {
  if (hi <= lo) return 0;
  return clamp((v - lo) / (hi - lo), 0, 1);
}

/** Centre of cell `s` in SVG units. */
export function cellCenter(s: number, cell = CELL, w = GRID_W): Vec {
  const x = (s % w + 0.5) * cell;
  const y = (Math.floor(s / w) + 0.5) * cell;
  return [x, y];
}

/** SVG `points` attribute ("x,y x,y ...") of the polyline through the centres of the visited cells. */
export function pathPoints(path: number[], cell = CELL, w = GRID_W): string {
  return path
    .map((s) => {
      const [x, y] = cellCenter(s, cell, w);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/**
 * Where the arrow for action `a` from cell `s` ends: it starts at the cell centre, points along
 * actions[a], and its length is prob * 0.45 * cell (so a certain action just fits in the cell).
 * The stay action [0, 0] has no direction: return the centre.
 */
export function arrowEnd(s: number, a: number, prob: number, actions: readonly Vec[] = MOVES, cell = CELL, w = GRID_W): Vec {
  const center = cellCenter(s, cell, w);
  const addX = actions[a][0] * prob * 0.45 * cell;
  const addY = actions[a][1] * prob * 0.45 * cell;
  return [center[0] + addX, center[1] + addY];
}

/** Element-wise sum of the occupancy rows: the expected number of visits to each state. */
export function visitCounts(rows: Float64Array[]): Float64Array {
  if (rows.length === 0) return new Float64Array(0);
  const n = rows[0].length;
  const ans = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < rows.length; j++) ans[i] += rows[j][i];
  }
  return ans;
}

/**
 * Fraction of the crossings of the block's middle column (x = CROSS_X) that happen in the top
 * corridor (rows TOP_ROWS) rather than the bottom one (BOTTOM_ROWS), from expected visit counts.
 * Returns 0.5 when the column was never reached.
 */
export function corridorShare(visits: Float64Array, w = GRID_W): number {
  let top = 0;
  for (const y of TOP_ROWS) top += visits[y * w + CROSS_X];

  let bottom = 0;
  for (const y of BOTTOM_ROWS) bottom += visits[y * w + CROSS_X];

  const total = top + bottom;
  return total === 0 ? 0.5 : top / total;
}
