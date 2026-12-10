// Run: node --experimental-strip-types src/components/demos/gridView.check.mjs
import { BOTTOM_ROWS, CELL, CROSS_X, TOP_ROWS, arrowEnd, cellCenter, corridorShare, effectiveHorizon, intensity, pathPoints, visitCounts } from './gridView.ts';
import { GRID_W, MOVES, MOVES_OR_STAY, idx, occupancy, softValueIteration, twoRouteMdp } from './gridMdp.ts';

const near = (a, b, tol = 1e-9) => Math.abs(a - b) < tol;
let failures = 0;
const check = (name, fn) => {
  let ok = false;
  try { ok = fn(); } catch { ok = false; }
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
  if (!ok) failures++;
};

check('effectiveHorizon: 1 / (1 - gamma)', () => near(effectiveHorizon(0.5), 2) && near(effectiveHorizon(0.99), 100));

check('intensity: 0 at lo, 1 at hi, linear in between', () => near(intensity(2, 2, 6), 0) && near(intensity(6, 2, 6), 1) && near(intensity(3, 2, 6), 0.25));
check('intensity: clamps outside the range', () => intensity(-5, 0, 1) === 0 && intensity(9, 0, 1) === 1);
check('intensity: empty range gives 0, not NaN', () => intensity(3, 3, 3) === 0 && intensity(4, 5, 5) === 0);

check('cellCenter: (0, 0) is half a cell in; row-major', () => {
  const [x0, y0] = cellCenter(0);
  const [x1, y1] = cellCenter(idx(3, 2));
  return near(x0, CELL / 2) && near(y0, CELL / 2) && near(x1, 3.5 * CELL) && near(y1, 2.5 * CELL);
});
check('cellCenter: respects a custom width', () => {
  const [x, y] = cellCenter(7, 10, 4); // 7 = (x 3, y 1) on a 4-wide grid
  return near(x, 35) && near(y, 15);
});

check('pathPoints: space-separated x,y pairs with one decimal', () => {
  return pathPoints([0, 1, GRID_W + 1], 10) === '5.0,5.0 15.0,5.0 15.0,15.0';
});
check('pathPoints: empty path gives an empty string', () => pathPoints([]) === '');

check('arrowEnd: points along the action, length proportional to the probability', () => {
  const [cx, cy] = cellCenter(idx(2, 2));
  const [ex, ey] = arrowEnd(idx(2, 2), 0, 1); // MOVES[0] = +x
  const [hx, hy] = arrowEnd(idx(2, 2), 2, 0.5); // MOVES[2] = +y (down on screen)
  return near(ex - cx, 0.45 * CELL) && near(ey, cy) && near(hx, cx) && near(hy - cy, 0.225 * CELL);
});
check('arrowEnd: zero probability collapses to the centre; stay action has no direction', () => {
  const c = cellCenter(idx(2, 2));
  const [zx, zy] = arrowEnd(idx(2, 2), 1, 0);
  const [sx, sy] = arrowEnd(idx(2, 2), 0, 1, MOVES_OR_STAY);
  return near(zx, c[0]) && near(zy, c[1]) && near(sx, c[0]) && near(sy, c[1]);
});

check('visitCounts: element-wise sum of the rows', () => {
  const v = visitCounts([Float64Array.of(1, 0, 2), Float64Array.of(0, 1, 2), Float64Array.of(0, 1, 0)]);
  return v.length === 3 && near(v[0], 1) && near(v[1], 2) && near(v[2], 4);
});

check('corridorShare: top / (top + bottom) over the crossing column', () => {
  const v = new Float64Array(77);
  for (const y of TOP_ROWS) v[idx(CROSS_X, y)] = 1.5;
  for (const y of BOTTOM_ROWS) v[idx(CROSS_X, y)] = 1;
  return near(corridorShare(v), 3 / 4);
});
check('corridorShare: ignores other columns and returns 0.5 when nothing crosses', () => {
  const v = new Float64Array(77);
  v[idx(2, 0)] = 5;
  return near(corridorShare(v), 0.5);
});

check('integration: low alpha goes (almost) entirely over the top; mid alpha uses both corridors', () => {
  const m = twoRouteMdp();
  const share = (alpha) => {
    const { Q } = softValueIteration(m, 0.95, alpha);
    return corridorShare(visitCounts(occupancy(m, Q, alpha, 40)));
  };
  const low = share(0.05), mid = share(0.4);
  return low > 0.99 && mid < 0.9 && mid > 0.4;
});

process.exit(failures ? 1 : 0);
