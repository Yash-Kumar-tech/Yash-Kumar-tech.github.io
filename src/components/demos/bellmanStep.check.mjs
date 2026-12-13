// Run: node --experimental-strip-types src/components/demos/bellmanStep.check.mjs
import {
  DEFAULT_GAMMA, MAX_SWEEPS, activeStates, backupState, bellmanResidual, distancesToGoal, initialValues, stepperMdp,
  sweep, sweepsToConverge,
} from './bellmanStep.ts';
import { MOVES_OR_STAY, idx, valueIteration } from './gridMdp.ts';

const near = (a, b, tol = 1e-9) => Math.abs(a - b) < tol;
let failures = 0;
const check = (name, fn) => {
  let ok = false;
  try { ok = fn(); } catch { ok = false; }
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
  if (!ok) failures++;
};

const m = stepperMdp();
const g = DEFAULT_GAMMA;
const dist = distancesToGoal(m);
const maxDist = Math.max(...dist.filter(Number.isFinite));
const STAY = 0, RIGHT = 1; // MOVES_OR_STAY order: stay, right, left, down, up
const nearG = idx(8, 3); // one step left of the goal at (9, 3)
const run = (mode, k) => {
  let V = initialValues(m);
  for (let i = 0; i < k; i++) V = sweep(m, V, g, mode).V;
  return V;
};

// --- provided pieces (sanity) -----------------------------------------------
check('world: the goal is at distance 0 and the start is reachable', () => dist[m.goal] === 0 && Number.isFinite(dist[m.start]));
check('world: activeStates excludes walls and the goal', () => {
  const a = activeStates(m);
  return !a.includes(m.goal) && a.every((s) => !m.walls[s]) && a.length === m.walls.filter((w) => !w).length - 1;
});

// --- backupState -------------------------------------------------------------
check('backupState: next to the goal, stepping in is worth the full reward (terminal, no bootstrap)', () => {
  const b = backupState(m, initialValues(m), nearG, g);
  return b.q.length === MOVES_OR_STAY.length && near(b.q[RIGHT], 1) && near(b.best, 1) && b.bestAction === RIGHT;
});
check('backupState: Q = r + gamma V(next) for every action', () => {
  const V = initialValues(m);
  V[idx(7, 3)] = 0.5; V[nearG] = 0.25;
  const b = backupState(m, V, nearG, g);
  // actions: stay -> V(nearG); right -> goal (reward 1); left -> (7,3); down/up -> (8,4)/(8,2) = 0
  return near(b.q[STAY], g * 0.25) && near(b.q[RIGHT], 1) && near(b.q[2], g * 0.5) && near(b.q[3], 0) && near(b.q[4], 0);
});
check('backupState: far from the goal with V = 0 everywhere is 0, first action wins the tie', () => {
  const b = backupState(m, initialValues(m), idx(0, 0), g);
  return near(b.best, 0) && b.bestAction === 0;
});
check('backupState: a wall bump leaves you in place (uses the cell\'s own value)', () => {
  const V = initialValues(m);
  const s = idx(4, 3); // next to the wall column at x = 5 only for rows != 3, use (4, 1): right is a wall
  const w = idx(4, 1);
  V[w] = 0.8;
  const b = backupState(m, V, w, g);
  return near(b.q[RIGHT], g * 0.8) && s >= 0;
});
check('backupState: does not modify V', () => {
  const V = initialValues(m); V[nearG] = 0.3;
  const copy = V.slice();
  backupState(m, V, nearG, g);
  return V.every((v, i) => v === copy[i]);
});

// --- sweep -------------------------------------------------------------------
check('sweep (sync): from zeros, only the cells next to the goal become nonzero after one sweep', () => {
  const V = sweep(m, initialValues(m), g, 'sync').V;
  let ok = true;
  V.forEach((v, s) => { if ((dist[s] === 1) !== (v !== 0)) ok = false; });
  return ok && near(V[nearG], 1);
});
check('sweep (sync): after k sweeps a cell at distance d has value gamma^(d-1) if d <= k, else 0', () => {
  const k = 4;
  const V = run('sync', k);
  return V.every((v, s) => m.walls[s] || s === m.goal || near(v, dist[s] <= k ? g ** (dist[s] - 1) : 0));
});
check('sweep: never modifies its input and returns a new array', () => {
  for (const mode of ['sync', 'inplace']) {
    const V = run('sync', 2); const copy = V.slice();
    const out = sweep(m, V, g, mode).V;
    if (out === V || !V.every((v, i) => v === copy[i])) return false;
  }
  return true;
});
check('sweep: the residual is the largest change; 1 on the first sweep, 0 once converged', () => {
  const first = sweep(m, initialValues(m), g, 'sync').residual;
  const done = run('sync', maxDist + 2);
  return near(first, 1) && near(sweep(m, done, g, 'sync').residual, 0);
});
check('sweep: walls and the goal keep value 0', () => {
  for (const mode of ['sync', 'inplace']) {
    const V = run(mode, 6);
    if (!V.every((v, s) => !(m.walls[s] || s === m.goal) || v === 0)) return false;
  }
  return true;
});
check('sweep (inplace): the first sweep already moves the front further than sync does', () => {
  const nz = (V) => V.filter((v) => v !== 0).length;
  return nz(run('inplace', 1)) > nz(run('sync', 1));
});
check('sweep (inplace): sees updates made earlier in the same sweep (visiting G\'s side first)', () => {
  // (8, 3) is backed up before (7, 3) in reverse order, so (7, 3) already sees it: gamma, not 0
  const a = run('inplace', 1), b = run('sync', 1);
  return near(a[idx(7, 3)], g) && near(b[idx(7, 3)], 0) && near(a[idx(4, 3)], g ** 4);
});
check('sweep: both modes converge to the value iteration solution', () => {
  const { V: star } = valueIteration(m, g);
  for (const mode of ['sync', 'inplace']) {
    const V = run(mode, 60);
    if (!V.every((v, s) => near(v, star[s], 1e-6))) return false;
  }
  return true;
});

// --- bellmanResidual ---------------------------------------------------------
check('bellmanResidual: 1 at V = 0, ~0 at V*', () => {
  const { V: star } = valueIteration(m, g);
  return near(bellmanResidual(m, initialValues(m), g), 1) && bellmanResidual(m, star, g) < 1e-8;
});
check('bellmanResidual: equals the residual of a sync sweep', () => {
  const V = run('sync', 3);
  return near(bellmanResidual(m, V, g), sweep(m, V, g, 'sync').residual);
});

// --- sweepsToConverge --------------------------------------------------------
check('sweepsToConverge (sync): needs the longest distance in sweeps, plus the one that detects convergence', () =>
  sweepsToConverge(m, g, 'sync') === maxDist + 1);
check('sweepsToConverge: inplace is never slower than sync here, and is faster', () => {
  const a = sweepsToConverge(m, g, 'inplace'), b = sweepsToConverge(m, g, 'sync');
  return a <= b && a < b;
});
check('sweepsToConverge: gives up at maxSweeps', () => sweepsToConverge(m, g, 'sync', -1, 7) === 7 && MAX_SWEEPS > 7);

if (failures) { console.log(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nall checks passed');
