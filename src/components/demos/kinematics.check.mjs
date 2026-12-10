// Run: node --experimental-strip-types src/components/demos/kinematics.check.mjs
import {
  armHitsCircle, det2, diffIkStep, distPointSegment, fk, ik, jacobian, joints, midpoint, midpointJacobian, pinv,
} from './kinematics.ts';

const PI = Math.PI;
const near = (a, b, tol = 1e-6) => Math.abs(a - b) < tol;
const nearVec = (a, b, tol = 1e-6) => near(a[0], b[0], tol) && near(a[1], b[1], tol);

let failures = 0;
const check = (name, fn) => {
  const ok = fn();
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
  if (!ok) failures++;
};

check('fk: stretched', () => nearVec(fk([0, 0], 1), [2, 0]));
check('fk: up', () => nearVec(fk([PI / 2, 0], 1), [0, 2]));
check('fk: bent', () => nearVec(fk([0, PI / 2], 1), [1, 1]));
check('fk: folded', () => nearVec(fk([0, PI], 1), [0, 0]));
check('joints: ee matches fk', () => nearVec(joints([0.7, -1.1], 1.3).ee, fk([0.7, -1.1], 1.3)));

check('jacobian: value', () => {
  const J = jacobian([0, PI / 2], 1);
  return nearVec(J[0], [-1, -1]) && nearVec(J[1], [1, 0]);
});
check('jacobian: det J = l² sin θ2', () => {
  const q = [0.7, -1.1], l = 1.3;
  return near(det2(jacobian(q, l)), l * l * Math.sin(q[1]));
});

check('ik: both branches reproduce the target', () => {
  const solutions = ik([1, 1], 1);
  return solutions.length === 2 && solutions.every((s) => nearVec(fk(s.q, 1), [1, 1]));
});
check('ik: expected branch pair', () => {
  const solutions = ik([1, 1], 1);
  const up = solutions.find((s) => s.branch === 'elbow-up');
  const down = solutions.find((s) => s.branch === 'elbow-down');
  return nearVec(up.q, [PI / 2, -PI / 2]) && nearVec(down.q, [0, PI / 2]);
});
check('ik: unreachable', () => ik([3, 0], 1).length === 0);

check('pinv: diagonal', () => {
  const m = pinv([[2, 0], [0, 4]], 1e-6);
  return nearVec(m[0], [0.5, 0], 1e-5) && nearVec(m[1], [0, 0.25], 1e-5);
});
check('pinv: bounded at a singularity (≤ 1/(2λ))', () =>
  pinv(jacobian([0.5, 0], 1), 0.1).flat().every((x) => Number.isFinite(x) && Math.abs(x) <= 5 + 1e-9));
check('pinv: matches the exact inverse when healthy', () => {
  const J = jacobian([0.5, 1.2], 1);
  const m = pinv(J, 1e-6);
  const d = det2(J);
  return near(m[0][0], J[1][1] / d, 1e-5) && near(m[1][0], -J[1][0] / d, 1e-5);
});

const reach = (q0, target) => {
  let q = q0;
  for (let i = 0; i < 1000; i++) q = diffIkStep(q, target, [0, 0], 5, 0.01, 1).q;
  return Math.hypot(...[0, 1].map((i) => fk(q, 1)[i] - target[i]));
};
check('diffIkStep: converges', () => reach([0.3, 0.8], fk([0.5, 1.0], 1)) < 1e-3);
check('diffIkStep: leaves an exactly singular start', () => reach([0.3, 0], [1.5, 0.5]) < 1e-2);

check('distPointSegment: projects inside', () => near(distPointSegment([1, 1], [0, 0], [2, 0]), 1));
check('distPointSegment: clamps to the end', () => near(distPointSegment([3, 0], [0, 0], [2, 0]), 1));
check('distPointSegment: clamps to the start', () => near(distPointSegment([-1, 1], [0, 0], [2, 0]), Math.SQRT2));
check('distPointSegment: degenerate segment', () => near(distPointSegment([1, 0], [1, 0], [1, 0]), 0));

check('armHitsCircle: arm through the centre', () => armHitsCircle([1.1, 0], 1, [0.55, 1.25], 0.28));
check('armHitsCircle: arm straight up misses', () => !armHitsCircle([PI / 2, 0], 1, [0.55, 1.25], 0.28));
check('armHitsCircle: arm along +x misses', () => !armHitsCircle([0, 0], 1, [0.55, 1.25], 0.28));

check('midpointJacobian: value', () => {
  try {
    const J = midpointJacobian([0, 0], 1);
    return nearVec(J[0], [0, 0]) && nearVec(J[1], [1.5, 0.5]);
  } catch { return false; }
});
check('midpointJacobian: matches a finite difference', () => {
  try {
    const q = [0.4, -0.9], l = 1.2, h = 1e-6;
    const J = midpointJacobian(q, l);
    const base = midpoint(q, l);
    return [0, 1].every((col) => {
      const qh = [...q]; qh[col] += h;
      const d = midpoint(qh, l);
      return near((d[0] - base[0]) / h, J[0][col], 1e-4) && near((d[1] - base[1]) / h, J[1][col], 1e-4);
    });
  } catch { return false; }
});

process.exit(failures ? 1 : 0);
