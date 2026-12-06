export interface Pt {
  x: number;
  y: number;
}

export const rad = (deg: number) => (deg * Math.PI) / 180;
/** Format a number for SVG output. */
export const f = (n: number) => +n.toFixed(2);

/** Point at `deg` degrees (math convention: counter-clockwise, y up) and radius `r` from `c`, in SVG coordinates. */
export function polar(c: Pt, r: number, deg: number): Pt {
  return { x: c.x + r * Math.cos(rad(deg)), y: c.y - r * Math.sin(rad(deg)) };
}

/** SVG arc path from angle a0 to a1 (degrees, math convention). a1 > a0 sweeps counter-clockwise on screen. */
export function arcPath(c: Pt, r: number, a0: number, a1: number): string {
  const s = polar(c, r, a0);
  const e = polar(c, r, a1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  const sweep = a1 > a0 ? 0 : 1;
  return `M ${f(s.x)} ${f(s.y)} A ${r} ${r} 0 ${large} ${sweep} ${f(e.x)} ${f(e.y)}`;
}

/** Forward kinematics of a 2-link planar arm drawn in SVG coordinates. Angles in degrees. */
export function fk2(base: Pt, l: number, t1: number, t2: number) {
  const elbow = polar(base, l, t1);
  const ee = polar(elbow, l, t1 + t2);
  return { base, elbow, ee, a1: t1, a2: t1 + t2 };
}

export interface RichSeg {
  t: string;
  sub: boolean;
  dy: number;
}

/**
 * Tiny inline markup for SVG text: `x_B` or `x_{ab}` renders a subscript.
 * Returns segments with the relative dy needed to enter/leave subscript position.
 */
export function richSegments(text: string, subDy = 4): RichSeg[] {
  const out: RichSeg[] = [];
  let buf = '';
  let prevSub = false;
  const push = (t: string, sub: boolean) => {
    if (!t) return;
    const dy = sub === prevSub ? 0 : sub ? subDy : -subDy;
    out.push({ t, sub, dy });
    prevSub = sub;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '_') {
      push(buf, false);
      buf = '';
      if (text[i + 1] === '{') {
        const end = text.indexOf('}', i + 2);
        push(text.slice(i + 2, end), true);
        i = end;
      } else {
        push(text[i + 1] ?? '', true);
        i += 1;
      }
    } else {
      buf += ch;
    }
  }
  push(buf, false);
  return out;
}
