/**
 * Simulation core for the feedback-gain and moving-obstacle demo (02-classical-robotics.mdx).
 *
 * A 2-link arm tracks a moving target p*(t) with diff-IK plus proportional feedback while a
 * rigid wall (the obstacle) slides along the horizontal axis. The plant has unmodelled joint
 * drift, so the feedback gain k_p decides how well the arm holds the target; an optional
 * clearance term keeps the midpoint of link 2 away from the wall.
 *
 * Math frame: y up, units of l, base at the origin.
 * Tests: node --experimental-strip-types src/components/demos/feedbackSim.check.mjs
 */
import { diffIkStep, matVec, midpoint, midpointJacobian, pinv, type Vec2 } from './kinematics.ts';

export const L = 1;
export const DT = 1 / 120; // control period, in seconds

export const TARGET = {
  center: [1.2, 0.7] as Vec2,
  amplitude: [0.4, 0.25] as Vec2,
  omega: (2 * Math.PI) / 6, // rad/s; the path is a Lissajous figure-eight, period 6 s
};
export const OBSTACLE = {
  halfWidth: 0.1,
  height: 1.8,
  bounds: [0.75, 1.7] as Vec2, // the wall's centre bounces between these x positions
  speed: 0.3, // |ẋ_B| without noise
  noiseStd: 0.5, // ε ~ N(0, noiseStd²) added to ẋ_B each control cycle
};
export const D_MIN = 0.25; // required clearance when repulsion is on
export const DRIFT: Vec2 = [0.075, -0.05]; // unmodelled joint drift, rad/s

export interface SimState {
  t: number;
  q: Vec2;
  xB: number; // wall centre
  vB: number; // signed wall velocity
}

export interface SimOptions {
  kp: number;
  lambda: number;
  noise: boolean;
  repel: boolean;
}

export const initialState = (): SimState => ({
  t: 0,
  q: [1.33, -1.6],
  xB: 1.3,
  vB: OBSTACLE.speed,
});

/** Plant: integrates the commanded joint velocity plus the unmodelled drift. */
export const plantStep = (q: Vec2, qdot: Vec2): Vec2 => [
  q[0] + DT * (qdot[0] + DRIFT[0]),
  q[1] + DT * (qdot[1] + DRIFT[1]),
];

/** Standard normal sample N(0, 1), by the Box-Muller transform. */
export function randn(): number {
  const u1 = 1 - Math.random(); // in (0, 1], so ln(u1) is finite
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Target position p*(t) and its derivative ṗ*(t), used as feed-forward. */
export function targetAt(t: number): { p: Vec2; v: Vec2 } {
  const [ax, ay] = TARGET.amplitude;
  const [cx, cy] = TARGET.center;
  const w = TARGET.omega;
  return {
    p: [cx + ax * Math.sin(w * t), cy + ay * Math.sin(2 * w * t)],
    v: [ax * w * Math.cos(w * t), 2 * ay * w * Math.cos(2 * w * t)],
  };
}

/** Horizontal clearance d between the wall's left face and the midpoint of link 2. */
export function clearance(q: Vec2, xB: number): number {
  return xB - OBSTACLE.halfWidth - midpoint(q, L)[0];
}

/** Advances the wall one control cycle: x_B += (ẋ_B + ε) δt, bouncing at the bounds. */
export function stepObstacle(s: SimState, noise: boolean): void {
  const eps = noise ? OBSTACLE.noiseStd * randn() : 0;
  s.xB += (s.vB + eps) * DT;

  const [lo, hi] = OBSTACLE.bounds;
  if (s.xB < lo) {
    s.xB = lo;
    s.vB = Math.abs(s.vB);
  } else if (s.xB > hi) {
    s.xB = hi;
    s.vB = -Math.abs(s.vB);
  }
}

/**
 * Joint-velocity correction that pushes the link-2 midpoint away from the wall once
 * d < D_MIN: the violation is fed back with gain k_p as a midpoint velocity along -x,
 * then mapped to joint space with the damped pseudo-inverse of the midpoint Jacobian.
 */
export function clearanceCorrection(q: Vec2, d: number, kp: number, lambda: number): Vec2 {
  if (d >= D_MIN) return [0, 0];
  const vMid: Vec2 = [-kp * (D_MIN - d), 0];
  return matVec(pinv(midpointJacobian(q, L), lambda), vMid);
}

/** One control cycle (Figure 2.4): feed-forward + feedback diff-IK, optional repulsion, plant, wall. */
export function stepSim(s: SimState, opts: SimOptions): void {
  const { p, v } = targetAt(s.t);
  const { qdot } = diffIkStep(s.q, p, v, opts.kp, DT, L, opts.lambda);

  if (opts.repel) {
    const [c0, c1] = clearanceCorrection(s.q, clearance(s.q, s.xB), opts.kp, opts.lambda);
    qdot[0] += c0;
    qdot[1] += c1;
  }

  s.q = plantStep(s.q, qdot);
  stepObstacle(s, opts.noise);
  s.t += DT;
}
