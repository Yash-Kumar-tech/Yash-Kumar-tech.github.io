/**
 * Math core for the planar 2-link arm demos (02-classical-robotics.mdx).
 *
 * Conventions, matching the equations in the note:
 *  - q = [θ1, θ2] in radians; θ1 is measured from +x, θ2 relative to link 1.
 *  - Math frame: x right, y up, counter-clockwise positive. Flip y only when drawing SVG.
 *  - Both links have length l.
 *
 * Tests: node --experimental-strip-types src/components/demos/kinematics.check.mjs
 */

export type Vec2 = [number, number];
/** Row-major 2x2: [[a, b], [c, d]]. */
export type Mat2 = [[number, number], [number, number]];

export interface Solution {
  q: Vec2;
  branch: 'elbow-up' | 'elbow-down';
}

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Wrap an angle to (-π, π]. */
export const wrapPi = (a: number) => {
  const t = (a + Math.PI) % (2 * Math.PI);
  return (t <= 0 ? t + 2 * Math.PI : t) - Math.PI;
};

export const norm = (v: Vec2) => Math.hypot(v[0], v[1]);

export const matVec = (m: Mat2, v: Vec2): Vec2 => [
  m[0][0] * v[0] + m[0][1] * v[1],
  m[1][0] * v[0] + m[1][1] * v[1],
];

export const det2 = (m: Mat2) => m[0][0] * m[1][1] - m[0][1] * m[1][0];

/** Forward kinematics p(q): end-effector position. */
export function fk(q: Vec2, l: number): Vec2 {
  const [t1, t2] = q;
  return [
    l * (Math.cos(t1) + Math.cos(t1 + t2)),
    l * (Math.sin(t1) + Math.sin(t1 + t2)),
  ];
}

/** Base, elbow and end-effector positions, for drawing and collision tests. */
export function joints(q: Vec2, l: number): { base: Vec2; elbow: Vec2; ee: Vec2 } {
  const [t1, t2] = q;
  const elbow: Vec2 = [l * Math.cos(t1), l * Math.sin(t1)];
  const ee: Vec2 = [elbow[0] + l * Math.cos(t1 + t2), elbow[1] + l * Math.sin(t1 + t2)];
  return { base: [0, 0], elbow, ee };
}

/** Midpoint of link 2, the point the feedback demo keeps clear of obstacles. */
export function midpoint(q: Vec2, l: number): Vec2 {
  const { elbow, ee } = joints(q, l);
  return [(elbow[0] + ee[0]) / 2, (elbow[1] + ee[1]) / 2];
}

/**
 * Jacobian of the link-2 midpoint, J_mid = ∂p_mid/∂q. Rotating the whole arm about the base
 * moves a point (x, y) along (-y, x), which gives the first column; the second column only
 * involves link 2, at half its length.
 */
export function midpointJacobian(q: Vec2, l: number): Mat2 {
  const [px, py] = midpoint(q, l);
  const a = q[0] + q[1];
  return [
    [-py, -(l / 2) * Math.sin(a)],
    [px, (l / 2) * Math.cos(a)],
  ];
}

/** Jacobian J(q) = ∂p/∂q, with columns ∂p/∂θ1 and ∂p/∂θ2. det J = l² sin θ2. */
export function jacobian(q: Vec2, l: number): Mat2 {
  const [t1, t2] = q;
  const s1 = Math.sin(t1), c1 = Math.cos(t1);
  const s12 = Math.sin(t1 + t2), c12 = Math.cos(t1 + t2);
  return [
    [-l * (s1 + s12), -l * s12],
    [l * (c1 + c12), l * c12],
  ];
}

/**
 * Analytic inverse kinematics. Returns both elbow branches, or [] when |p*| > 2l.
 *
 * Law of cosines on the base-elbow-target triangle gives cos θ2 = (|p*|² − 2l²) / (2l²);
 * θ1 is the target's bearing minus the angle the second link adds.
 */
export function ik(target: Vec2, l: number): Solution[] {
  const [px, py] = target;
  const dist2 = px * px + py * py;
  const l2 = l * l;
  if (dist2 > 4 * l2) return [];

  const t2 = Math.acos(clamp((dist2 - 2 * l2) / (2 * l2), -1, 1));
  const bearing = Math.atan2(py, px);
  const solve = (s2: number, branch: Solution['branch']): Solution => ({
    q: [wrapPi(bearing - Math.atan2(l * Math.sin(s2), l * (1 + Math.cos(s2)))), s2],
    branch,
  });

  // for a target on +x, θ2 < 0 puts the elbow above the base-target line
  return [solve(-t2, 'elbow-up'), solve(t2, 'elbow-down')];
}

/**
 * Damped least-squares pseudo-inverse J⁺ = Jᵀ (J Jᵀ + λ² I)⁻¹.
 *
 * Equals J⁻¹ away from singularities, stays bounded (entries ≤ 1/(2λ)) near them, and still
 * moves out of an exactly singular pose. Smaller λ tracks better but spikes more near
 * singularities; a tiny λ recovers the plain inverse.
 */
export function pinv(J: Mat2, lambda = 0.1): Mat2 {
  const [[a, b], [c, d]] = J;
  const l2 = lambda * lambda;

  // A = J Jᵀ + λ² I, symmetric 2x2
  const a00 = a * a + b * b + l2;
  const a01 = a * c + b * d;
  const a11 = c * c + d * d + l2;
  const detA = a00 * a11 - a01 * a01;

  // A⁻¹ = [[i00, i01], [i01, i11]]
  const i00 = a11 / detA, i01 = -a01 / detA, i11 = a00 / detA;

  // J⁺ = Jᵀ A⁻¹
  return [
    [a * i00 + c * i01, a * i01 + c * i11],
    [b * i00 + d * i01, b * i01 + d * i11],
  ];
}

/**
 * One diff-IK control step with proportional feedback, integrated with forward Euler:
 *   q̇ = J(q)⁺ (ṗ* + k_p (p* − p(q))),   q' = q + δt q̇
 * Joint limits are the caller's job. Returns the new configuration and the joint velocity.
 */
export function diffIkStep(
  q: Vec2,
  target: Vec2,
  vTarget: Vec2,
  kp: number,
  dt: number,
  l: number,
  lambda = 0.1,
): { q: Vec2; qdot: Vec2 } {
  const p = fk(q, l);
  const command: Vec2 = [
    vTarget[0] + kp * (target[0] - p[0]),
    vTarget[1] + kp * (target[1] - p[1]),
  ];
  const qdot = matVec(pinv(jacobian(q, l), lambda), command);
  return { q: [q[0] + dt * qdot[0], q[1] + dt * qdot[1]], qdot };
}

/** Distance from point p to the segment ab. */
export function distPointSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const abx = b[0] - a[0], aby = b[1] - a[1];
  const ab2 = abx * abx + aby * aby;
  if (ab2 === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);

  const t = clamp(((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / ab2, 0, 1);
  return Math.hypot(a[0] + t * abx - p[0], a[1] + t * aby - p[1]);
}

/** True if either link of the arm at q comes within radius r of the point c. */
export function armHitsCircle(q: Vec2, l: number, c: Vec2, r: number): boolean {
  const { base, elbow, ee } = joints(q, l);
  return distPointSegment(c, base, elbow) < r || distPointSegment(c, elbow, ee) < r;
}
