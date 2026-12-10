/**
 * Tiny tabular MDP on a grid, shared by the reward-shaping demo (value iteration)
 * and the max-entropy demo (soft value iteration).
 *
 * Conventions
 *  - states are cell indices s = y * w + x (y grows downward on screen)
 *  - actions are moves; walking into a wall or off the grid leaves the state unchanged
 *  - reward is r(s, s') of the transition, as in the page's MDP definition
 *  - the goal is terminal: V(goal) = 0 and no reward accrues after reaching it
 */

export type Vec = [number, number];

export interface Mdp {
  w: number;
  h: number;
  walls: boolean[];
  start: number;
  goal: number;
  actions: readonly Vec[];
  reward: (s: number, next: number) => number;
}

export type Path = { path: number[]; status: 'goal' | 'loop' };

export const GRID_W = 11;
export const GRID_H = 7;

export const MOVES: readonly Vec[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const MOVES_OR_STAY: readonly Vec[] = [[0, 0], ...MOVES];

export const idx = (x: number, y: number): number => y * GRID_W + x;
export const cellX = (s: number): number => s % GRID_W;
export const cellY = (s: number): number => Math.floor(s / GRID_W);

const grid = (blocked: number[]): boolean[] => {
  const walls = new Array<boolean>(GRID_W * GRID_H).fill(false);
  for (const s of blocked) walls[s] = true;
  return walls;
};

// ---------------------------------------------------------------------------
// Demo B: a wall with a lava gap in the middle and a longer open gap at the top.
// ---------------------------------------------------------------------------

export const LAVA = idx(5, 3);
export const COIN = idx(3, 5);

const WALL_B = grid([1, 2, 4, 5, 6].map((y) => idx(5, y)));
const START_B = idx(1, 3);
const GOAL_B = idx(9, 3);

export type RewardKind = 'sparse' | 'dense' | 'hacked';

export const STEP_COST = 0.05;
export const LAVA_PENALTY = 0.2;
export const COIN_BONUS = 0.07;

const rewardB: Record<RewardKind, (s: number, next: number) => number> = {
  sparse: (_s, next) => (next === GOAL_B ? 1 : 0),
  dense: (_s, next) => (next === GOAL_B ? 1 : 0) - STEP_COST - (next === LAVA ? LAVA_PENALTY : 0),
  hacked: (_s, next) =>
    (next === GOAL_B ? 1 : 0) - STEP_COST - (next === LAVA ? LAVA_PENALTY : 0) + (next === COIN ? COIN_BONUS : 0),
};

export function rewardShapingMdp(kind: RewardKind): Mdp {
  return {
    w: GRID_W,
    h: GRID_H,
    walls: WALL_B,
    start: START_B,
    goal: GOAL_B,
    actions: MOVES_OR_STAY,
    reward: rewardB[kind],
  };
}

// ---------------------------------------------------------------------------
// Demo C: a block in the middle, a short wide corridor above and a longer narrow one below.
// ---------------------------------------------------------------------------

const BLOCK: number[] = [];
for (let x = 4; x <= 6; x++) for (let y = 2; y <= 5; y++) BLOCK.push(idx(x, y));
const GOAL_C = idx(9, 3);

export const GOAL_REWARD = 10;
export const STEP_PENALTY = 0.2;

export function twoRouteMdp(): Mdp {
  return {
    w: GRID_W,
    h: GRID_H,
    walls: grid(BLOCK),
    start: idx(1, 3),
    goal: GOAL_C,
    actions: MOVES,
    reward: (_s, next) => (next === GOAL_C ? GOAL_REWARD : 0) - STEP_PENALTY,
  };
}

// ---------------------------------------------------------------------------
// Part 1 of the work: the transition and the three Bellman-style solvers.
// ---------------------------------------------------------------------------

/** Where action `a` takes state `s`. Walls and the grid edge leave you where you are. */
export function nextState(m: Mdp, s: number, a: number): number {
  let x = s % m.w; let y = Math.floor(s / m.w);
  const action = m.actions[a];
  x += action[0]; y += action[1];
  if (x < 0 || x >= m.w || y < 0 || y >= m.h) {
    // Off-the-grid
    return s;
  }
  const sNew = m.w * y + x;
  if (m.walls[sNew]) {
    // Blocked due to wall
    return s;
  }
  return sNew;
}

/**
 * Q[s][a] = r(s, s') + gamma * V(s'), with V(goal) taken as 0 (terminal).
 * Wall cells are never visited, so their rows can be left at 0.
 */
export function qValues(m: Mdp, V: Float64Array, gamma: number): number[][] {
  const nA = m.actions.length;
  const n = m.w * m.h;
  const q = Array.from({ length: n }, () => new Array(nA).fill(0));

  for (let i = 0; i < n; i++) {
    if (m.walls[i]) { continue; } // Wall so skip
    if (m.goal === i) { continue; } // Goal so skip
    for (let j = 0; j < nA; j++) {
      const sN = nextState(m, i, j);
      q[i][j] = m.reward(i, sN) + ((sN === m.goal) ? 0 : gamma * V[sN]);
    }
  }
  return q;
}

/**
 * Hard value iteration: V(s) <- max_a Q(s, a), swept until the largest change in a sweep is
 * below `tol`. Returns V together with the Q table computed from the final V.
 */
export function valueIteration(m: Mdp, gamma: number, tol = 1e-9, maxSweeps = 5000): { V: Float64Array; Q: number[][] } {
  const n = m.w * m.h;
  const V = new Float64Array(n);

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    const Q = qValues(m, V, gamma);
    let maxDiff = 0;

    for (let s = 0; s < n; s++) {
      if (m.walls[s] || s === m.goal) continue;
      const vNew = Math.max(...Q[s]);
      const diff = Math.abs(vNew - V[s]);
      if (diff > maxDiff) maxDiff = diff;
      V[s] = vNew;
    }
    if (maxDiff < tol) break;
  }

  return { V, Q: qValues(m, V, gamma) };
}

/** log(sum_i exp(x_i)), computed without overflowing when the x_i are large. */
export function logSumExp(xs: ArrayLike<number>): number {
  let max = -Infinity;
  for (let i = 0; i < xs.length; i++) {
    if (xs[i] > max) max = xs[i];
  }

  if (!Number.isFinite(max)) return max;

  let sum = 0;
  for (let i = 0; i < xs.length; i++) { sum += Math.exp(xs[i] - max); }

  return max + Math.log(sum);
}

/** Boltzmann policy: pi(a) proportional to exp(q_a / alpha). Sums to 1; must stay finite for tiny alpha. */
export function boltzmann(q: ArrayLike<number>, alpha: number): number[] {
  const n = q.length;
  const pi = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    pi[i] = q[i] / alpha;
  }

  const k = logSumExp(pi);
  for (let i = 0; i < n; i++) { pi[i] = Math.exp(pi[i] - k); }

  return pi;
}

/**
 * Soft value iteration (the MaxEnt counterpart of valueIteration):
 *   V(s) <- alpha * log sum_a exp(Q(s, a) / alpha)
 * Same sweep structure and stopping rule; returns V and the Q table from the final V.
 */
export function softValueIteration(
  m: Mdp,
  gamma: number,
  alpha: number,
  tol = 1e-9,
  maxSweeps = 5000
): { V: Float64Array; Q: number[][] } {
  const n = m.w * m.h;
  const V = new Float64Array(n);

  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    const Q = qValues(m, V, gamma);
    let maxDiff = 0;

    for (let s = 0; s < n; s++) {
      if (m.walls[s] || s === m.goal) continue;
      const vNew = alpha * logSumExp(Q[s].map((q) => q / alpha));
      const diff = Math.abs(vNew - V[s]);
      if (diff > maxDiff) maxDiff = diff;
      V[s] = vNew;
    }
    if (maxDiff < tol) break;
  }

  return { V, Q: qValues(m, V, gamma) };
}

/**
 * Follow the greedy policy from m.start. Break ties towards the first action (strict '>' with a
 * 1e-12 slack). Stop on reaching the goal ('goal'), or after maxSteps / when the agent stands
 * still or revisits a state it has already been in ('loop').
 */
export function greedyPath(m: Mdp, Q: number[][], maxSteps = 60): Path {
  let s = m.start;
  const path: number[] = [s];
  const seen = new Set<number>([s]);

  for (let step = 0; step < maxSteps; step++) {
    if (s === m.goal) return { path, status: 'goal' };

    let bestA = 0; let bestQ = Q[s][0];

    for (let a = 1; a < Q[s].length; a++) {
      if (Q[s][a] > bestQ + 1e-12) { bestQ = Q[s][a]; bestA = a; }
    }

    s = nextState(m, s, bestA);
    path.push(s);

    if (s === m.goal) return { path, status: 'goal' };
    if (seen.has(s)) return { path, status: 'loop' };
  }

  return { path, status: 'loop' };
}

// ---------------------------------------------------------------------------
// Provided: sampling from the soft policy (uses your boltzmann and nextState).
// ---------------------------------------------------------------------------

export function sampleRollout(m: Mdp, Q: number[][], alpha: number, rng: () => number, maxSteps = 40): Path {
  const path = [m.start];
  let s = m.start;
  for (let t = 0; t < maxSteps && s !== m.goal; t++) {
    const probs = boltzmann(Q[s], alpha);
    let u = rng();
    let a = 0;
    while (a < probs.length - 1 && u >= probs[a]) u -= probs[a++];
    s = nextState(m, s, a);
    path.push(s);
  }
  return { path, status: s === m.goal ? 'goal' : 'loop' };
}

/** Distribution over states after t steps of the soft policy, for t = 0..maxSteps (rows). */
export function occupancy(m: Mdp, Q: number[][], alpha: number, maxSteps = 40): Float64Array[] {
  const n = m.w * m.h;
  const rows: Float64Array[] = [];
  let p = new Float64Array(n);
  p[m.start] = 1;
  rows.push(p);
  for (let t = 0; t < maxSteps; t++) {
    const next = new Float64Array(n);
    for (let s = 0; s < n; s++) {
      if (p[s] === 0) continue;
      if (s === m.goal) {
        next[s] += p[s];
        continue;
      }
      const probs = boltzmann(Q[s], alpha);
      for (let a = 0; a < probs.length; a++) next[nextState(m, s, a)] += p[s] * probs[a];
    }
    rows.push(next);
    p = next;
  }
  return rows;
}
