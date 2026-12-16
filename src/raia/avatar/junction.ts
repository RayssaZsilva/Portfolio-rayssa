import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { surface, type P, tau } from "../geometry/index.ts";

type Bell = (angle: number, t: number) => P;
const { sin, cos, PI } = Math;

// Keep the volume beneath the locks. Above their roots the surface opens
// towards the inner wall, approaching the original bell tangentially.
export function junction(head: T.Group, bell: Bell, material: T.Material) {
  const profile = (a: number, t: number): P => {
    const angle = ((t / 0.4 - 1) * PI) / 2;
    if (t <= 0.4)
      return [
        1.36 * cos(angle) * sin(a),
        0.1 + 1.26 * sin(angle),
        1.15 * cos(angle) * cos(a) - 0.25,
      ];
    const u = (t - 0.4) / 0.321;
    const ripple = sin(5 * a + 0.42) + 0.25 * cos(8 * a);
    const root = new T.Vector3(1.36 * sin(a), 0.1, 1.15 * cos(a) - 0.25);
    const h = 0.59 + 0.076 * ripple;
    const stem = root.clone().add(new T.Vector3(0, h, 0));
    const join = 0.284 + 0.013 * ripple;
    if (u >= 1) {
      // Close the apex on the inner contour, shielding the skull from above.
      const v = (t - 0.721) / 0.279;
      const inner = bell(a, join * (1 - v));
      inner[1] -= 0.016 + 0.105 * v * v;
      return inner;
    }
    const end = new T.Vector3(...bell(a, join));
    const guide = new T.Vector3(...bell(a, 0.382 + 0.013 * ripple));
    const direction = guide.sub(end).multiplyScalar(0.64);
    const control = end.clone().add(direction);
    const point = new T.CubicBezierCurve3(root, stem, control, end).getPoint(u);
    point.y -= 0.016 * u;
    return point.toArray();
  };
  const g = surface(profile, 128, 68);
  const uv = [];
  for (let j = 0; j <= 68; j++)
    for (let i = 0; i < 128; i++) uv.push(i / 128, j / 68);
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const membrane = new T.Mesh(g, material);
  membrane.name = "junction";
  membrane.renderOrder = 1.5;
  head.add(membrane);
}

// Curves run inside the existing bell, each with a tapered branch and a
// small light node. One draw call for the whole network.
export function filaments(head: T.Group, bell: Bell) {
  const parts: T.BufferGeometry[] = [];
  const blue = new T.Color("#80daff"),
    pink = new T.Color("#f0a7ff");
  const locate = (a: number, t: number) => {
    const p = new T.Vector3(...bell(a, t));
    const inset = 0.027 + 0.042 * sin(PI * t * 2);
    return p.addScaledVector(new T.Vector3(p.x, p.y, p.z).normalize(), -inset);
  };
  for (let i = 0; i < 11; i++) {
    const angle = (i * tau) / 11 + 0.16 + 0.081 * sin(i * 13);
    const end = 0.022 + 0.092 * (0.5 + 0.5 * sin(i * 4.2));
    const color = blue.clone().lerp(pink, 0.49 + 0.42 * sin(i * 2.4));
    const main = (u: number) => [
      angle + 0.118 * sin(u * 6 + i * 0.91) + 0.14 * u,
      0.443 + u * (end - 0.443),
    ];
    const split = 0.46 + 0.123 * cos(i * 3.82);
    for (const branch of [false, true]) {
      const at = (u: number) => {
        const [a, t] = main(branch ? split + (0.86 - split) * u : u);
        return locate(
          a +
            (branch ? (0.26 * u + 0.046 * sin(5 * u)) * ((i % 2) * 2 - 1) : 0),
          t,
        );
      };
      const path = new T.CatmullRomCurve3(
        Array.from({ length: 16 }, (_, j) => at(j / 15)),
      );
      const geom = new T.TubeGeometry(
        path,
        40,
        branch ? 0.006 : 0.0088,
        6,
        false,
      );
      const cs: number[] = [];
      for (let j = 0; j <= 40; j++) {
        const u = j / 40,
          fade = branch ? 0.68 * (1 - u ** 4) : 0.92 * Math.min(1, u * 4);
        for (let k = 0; k < 7; k++)
          cs.push(color.r * fade, color.g * fade, color.b * fade);
      }
      geom.setAttribute("color", new T.Float32BufferAttribute(cs, 3));
      parts.push(geom);
      const node = new T.SphereGeometry(branch ? 0.014 : 0.022, 12, 8);
      node.translate(...at(branch ? 0 : 1).toArray());
      const tint = color.clone().multiplyScalar(branch ? 1.15 : 1.8);
      node.setAttribute(
        "color",
        new T.Float32BufferAttribute(
          Array.from({ length: node.attributes.position.count }, () =>
            tint.toArray(),
          ).flat(),
          3,
        ),
      );
      parts.push(node);
    }
  }
  const network = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      opacity: 0.835,
      depthWrite: false,
    }),
  );
  network.name = "neuralFibres";
  network.renderOrder = 2.5;
  head.add(network);
  for (const part of parts) part.dispose();
}
