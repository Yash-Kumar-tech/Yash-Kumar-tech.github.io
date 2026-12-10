// Run: node --experimental-strip-types src/components/demos/feedbackSim.check.mjs
import {
  D_MIN, DT, L, OBSTACLE, TARGET, clearance, clearanceCorrection, initialState, randn, stepObstacle, stepSim, targetAt,
} from './feedbackSim.ts';
import { midpointJacobian, matVec } from './kinematics.ts';

const near = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;
let failures = 0;
const check = (name, fn) => {
  let ok = false;
  try { ok = fn(); } catch { ok = false; }
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
  if (!ok) failures++;
};

check('randn: mean ~0, std ~1', () => {
  const n = 40000;
  const xs = Array.from({ length: n }, randn);
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const std = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  return Math.abs(mean) < 0.03 && Math.abs(std - 1) < 0.03;
});

check('targetAt: starts at the centre', () => {
  const { p, v } = targetAt(0);
  const [ax, ay] = TARGET.amplitude, w = TARGET.omega;
  return near(p[0], TARGET.center[0]) && near(p[1], TARGET.center[1]) && near(v[0], ax * w) && near(v[1], 2 * ay * w);
});
check('targetAt: velocity is the derivative of position', () => {
  const t = 1.3, h = 1e-6;
  const a = targetAt(t), b = targetAt(t + h);
  return Math.hypot(a.v[0], a.v[1]) > 0.1 && near((b.p[0] - a.p[0]) / h, a.v[0], 1e-4) && near((b.p[1] - a.p[1]) / h, a.v[1], 1e-4);
});

check('clearance: arm stretched along +x', () => near(clearance([0, 0], 2.0), 2.0 - OBSTACLE.halfWidth - 1.5));

check('stepObstacle: one step without noise', () => {
  const s = { ...initialState(), xB: 1.5, vB: 0.3 };
  stepObstacle(s, false);
  return near(s.xB, 1.5 + 0.3 * DT, 1e-12);
});
check('stepObstacle: bounces inside the bounds', () => {
  const s = initialState();
  const [lo, hi] = OBSTACLE.bounds;
  let sawLow = false, sawHigh = false;
  for (let i = 0; i < 20 / DT; i++) {
    stepObstacle(s, true);
    if (s.xB < lo - 1e-9 || s.xB > hi + 1e-9) return false;
    sawLow ||= s.xB < lo + 0.05;
    sawHigh ||= s.xB > hi - 0.05;
  }
  return sawLow && sawHigh;
});

check('clearanceCorrection: zero when clear', () => {
  const c = clearanceCorrection([0.9, -1.1], D_MIN + 0.1, 6, 0.1);
  return c[0] === 0 && c[1] === 0;
});
check('clearanceCorrection: pushes the midpoint away (-x)', () => {
  const q = [0.9, -1.1];
  const c = clearanceCorrection(q, 0, 6, 0.1);
  const v = matVec(midpointJacobian(q, L), c);
  return v[0] < -0.1 && Math.abs(v[1]) < Math.abs(v[0]);
});

const run = (opts, seconds = 30) => {
  const s = initialState();
  let minD = Infinity;
  let errSum = 0, n = 0;
  for (let i = 0; i < seconds / DT; i++) {
    stepSim(s, opts);
    minD = Math.min(minD, clearance(s.q, s.xB));
    const { p } = targetAt(s.t);
    const ee = [Math.cos(s.q[0]) + Math.cos(s.q[0] + s.q[1]), Math.sin(s.q[0]) + Math.sin(s.q[0] + s.q[1])];
    if (s.t > 5) { errSum += Math.hypot(p[0] - ee[0], p[1] - ee[1]); n++; }
  }
  return { minD, meanErr: errSum / n };
};
const base = { lambda: 0.1, noise: false };

check('stepSim: higher gain tracks better', () => {
  const low = run({ ...base, kp: 1, repel: false });
  const high = run({ ...base, kp: 8, repel: false });
  return high.meanErr < 0.5 * low.meanErr && high.meanErr < 0.03;
});
check('stepSim: without repulsion the arm hits the wall', () => run({ ...base, kp: 6, repel: false }).minD < -0.01);
check('stepSim: repulsion keeps the midpoint clear and still tracks', () => {
  const r = run({ ...base, kp: 6, repel: true });
  return r.minD > 0 && r.meanErr < 0.08;
});

process.exit(failures ? 1 : 0);
