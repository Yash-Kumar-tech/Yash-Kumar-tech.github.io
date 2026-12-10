// Run: node --experimental-strip-types src/components/demos/gridMdp.check.mjs
import {
  COIN, GOAL_REWARD, GRID_W, LAVA, STEP_PENALTY, boltzmann, greedyPath, idx, logSumExp, nextState, occupancy, qValues,
  rewardShapingMdp, sampleRollout, softValueIteration, twoRouteMdp, valueIteration,
} from './gridMdp.ts';

const near = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;
let failures = 0;
const check = (name, fn) => {
  let ok = false;
  try { ok = fn(); } catch { ok = false; }
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
  if (!ok) failures++;
};

const mulberry32 = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const B = (kind) => rewardShapingMdp(kind);
const solveB = (kind, gamma) => {
  const m = B(kind);
  const { V, Q } = valueIteration(m, gamma);
  return { m, V, Q, ...greedyPath(m, Q) };
};

// --- transitions -----------------------------------------------------------
check('nextState: moves in each direction (MOVES order: +x, -x, +y, -y)', () => {
  const m = twoRouteMdp();
  const s = idx(1, 1);
  return nextState(m, s, 0) === idx(2, 1) && nextState(m, s, 1) === idx(0, 1) && nextState(m, s, 2) === idx(1, 2) && nextState(m, s, 3) === idx(1, 0);
});
check('nextState: the grid edge and walls leave the state unchanged', () => {
  const m = twoRouteMdp();
  return nextState(m, idx(0, 0), 1) === idx(0, 0) && nextState(m, idx(0, 0), 3) === idx(0, 0) && nextState(m, idx(3, 3), 0) === idx(3, 3);
});
check('nextState: stay action (reward-shaping grid) is the identity', () => {
  const m = B('dense');
  return nextState(m, idx(2, 2), 0) === idx(2, 2) && nextState(m, idx(2, 2), 1) === idx(3, 2);
});

// --- Q from V --------------------------------------------------------------
check('qValues: Q = r + gamma V(next), goal contributes only its reward', () => {
  const m = B('sparse');
  const V = new Float64Array(m.w * m.h).fill(0.5);
  const Q = qValues(m, V, 0.9);
  const s = idx(8, 3);
  const toGoal = m.actions.findIndex((_, a) => nextState(m, s, a) === m.goal);
  const sideways = m.actions.findIndex((_, a) => nextState(m, s, a) === idx(8, 2));
  return near(Q[s][toGoal], 1) && near(Q[s][sideways], 0.9 * 0.5);
});

// --- hard value iteration --------------------------------------------------
check('valueIteration: V(goal) = 0 and sparse V(start) = gamma^7 (8 steps through the lava gap)', () => {
  const { m, V } = solveB('sparse', 0.9);
  return V[m.goal] === 0 && near(V[m.start], 0.9 ** 7, 1e-8);
});
check('valueIteration: V satisfies the Bellman optimality equation', () => {
  const m = B('dense');
  const { V, Q } = valueIteration(m, 0.9);
  for (let s = 0; s < m.w * m.h; s++) {
    if (m.walls[s] || s === m.goal) continue;
    if (!near(V[s], Math.max(...Q[s]), 1e-7)) return false;
  }
  return true;
});
check('valueIteration: larger gamma gives larger V(start) under sparse reward', () => {
  return solveB('sparse', 0.5).V[B('sparse').start] < solveB('sparse', 0.99).V[B('sparse').start];
});

// --- reward presets: what the demo is supposed to show ----------------------
check('sparse reward ignores the lava and takes the 8-step shortcut', () => {
  const r = solveB('sparse', 0.95);
  return r.status === 'goal' && r.path.length - 1 === 8 && r.path.includes(LAVA);
});
check('dense reward, high gamma: pays the lava penalty for the shortcut', () => {
  const r = solveB('dense', 0.95);
  return r.status === 'goal' && r.path.length - 1 === 8 && r.path.includes(LAVA);
});
check('dense reward, low gamma: takes the 14-step detour and avoids the lava', () => {
  const r = solveB('dense', 0.5);
  return r.status === 'goal' && r.path.length - 1 === 14 && !r.path.includes(LAVA);
});
check('hacked reward: the agent farms the coin and never reaches the goal, at every gamma', () => {
  return [0.5, 0.8, 0.95, 0.99].every((g) => {
    const r = solveB('hacked', g);
    return r.status === 'loop' && r.path.includes(COIN);
  });
});
check('hacked reward: the hack is worth more the larger gamma is', () => {
  const m = B('hacked');
  return solveB('hacked', 0.99).V[m.start] > solveB('hacked', 0.9).V[m.start] + 1;
});

// --- numerics --------------------------------------------------------------
check('logSumExp: equals max + log n for equal inputs and survives huge values', () => {
  return near(logSumExp([2, 2, 2, 2]), 2 + Math.log(4)) && Number.isFinite(logSumExp([1000, 1001, 999])) && near(logSumExp([1000, 1000]), 1000 + Math.log(2));
});
check('boltzmann: sums to 1, orders by Q, and is finite for tiny alpha', () => {
  const p = boltzmann([1, 2, 3], 1);
  const tiny = boltzmann([9.8, 10, 9.9], 0.01);
  return near(p.reduce((a, b) => a + b, 0), 1) && p[2] > p[1] && p[1] > p[0] && tiny.every(Number.isFinite) && tiny[1] > 0.99;
});
check('boltzmann: large alpha tends to uniform', () => {
  return boltzmann([0, 1, 2, 3], 1e4).every((x) => near(x, 0.25, 1e-3));
});

// --- soft value iteration --------------------------------------------------
check('softValueIteration: small alpha approaches the hard values', () => {
  const m = twoRouteMdp();
  const hard = valueIteration(m, 0.95).V[m.start];
  const soft = softValueIteration(m, 0.95, 0.02).V[m.start];
  return Math.abs(soft - hard) < 0.2;
});
check('softValueIteration: soft V is never below hard V (entropy bonus is nonnegative here)', () => {
  const m = twoRouteMdp();
  const hard = valueIteration(m, 0.95).V;
  const soft = softValueIteration(m, 0.95, 0.5).V;
  return soft.every((v, s) => v >= hard[s] - 1e-9);
});
check('softValueIteration: satisfies the soft Bellman equation', () => {
  const m = twoRouteMdp();
  const alpha = 0.4;
  const { V, Q } = softValueIteration(m, 0.95, alpha);
  for (let s = 0; s < m.w * m.h; s++) {
    if (m.walls[s] || s === m.goal) continue;
    if (!near(V[s], alpha * logSumExp(Q[s].map((q) => q / alpha)), 1e-7)) return false;
  }
  return true;
});

// --- behaviour of the soft policy (what Demo C shows) ------------------------
const routeShares = (alpha) => {
  const m = twoRouteMdp();
  const { Q } = softValueIteration(m, 0.95, alpha);
  const occ = occupancy(m, Q, alpha, 40);
  let reached = 0, top = 0, bottom = 0;
  for (const row of occ) {
    for (let x = 4; x <= 6; x++) {
      top += row[idx(x, 0)] + row[idx(x, 1)];
      bottom += row[idx(x, 6)];
    }
  }
  reached = occ[occ.length - 1][m.goal];
  return { reached, topShare: top / (top + bottom || 1) };
};
check('low alpha: essentially deterministic, goes over the top and reaches the goal', () => {
  const r = routeShares(0.05);
  return r.reached > 0.99 && r.topShare > 0.99;
});
check('moderate alpha: both corridors are used (bottom route gets real probability)', () => {
  const r = routeShares(0.4);
  return r.topShare < 0.8 && r.topShare > 0.5 && r.reached > 0.2 && r.reached < 0.9;
});
check('high alpha: rarely reaches the goal within 40 steps (near-random wandering)', () => routeShares(2).reached < 0.05);
check('occupancy: each row is a probability distribution', () => {
  const m = twoRouteMdp();
  const { Q } = softValueIteration(m, 0.95, 0.4);
  return occupancy(m, Q, 0.4, 20).every((row) => near(row.reduce((a, b) => a + b, 0), 1, 1e-9));
});
check('sampleRollout: reaches the goal at low alpha and is seeded-deterministic', () => {
  const m = twoRouteMdp();
  const { Q } = softValueIteration(m, 0.95, 0.05);
  const a = sampleRollout(m, Q, 0.05, mulberry32(7));
  const b = sampleRollout(m, Q, 0.05, mulberry32(7));
  return a.status === 'goal' && a.path.join() === b.path.join() && a.path.length - 1 === 12;
});
check('constants sanity: step penalty and goal reward as designed', () => GOAL_REWARD === 10 && STEP_PENALTY === 0.2 && GRID_W === 11);

process.exit(failures ? 1 : 0);
