/**
 * Bellman backups, one step at a time (03-robot-rl.mdx, section 3.1).
 *
 * Value iteration on the sparse-reward grid from RewardShapingDemo: +1 for entering G, nothing
 * else, G is terminal. A backup replaces V(s) by max_a [ r(s, s') + gamma * V(s') ]. The demo
 * lets you apply one backup to a clicked cell, or a whole sweep over every cell, and compares
 * two ways of sweeping:
 *   sync    - every cell is backed up from the OLD values (the new V is built on the side)
 *   inplace - cells are backed up from the LAST index to the first (bottom-right to top-left, i.e.
 *             G's side first) and each backup sees the values already updated in this sweep
 *             (Gauss-Seidel)
 * Both converge to the same V*; they differ in how fast the value front moves.
 */

import { type Mdp, nextState, rewardShapingMdp } from './gridMdp.ts';

export type SweepMode = 'sync' | 'inplace';

export interface Backup {
  /** Q(s, a) = r(s, s') + gamma * V(s') for every action, with V(goal) = 0 (terminal). */
  q: number[];
  /** max_a Q(s, a), the new value of the cell. */
  best: number;
  /** An action achieving it (the first one on ties). */
  bestAction: number;
}

export const DEFAULT_GAMMA = 0.9;
export const TOLERANCE = 1e-4; // a sweep that changes no value by more than this counts as converged
export const MAX_SWEEPS = 500;

/** The sparse-reward board: wall with a gap, S on the left, G on the right. */
export function stepperMdp(): Mdp {
  return rewardShapingMdp('sparse');
}

export const initialValues = (m: Mdp): Float64Array => new Float64Array(m.w * m.h);

/** Cells that get backed up: not a wall, not the goal (its value stays 0). Index order. */
export function activeStates(m: Mdp): number[] {
  const out: number[] = [];
  for (let s = 0; s < m.w * m.h; s++) if (!m.walls[s] && s !== m.goal) out.push(s);
  return out;
}

/** Steps to the goal for every cell (Infinity for walls and unreachable cells). */
export function distancesToGoal(m: Mdp): number[] {
  const dist = new Array<number>(m.w * m.h).fill(Infinity);
  dist[m.goal] = 0;
  const queue = [m.goal];
  for (let head = 0; head < queue.length; head++) {
    const s = queue[head];
    for (let a = 0; a < m.actions.length; a++) {
      const n = nextState(m, s, a);
      if (n !== s && dist[n] === Infinity) {
        dist[n] = dist[s] + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

// ---------------------------------------------------------------------------
// The work: the backup, a sweep, the Bellman error, and how long convergence takes.
// ---------------------------------------------------------------------------

/**
 * One Bellman backup for cell `s`, reading values from `V` (V itself is not changed).
 * Returns the Q-values of all actions, their max and the first action reaching it.
 */
export function backupState(m: Mdp, V: Float64Array, s: number, gamma: number): Backup {
  // TODO(you): for each action a: next = nextState(m, s, a); q[a] = m.reward(s, next) + gamma * (V[next], or 0 when
  // next is the goal, since the goal is terminal). Then best / bestAction by a strict '>' so ties keep the first action.
  throw new Error('TODO(you): backupState');
}

/**
 * One sweep over every active cell, returning a NEW array (the input V is never modified) and the
 * residual: the largest |new value - old value| of any cell in this sweep.
 *   'sync':    every backup reads the old V.
 *   'inplace': visit cells from the last index to the first; each backup reads the array being built,
 *              so it sees the values already updated earlier in this same sweep.
 * Walls and the goal keep their value (0).
 */
export function sweep(m: Mdp, V: Float64Array, gamma: number, mode: SweepMode): { V: Float64Array; residual: number } {
  // TODO(you): next = copy of V. For each s of activeStates(m) (reverse the order for 'inplace'): read from V (sync) or from next (inplace), via
  // backupState(...).best; track the largest |best - V[s]| as the residual; write next[s] = best.
  throw new Error('TODO(you): sweep');
}

/**
 * The Bellman error of V: max over active cells of |max_a Q(s, a) - V(s)|, with Q computed from V.
 * It is 0 exactly when V is a fixed point of the backup, i.e. V = V*.
 */
export function bellmanResidual(m: Mdp, V: Float64Array, gamma: number): number {
  // TODO(you): the same quantity as a sweep's residual, but without changing anything.
  throw new Error('TODO(you): bellmanResidual');
}

/**
 * Number of sweeps from V = 0 until a sweep's residual is below `tol` (that last sweep counts).
 * Gives up at `maxSweeps` and returns it.
 */
export function sweepsToConverge(m: Mdp, gamma: number, mode: SweepMode, tol = TOLERANCE, maxSweeps = MAX_SWEEPS): number {
  // TODO(you): loop sweep(...) from initialValues(m), counting sweeps, stop when residual < tol or at maxSweeps.
  throw new Error('TODO(you): sweepsToConverge');
}
