/**
 * Toy stand-in for HIL-SERL: tabular Q-learning with replay buffers on a hazard-filled grid.
 *
 * The robot has to get from S to G along a winding corridor; every cell next to the corridor is a
 * hazard (a stand-in for a collision or a hardware limit) that ends the episode. Three modes:
 *   online - learns from its own transitions only
 *   rlpd   - also has a fixed offline buffer of demonstrations; each batch is half online, half offline
 *   hil    - like rlpd, and a human can override the action; those intervention transitions
 *            are written to BOTH buffers
 * This is not SAC (no networks, no entropy): it keeps what the page's HIL-SERL figure is about,
 * namely where transitions go and how batches are drawn, and drops everything else.
 */

import { GRID_H, GRID_W, MOVES, idx, nextState, type Mdp } from './gridMdp.ts';

export type Mode = 'online' | 'rlpd' | 'hil';
export type Outcome = 'goal' | 'hazard' | 'timeout';
export type Rng = () => number;

export interface Transition {
  s: number;
  a: number;
  r: number;
  next: number;
  done: boolean; // terminal: goal or hazard
}

export const LEARNING_RATE = 0.5;
export const GAMMA = 0.95;
export const EPSILON = 0.03;
export const BATCH_SIZE = 8;
export const UPDATES_PER_STEP = 4;
export const MAX_STEPS = 100; // per episode
export const ONLINE_CAPACITY = 20000;
export const DEMO_EPISODES = 3;
export const WINDOW = 20; // episodes used for the running success rate

// ---------------------------------------------------------------------------
// The world: a serpentine corridor. Rows 1-2 are hazard except the link at x = 10,
// rows 4-5 are hazard except the link at x = 0, so the safe path is 36 steps long.
// ---------------------------------------------------------------------------

export const START = idx(0, 0);
export const GOAL = idx(10, 6);

export const HAZARD: boolean[] = (() => {
  const h = new Array<boolean>(GRID_W * GRID_H).fill(false);
  for (let x = 0; x < GRID_W; x++) {
    if (x !== GRID_W - 1) h[idx(x, 1)] = h[idx(x, 2)] = true;
    if (x !== 0) h[idx(x, 4)] = h[idx(x, 5)] = true;
  }
  return h;
})();

export const GOAL_REWARD = 1;
export const HAZARD_REWARD = -1;
export const STEP_REWARD = -0.01;

export function hazardMdp(): Mdp {
  return {
    w: GRID_W,
    h: GRID_H,
    walls: new Array<boolean>(GRID_W * GRID_H).fill(false),
    start: START,
    goal: GOAL,
    actions: MOVES,
    reward: (_s, next) => (next === GOAL ? GOAL_REWARD : HAZARD[next] ? HAZARD_REWARD : STEP_REWARD),
  };
}

/** Steps to the goal along cells that are not hazards (Infinity if unreachable). */
export function safeDistances(m: Mdp): number[] {
  const dist = new Array<number>(m.w * m.h).fill(Infinity);
  dist[m.goal] = 0;
  const queue = [m.goal];
  for (let head = 0; head < queue.length; head++) {
    const s = queue[head];
    for (let a = 0; a < m.actions.length; a++) {
      const n = nextState(m, s, a);
      if (n !== s && !HAZARD[n] && dist[n] === Infinity) {
        dist[n] = dist[s] + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

/** An action that moves strictly closer to the goal along safe cells; ties broken at random. */
export function expertAction(m: Mdp, dist: number[], s: number, rng: Rng): number {
  const good: number[] = [];
  for (let a = 0; a < m.actions.length; a++) {
    const n = nextState(m, s, a);
    if (n !== s && !HAZARD[n] && dist[n] < dist[s]) good.push(a);
  }
  return good.length ? good[Math.floor(rng() * good.length)] : 0;
}

// ---------------------------------------------------------------------------
// Part 1 of the work: transitions, the Q-learning update, exploration, the buffers.
// ---------------------------------------------------------------------------

/** Applies action `a` in state `s` and packages the result. Goal and hazard cells are terminal. */
export function transitionFrom(m: Mdp, s: number, a: number): Transition {
  const next = nextState(m, s, a);
  const r = m.reward(s, next);
  const done = next === m.goal || HAZARD[next];
  return { s, a, r, next, done };
}

/**
 * One Q-learning update, in place:
 *   Q(s, a) <- Q(s, a) + lr * (r + gamma * max_a' Q(s', a') - Q(s, a))
 * with no bootstrap term (it is 0) when the transition is terminal.
 */
export function tdUpdate(q: number[][], t: Transition, lr = LEARNING_RATE, gamma = GAMMA): void {
  const target = t.done ? t.r : t.r + gamma * Math.max(...q[t.next]);
  q[t.s][t.a] += lr * (target - q[t.s][t.a]);
}

/** With probability eps a uniformly random action, otherwise the greedy one (ties go to the first action). */
export function epsilonGreedy(q: number[][], s: number, eps: number, rng: Rng): number {
  if (rng() < eps) return Math.floor(rng() * q[s].length);
  let bestA = 0;
  for (let a = 1; a < q[s].length; a++) {
    if (q[s][a] > q[s][bestA]) bestA = a;
  }
  return bestA;
}

/**
 * A training batch. 'online': `size` uniform draws (with replacement) from the online buffer.
 * 'rlpd' and 'hil': half from the online buffer and half from the offline one (the RLPD 50/50
 * rule from the page). If the offline buffer is empty, fall back to all-online. If the online buffer
 * is empty return [].
 */
export function sampleBatch(mode: Mode, online: Transition[], offline: Transition[], size: number, rng: Rng): Transition[] {
  if (online.length === 0) return [];
  const pick = (buffer: Transition[], n: number): Transition[] => {
    const out: Transition[] = [];
    for (let i = 0; i < n; i++) {
      out.push(buffer[Math.floor(rng() * buffer.length)]);
    }
    return out;
  };

  if ((mode === "rlpd" || mode === "hil") && offline.length > 0) {
    const nOnline = Math.ceil(size / 2);
    const nOffline = size - nOnline;
    return [...pick(online, nOnline), ...pick(offline, nOffline)];
  }
  return pick(online, size);
}

/**
 * Writes a freshly experienced transition to the buffers. Autonomous transitions go to the online
 * buffer only. In 'hil' mode a transition produced by a human intervention goes to BOTH buffers
 * (the figure's key point). The online buffer is a ring of ONLINE_CAPACITY: once full, overwrite
 * online[steps % ONLINE_CAPACITY] instead of growing. `steps` is the total number of steps so far.
 */
export function storeTransition(
  mode: Mode,
  online: Transition[],
  offline: Transition[],
  t: Transition,
  human: boolean,
  steps: number
): void {
  if (online.length < ONLINE_CAPACITY) { online.push(t); }
  else { online[steps % ONLINE_CAPACITY] = t; }

  if (human && mode === "hil") { offline.push(t); }
}

// ---------------------------------------------------------------------------
// Simulation state. Provided: creation, bookkeeping, summaries.
// ---------------------------------------------------------------------------

export interface Sim {
  mode: Mode;
  m: Mdp;
  dist: number[];
  q: number[][];
  online: Transition[];
  offline: Transition[];
  s: number;
  t: number; // step within the episode
  steps: number; // total steps
  episodes: number;
  violations: number; // episodes ended in a hazard
  interventions: number; // total overridden steps
  episodeInterventions: number;
  recent: { outcome: Outcome; interventions: number }[]; // last WINDOW finished episodes
}

export interface StepOptions {
  /** Action chosen by a human this tick (e.g. by dragging on the board), or null. Ignored unless mode is 'hil'. */
  human: number | null;
  /** In 'hil' mode: an automatic operator takes over whenever the agent's own action would enter a hazard. */
  autoOperator: boolean;
}

export interface StepEvent {
  transition: Transition;
  human: boolean;
  ended: Outcome | null;
}

export function newSim(mode: Mode, rng: Rng): Sim {
  const m = hazardMdp();
  const dist = safeDistances(m);
  const offline: Transition[] = [];
  if (mode !== 'online') {
    for (let i = 0; i < DEMO_EPISODES; i++) {
      let s = m.start;
      while (s !== m.goal) {
        const t = transitionFrom(m, s, expertAction(m, dist, s, rng));
        offline.push(t);
        s = t.next;
      }
    }
  }
  return {
    mode,
    m,
    dist,
    q: Array.from({ length: m.w * m.h }, () => new Array<number>(m.actions.length).fill(0)),
    online: [],
    offline,
    s: m.start,
    t: 0,
    steps: 0,
    episodes: 0,
    violations: 0,
    interventions: 0,
    episodeInterventions: 0,
    recent: [],
  };
}

/** Records the outcome of the finished episode and puts the agent back at the start. */
export function endEpisode(sim: Sim, outcome: Outcome): void {
  sim.recent.push({ outcome, interventions: sim.episodeInterventions });
  if (sim.recent.length > WINDOW) sim.recent.shift();
  sim.episodes++;
  if (outcome === 'hazard') sim.violations++;
  sim.s = sim.m.start;
  sim.t = 0;
  sim.episodeInterventions = 0;
}

/** Share of the last WINDOW episodes that reached the goal (0 before any episode has finished). */
export function successRate(sim: Sim): number {
  if (sim.recent.length === 0) return 0;
  return sim.recent.filter((e) => e.outcome === 'goal').length / sim.recent.length;
}

/** Average number of human interventions per episode over the last WINDOW episodes. */
export function interventionRate(sim: Sim): number {
  if (sim.recent.length === 0) return 0;
  return sim.recent.reduce((a, e) => a + e.interventions, 0) / sim.recent.length;
}

// ---------------------------------------------------------------------------
// Part 2 of the work: one environment step with learning.
// ---------------------------------------------------------------------------

/**
 * Advance the agent by one environment step and learn from it.
 *
 *  1. Choose the agent's action: epsilonGreedy(sim.q, sim.s, EPSILON, rng).
 *  2. Intervention (only if sim.mode === 'hil'): if opts.human !== null, that action replaces the
 *     agent's. Otherwise, if opts.autoOperator and the agent's action would end in a hazard
 *     (transitionFrom(...).next is a HAZARD cell), replace it with expertAction(sim.m, sim.dist, sim.s, rng).
 *     Whenever an override happens, `human` is true and sim.interventions and sim.episodeInterventions go up by 1.
 *  3. t = transitionFrom(sim.m, sim.s, action); storeTransition(sim.mode, sim.online, sim.offline, t, human, sim.steps).
 *  4. Learn: repeat UPDATES_PER_STEP times: batch = sampleBatch(sim.mode, sim.online, sim.offline,
 *     BATCH_SIZE, rng), and tdUpdate(sim.q, tr) for every tr in it.
 *  5. Bookkeeping: sim.steps++, sim.t++, sim.s = t.next. Then decide whether the episode ended:
 *     'goal' if t.next is the goal, 'hazard' if it is a HAZARD cell, 'timeout' if sim.t reached MAX_STEPS.
 *     If it ended, call endEpisode(sim, outcome).
 * Return the transition, whether a human acted, and the outcome (or null).
 */
export function stepSim(sim: Sim, opts: StepOptions, rng: Rng): StepEvent {
  // 1. Agent's action
  let action = epsilonGreedy(sim.q, sim.s, EPSILON, rng);
  let human = false;

  // 2. Human / auto-operator intervention in HIL mode
  if (sim.mode === "hil") {
    if (opts.human !== null) {
      action = opts.human;
      human = true;
    } else if(opts.autoOperator && HAZARD[transitionFrom(sim.m, sim.s, action).next]) {
      action = expertAction(sim.m, sim.dist, sim.s, rng);
      human = true;
    }

    if (human) {
      sim.interventions++;
      sim.episodeInterventions++;
    }
  }

  // 3. Step environment and write to replay buffer(s)
  const t = transitionFrom(sim.m, sim.s,action);
  storeTransition(sim.mode, sim.online, sim.offline, t, human, sim.steps);

  // 4. Q-learning updates
  for (let i = 0; i < UPDATES_PER_STEP; i++) {
    const batch = sampleBatch(sim.mode, sim.online, sim.offline, BATCH_SIZE, rng);
    for (const tr of batch) {
      tdUpdate(sim.q, tr);
    }
  }

  // 5. Book-keeping & episode termination
  sim.steps++;
  sim.t++;
  sim.s = t.next;

  let ended: Outcome | null = null;
  if (t.next === sim.m.goal) { ended = 'goal'; }
  else if (HAZARD[t.next]) { ended = 'hazard'; }
  else if (sim.t >= MAX_STEPS) { ended = 'timeout'; }

  if (ended !== null) { endEpisode(sim, ended); }

  return { transition: t, human, ended };
}
