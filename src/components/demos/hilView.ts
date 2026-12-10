/**
 * Pure helpers for HilSerlToyDemo: turning a pointer position into a steering action, and
 * the geometry of the success-rate sparkline. No DOM, so they can be checked from Node.
 */

import { MOVES, cellX, cellY } from './gridMdp.ts';

/**
 * The action (index into MOVES) that moves cell `from` towards cell `to`: along the axis with the
 * larger distance (ties go to the horizontal axis). null when they are the same cell.
 */
export function actionToward(from: number, to: number): number | null {
  const dx = cellX(to) - cellX(from);
  const dy = cellY(to) - cellY(from);
  if (dx === 0 && dy === 0) return null;
  const want: [number, number] = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  return MOVES.findIndex((m) => m[0] === want[0] && m[1] === want[1]);
}

/** Cell under a pointer: (px, py) in SVG units, or null outside the w x h board. */
export function cellAt(px: number, py: number, cell: number, w: number, h: number): number | null {
  const x = Math.floor(px / cell);
  const y = Math.floor(py / cell);
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  return y * w + x;
}

/** SVG `points` for values in [0, 1] drawn left to right in a width x height box (y up). */
export function sparkPoints(values: number[], width: number, height: number): string {
  if (values.length === 0) return '';
  const n = values.length;
  return values
    .map((v, i) => {
      const x = n === 1 ? width : (i / (n - 1)) * width;
      const y = height - Math.min(1, Math.max(0, v)) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}
