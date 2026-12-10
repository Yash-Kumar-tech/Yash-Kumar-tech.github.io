// Run: node --experimental-strip-types src/components/demos/hilSim.check.mjs
import {
  BATCH_SIZE, DEMO_EPISODES, GOAL, HAZARD, MAX_STEPS, ONLINE_CAPACITY, START, epsilonGreedy, hazardMdp, interventionRate, newSim,
  safeDistances, sampleBatch, stepSim, storeTransition, successRate, tdUpdate, transitionFrom,
} from './hilSim.ts';
import { idx } from './gridMdp.ts';

const near = (a, b, tol = 1e-9) => Math.abs(a - b) < tol;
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
const RIGHT = 0, LEFT = 1, DOWN = 2, UP = 3; // MOVES order
const tag = (i) => ({ s: i, a: 0, r: 0, next: i, done: false });

// --- world ------------------------------------------------------------------
check('world: the safe path from S to G is 36 steps', () => safeDistances(hazardMdp())[START] === 36);

// --- transitions ------------------------------------------------------------
const m = hazardMdp();
check('transitionFrom: a safe move costs 0.01 and is not terminal', () => {
  const t = transitionFrom(m, START, RIGHT);
  return t.s === START && t.a === RIGHT && t.next === idx(1, 0) && near(t.r, -0.01) && t.done === false;
});
check('transitionFrom: stepping into a hazard is -1 and terminal', () => {
  const t = transitionFrom(m, START, DOWN);
  return t.next === idx(0, 1) && t.r === -1 && t.done === true;
});
check('transitionFrom: reaching the goal is +1 and terminal', () => {
  const t = transitionFrom(m, idx(9, 6), RIGHT);
  return t.next === GOAL && t.r === 1 && t.done === true;
});
check('transitionFrom: bumping the grid edge stays put, like any other move', () => {
  const t = transitionFrom(m, START, UP);
  return t.next === START && near(t.r, -0.01) && t.done === false;
});

// --- Q-learning update -------------------------------------------------------
const zeros = () => Array.from({ length: 77 }, () => [0, 0, 0, 0]);
check('tdUpdate: moves Q(s,a) towards r + gamma * max Q(s\')', () => {
  const q = zeros();
  q[5][1] = 2; q[5][3] = 4;
  tdUpdate(q, { s: 4, a: 0, r: -0.01, next: 5, done: false }, 0.5, 0.9);
  return near(q[4][0], 0.5 * (-0.01 + 0.9 * 4)) && q[5][3] === 4 && q[4][1] === 0;
});
check('tdUpdate: terminal transitions do not bootstrap', () => {
  const q = zeros();
  q[5][0] = 100;
  tdUpdate(q, { s: 4, a: 0, r: 1, next: 5, done: true }, 0.5, 0.9);
  return near(q[4][0], 0.5);
});
check('tdUpdate: repeated updates converge to the target', () => {
  const q = zeros();
  const t = { s: 1, a: 2, r: 0.3, next: 2, done: true };
  for (let i = 0; i < 60; i++) tdUpdate(q, t, 0.5, 0.95);
  return near(q[1][2], 0.3, 1e-9);
});

// --- exploration -------------------------------------------------------------
check('epsilonGreedy: eps = 0 picks the best action, ties to the first', () => {
  const q = zeros();
  q[3] = [0.1, 0.5, 0.5, 0.2];
  return epsilonGreedy(q, 3, 0, () => 0.5) === 1 && epsilonGreedy(q, 7, 0, () => 0.5) === 0;
});
check('epsilonGreedy: eps = 1 is uniform over the actions', () => {
  const q = zeros();
  q[3] = [9, 0, 0, 0];
  const rng = mulberry32(3), counts = [0, 0, 0, 0];
  for (let i = 0; i < 8000; i++) counts[epsilonGreedy(q, 3, 1, rng)]++;
  return counts.every((c) => Math.abs(c / 8000 - 0.25) < 0.02);
});
check('epsilonGreedy: explores with probability eps', () => {
  const q = zeros();
  q[3] = [9, 0, 0, 0];
  const rng = mulberry32(4);
  let nonGreedy = 0;
  for (let i = 0; i < 20000; i++) if (epsilonGreedy(q, 3, 0.2, rng) !== 0) nonGreedy++;
  return Math.abs(nonGreedy / 20000 - 0.2 * 0.75) < 0.01;
});

// --- batches -----------------------------------------------------------------
const on = Array.from({ length: 30 }, (_, i) => tag(i)), off = Array.from({ length: 30 }, (_, i) => tag(100 + i));
check('sampleBatch: online mode draws only from the online buffer', () => {
  const b = sampleBatch('online', on, off, 8, mulberry32(1));
  return b.length === 8 && b.every((t) => t.s < 100);
});
check('sampleBatch: rlpd and hil draw half online, half offline', () => {
  return ['rlpd', 'hil'].every((mode) => {
    const b = sampleBatch(mode, on, off, 8, mulberry32(2));
    return b.length === 8 && b.filter((t) => t.s < 100).length === 4 && b.filter((t) => t.s >= 100).length === 4;
  });
});
check('sampleBatch: empty offline falls back to online, empty online gives []', () => {
  return sampleBatch('rlpd', on, [], 8, mulberry32(1)).every((t) => t.s < 100) && sampleBatch('hil', [], off, 8, mulberry32(1)).length === 0;
});
check('sampleBatch: uniform over the buffer', () => {
  const rng = mulberry32(5), seen = new Set();
  for (let i = 0; i < 200; i++) sampleBatch('online', on, off, 8, rng).forEach((t) => seen.add(t.s));
  return seen.size === 30;
});

// --- buffers -------------------------------------------------------------------
check('storeTransition: autonomous transitions go to the online buffer only', () => {
  const o = [], f = [];
  storeTransition('hil', o, f, tag(1), false, 0);
  storeTransition('rlpd', o, f, tag(2), false, 1);
  return o.length === 2 && f.length === 0;
});
check('storeTransition: hil interventions go to BOTH buffers', () => {
  const o = [], f = [];
  storeTransition('hil', o, f, tag(1), true, 0);
  return o.length === 1 && f.length === 1 && f[0].s === 1;
});
check('storeTransition: the human flag only matters in hil mode', () => {
  const o = [], f = [];
  storeTransition('online', o, f, tag(1), true, 0);
  storeTransition('rlpd', o, f, tag(2), true, 1);
  return o.length === 2 && f.length === 0;
});
check('storeTransition: the online buffer is a ring of ONLINE_CAPACITY', () => {
  const o = [], f = [];
  for (let i = 0; i < ONLINE_CAPACITY + 5; i++) storeTransition('online', o, f, tag(i), false, i);
  return o.length === ONLINE_CAPACITY && o[0].s === ONLINE_CAPACITY && o[4].s === ONLINE_CAPACITY + 4 && o[5].s === 5;
});

// --- simulation ------------------------------------------------------------------
check('newSim: online has no demos; rlpd and hil start with DEMO_EPISODES safe demonstrations', () => {
  const a = newSim('online', mulberry32(1)), b = newSim('rlpd', mulberry32(1)), c = newSim('hil', mulberry32(1));
  const safe = b.offline.every((t) => !HAZARD[t.next]) && b.offline.filter((t) => t.next === GOAL).length === DEMO_EPISODES;
  return a.offline.length === 0 && b.offline.length === 36 * DEMO_EPISODES && c.offline.length === 36 * DEMO_EPISODES && safe;
});
check('stepSim: a human override into a hazard ends the episode and is stored in both buffers (hil)', () => {
  const sim = newSim('hil', mulberry32(1));
  const offBefore = sim.offline.length;
  const ev = stepSim(sim, { human: DOWN, autoOperator: false }, mulberry32(9));
  return ev.human && ev.ended === 'hazard' && ev.transition.next === idx(0, 1) && sim.violations === 1 && sim.episodes === 1
    && sim.s === START && sim.t === 0 && sim.interventions === 1 && sim.online.length === 1 && sim.offline.length === offBefore + 1;
});
check('stepSim: online and rlpd ignore the human action', () => {
  return ['online', 'rlpd'].every((mode) => {
    const sim = newSim(mode, mulberry32(1));
    const offBefore = sim.offline.length;
    const ev = stepSim(sim, { human: DOWN, autoOperator: true }, mulberry32(9));
    return !ev.human && sim.interventions === 0 && sim.offline.length === offBefore;
  });
});
check('stepSim: an episode that runs out of steps ends as a timeout', () => {
  const sim = newSim('hil', mulberry32(1));
  sim.s = idx(5, 0);
  sim.t = MAX_STEPS - 1;
  const ev = stepSim(sim, { human: null, autoOperator: true }, mulberry32(9));
  return ev.ended === 'timeout' && sim.episodes === 1 && sim.violations === 0 && sim.s === START;
});
check('stepSim: reaching the goal ends the episode as a success', () => {
  const sim = newSim('hil', mulberry32(1));
  sim.s = idx(9, 6);
  const ev = stepSim(sim, { human: RIGHT, autoOperator: false }, mulberry32(9));
  return ev.ended === 'goal' && successRate(sim) === 1 && sim.violations === 0;
});
check('stepSim: counters advance (steps, t) and the agent moves to the next state', () => {
  const sim = newSim('online', mulberry32(1));
  const ev = stepSim(sim, { human: null, autoOperator: false }, mulberry32(12));
  return sim.steps === 1 && (ev.ended !== null || (sim.t === 1 && sim.s === ev.transition.next));
});
check('stepSim: the same seed gives the same run', () => {
  const run = () => {
    const rng = mulberry32(21), sim = newSim('rlpd', rng);
    for (let i = 0; i < 600; i++) stepSim(sim, { human: null, autoOperator: false }, rng);
    return JSON.stringify([sim.q, sim.episodes, sim.violations]);
  };
  return run() === run();
});

// --- learning behaviour (what the demo is supposed to show) --------------------------
function run(mode, seed, episodes) {
  const rng = mulberry32(seed), sim = newSim(mode, rng);
  let first80 = 0, violationsAt50 = 0;
  while (sim.episodes < episodes) {
    const before = sim.episodes;
    stepSim(sim, { human: null, autoOperator: true }, rng);
    if (sim.episodes !== before) {
      if (!first80 && sim.episodes >= 20 && successRate(sim) >= 0.8) first80 = sim.episodes;
      if (sim.episodes === 50) violationsAt50 = sim.violations;
    }
  }
  return { first80: first80 || episodes, violationsAt50, sim };
}
const mean = (mode, key, seeds = 20, episodes = 200) => {
  let total = 0;
  for (let seed = 1; seed <= seeds; seed++) total += run(mode, seed, episodes)[key];
  return total / seeds;
};
check('learning: the offline demos make rlpd reach 80% success sooner than online-only', () => mean('rlpd', 'first80') < mean('online', 'first80') - 10);
check('learning: rlpd hits the hazard less than online-only during the first 50 episodes', () => mean('rlpd', 'violationsAt50') < 0.7 * mean('online', 'violationsAt50'));
check('learning: with an operator, hil never hits the hazard and succeeds almost always', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const { sim } = run('hil', seed, 100);
    if (sim.violations !== 0 || successRate(sim) < 0.95) return false;
  }
  return true;
});
check('learning: interventions get rarer as the agent learns', () => {
  let early = 0, late = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const rng = mulberry32(seed), sim = newSim('hil', rng);
    while (sim.episodes < 20) stepSim(sim, { human: null, autoOperator: true }, rng);
    early += interventionRate(sim);
    while (sim.episodes < 150) stepSim(sim, { human: null, autoOperator: true }, rng);
    late += interventionRate(sim);
  }
  return late < 0.6 * early;
});
check('constants sanity', () => BATCH_SIZE === 8);

process.exit(failures ? 1 : 0);
