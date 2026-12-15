import * as T from "three";
export type P = [number, number, number];
export const { sin, cos, PI } = Math;
export const tau = 2 * PI;
export function surface(fn: (a: number, t: number) => P, n = 64, m = 28) {
  const g = new T.BufferGeometry(),
    pos: number[] = [],
    idx: number[] = [];
  for (let j = 0; j <= m; j++)
    for (let i = 0; i < n; i++) {
      pos.push(...fn((i * tau) / n, j / m));
      const k = j * n + i,
        l = j * n + ((i + 1) % n);
      if (j < m) idx.push(k, l, k + n, l, l + n, k + n);
    }
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function strand(
  points: P[],
  r: number,
  shape = (t: number) => 1 + 0 * t,
  flat = 1,
) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const n = points.length * 5,
    frames = curve.computeFrenetFrames(n, false);
  return surface(
    (a, t) => {
      const i = Math.round(t * n),
        w = r * shape(t);
      return curve
        .getPointAt(t)
        .addScaledVector(frames.normals[i], w * cos(a))
        .addScaledVector(frames.binormals[i], w * sin(a) * flat)
        .toArray();
    },
    12,
    n,
  );
}

// Elliptical cross-section transported along the spline, with a gentle twist.
export function ribbon(points: P[], w: number, phase: number) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const steps = 64,
    n = 20,
    frames = path.computeFrenetFrames(steps, false);
  const colors: number[] = [];
  const lilac = new T.Color("#9251ed"),
    pink = new T.Color("#ffafff"),
    aqua = new T.Color("#71edff");
  const g = surface(
    (a, t) => {
      const i = Math.round(t * steps),
        angle = phase + 0.79 * sin(6 * t + phase) + t * 2;
      const width =
        w *
        (0.911 + 0.21 * sin(12 * t + phase)) *
        Math.sqrt(Math.max(0, 1 - t ** 15));
      const u = width * cos(a),
        v = width * 0.827 * sin(a);
      const c = lilac
        .clone()
        .lerp(pink, 0.225 + 0.208 * sin(8 * t + phase) + 0.15 * cos(a))
        .lerp(phase % 2 < 1 ? aqua : pink, t ** 3);
      colors.push(c.r, c.g, c.b);
      return path
        .getPointAt(t)
        .addScaledVector(frames.normals[i], u * cos(angle) - v * sin(angle))
        .addScaledVector(frames.binormals[i], v * cos(angle) + u * sin(angle))
        .toArray();
    },
    n,
    steps,
  );
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return g;
}

// A single continuous skin across all three phalanges.
export function finger(length: number, material: T.Material) {
  const ids: number[] = [],
    weights: number[] = [];
  const g = surface(
    (a, t) => {
      const d = t * (length * 3 + 0.067) - 0.031;
      const segment = T.MathUtils.clamp(d / length - 0.5, 0, 2);
      const start = Math.floor(segment),
        blend = segment - start;
      ids.push(start, Math.min(2, start + 1), 0, 0);
      weights.push(1 - blend, blend, 0, 0);
      const cap = Math.max(0, -d / 0.031, (d - length * 3) / 0.036);
      const r = (0.047 - 0.011 * t) * Math.sqrt(Math.max(0, 1 - cap * cap));
      return [r * sin(a), -d, r * cos(a)];
    },
    16,
    30,
  );
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(ids, 4));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  const skin = new T.SkinnedMesh(g, material);
  skin.frustumCulled = false;
  return skin;
}

// Follow the contour of a comma-shaped lock. Its wide axis rotates with the
// tangent rather than staying horizontal at the curled tip.
export function curl(points: P[], size: number) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  return surface(
    (a, t) => {
      const center = path.getPoint(t),
        dir = path.getTangent(t);
      const normal = new T.Vector3(-dir.y, dir.x, 0).normalize();
      const binormal = normal.clone().cross(dir).normalize();
      const width =
        size *
        Math.sqrt(Math.min(1, t * 6)) *
        (1 - 0.57 * t) *
        Math.sqrt(Math.max(0, 1 - t ** 3));
      return center
        .addScaledVector(normal, width * cos(a))
        .addScaledVector(binormal, width * 0.63 * sin(a))
        .toArray();
    },
    24,
    40,
  );
}
