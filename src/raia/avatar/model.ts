import { junction, filaments } from "./junction.ts";
import { features, skull } from "./face.ts";
import * as T from "three";
import {
  surface,
  ribbon,
  curl,
  finger,
  strand,
  cos,
  sin,
  PI,
  tau,
  type P,
} from "../geometry/index.ts";
import { palette } from "../materials/index.ts";
export function model() {
  const root = new T.Group(),
    m = palette(),
    unit = new T.SphereGeometry(1, 36, 24);
  type M = keyof typeof m;
  type G = T.Object3D;
  function add<A extends G>(p: G, o: A, x = 0, y = 0, z = 0) {
    p.add(o);
    o.position.set(x, y, z);
    return o;
  }
  function joint(p: G, name: string, x = 0, y = 0, z = 0) {
    const o = add(p, new T.Group(), x, y, z);
    o.name = name;
    return o;
  }
  function mesh(p: G, c: M, g: T.BufferGeometry) {
    return add(p, new T.Mesh(g, m[c]));
  }
  function oval(
    p: G,
    c: M,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
  ) {
    const o = add(p, new T.Mesh(unit, m[c]), x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  function line(p: G, c: M, r: number, ...pts: P[]) {
    return mesh(p, c, strand(pts, r));
  }
  function ring(p: G, c: M, y: number, r: number, b = 0.014) {
    const o = mesh(p, c, new T.TorusGeometry(r, b, 8, 52));
    o.rotation.x = PI / 2;
    o.position.y = y;
    return o;
  }
  function armor(p: G, c: M, profile: number[][], depth = 1) {
    const path = new T.CatmullRomCurve3(
      profile.map(([y, r]) => new T.Vector3(r, y, 0)),
    );
    return mesh(
      p,
      c,
      surface(
        (a, t) => {
          const { x, y } = path.getPoint(t);
          return [x * sin(a), y, x * cos(a) * depth];
        },
        36,
        24,
      ),
    );
  }
  function logo(p: G, y: number, z: number, size: number) {
    const l = joint(p, "medusa", 0, y, z);
    l.scale.setScalar(size);
    line(
      l,
      "pink",
      0.065,
      [-1, 0, 0],
      [-0.8, 0.44, 0],
      [0, 1, 0],
      [0.8, 0.44, 0],
      [1, 0, 0],
      [0.72, -0.14, 0],
      [0.38, 0, 0],
      [0, -0.14, 0],
      [-0.38, 0, 0],
      [-0.72, -0.14, 0],
      [-1, 0, 0],
    );
    for (const i of [-1, 0, 1]) {
      line(
        l,
        "shine",
        0.05,
        [i * 0.42, -0.08, 0],
        [i * 0.44, -0.39, 0],
        [i * 0.61, i ? -0.68 : -0.95, 0],
      );
      if (i) oval(l, "shine", i * 0.33, 0.42, 0, 0.065, 0.105, 0.05);
    }
  }
  const body = joint(root, "torso"),
    neck = joint(body, "neck", 0, 0.2),
    head = joint(neck, "head", 0, 1.28);
  oval(neck, "dark", 0, 0.12, 0, 0.19, 0.3, 0.19);
  const cuirass = armor(
    body,
    "suit",
    [
      [0.24, 0.21],
      [0.05, 0.437],
      [-0.27, 0.487],
      [-0.67, 0.389],
      [-1, 0.475],
      [-1.34, 0.42],
      [-1.46, 0],
    ],
    0.8,
  );
  cuirass.name = "cuirass";
  armor(body, "shell", [
    [0.327, 0.172],
    [0.319, 0.24],
    [0.29, 0.265],
    [0.206, 0.27],
    [0.178, 0.254],
    [0.15, 0.2],
  ]);
  ring(body, "pink", 0.29, 0.266);
  oval(body, "cyan", 0, 0.235, 0.272, 0.059, 0.046, 0.031);
  for (const s of [-1, 1]) {
    const panel = joint(body, "panel");
    panel.rotation.y = s === 1 ? 0 : PI;
    logo(panel, -0.234, 0.409, 0.205);
    // Follow the exact torso cross-section instead of a straight chord.
    const pos = cuirass.geometry.attributes.position;
    function onPlate(x: number, y: number): P {
      for (let k = 36; k < pos.count; k += 36) {
        if (pos.getY(k) > y) continue;
        const t = (y - pos.getY(k)) / (pos.getY(k - 36) - pos.getY(k));
        const radius = T.MathUtils.lerp(pos.getZ(k), pos.getZ(k - 36), t) / 0.8;
        return [
          x,
          y,
          0.8 * Math.sqrt(Math.max(0, radius * radius - x * x)) + 0.007,
        ];
      }
      return [x, y, 0];
    }
    for (const i of [-1, 1]) {
      const wire = [
        [0.195, 0.136],
        [0.26, 0.058],
        [0.367, -0.103],
        [0.356, -0.318],
        [0.31, -0.424],
        [0.256, -0.536],
        [0.244, -0.72],
        [0.275, -0.872],
        [0.22, -0.934],
        [0, -1.04],
      ];
      line(panel, "trace", 0.009, ...wire.map(([x, y]) => onPlate(i * x, y)));
      line(
        panel,
        "pink",
        0.008,
        ...[
          [0.318, -0.54],
          [0.365, -0.628],
          [0.36, -0.775],
        ].map(([x, y]) => onPlate(i * x, y)),
      );
    }
  }

  mesh(head, "face", skull());
  features(head, m.trace, m.purple);
  for (let i = 0; i < 17; i++) {
    const a = 1.42 + (i * (tau - 2.84)) / 16,
      h = 0.83 + 0.13 * cos(5 * a);
    const lock = joint(head, "lock");
    lock.rotation.y = a;
    // Keep the temple locks intact. Follow the rounded backing at the nape.
    if (i >= 3 && i <= 13) {
      const center = cos(a - PI);
      const drop = 1.01 + 0.11 * center + 0.032 * cos(7 * a);
      const sweep = 0.085 * sin(a - PI);
      mesh(
        lock,
        i % 3 ? "hair" : "violet",
        strand(
          [
            [0, 0.87, 0.68],
            [0, 0.36, 1.06],
            [0.025, -0.14, 1.13],
            [0.04, -0.56, 1.16],
            [0.035 + sweep * 0.4, -0.88, 0.99],
            [0.025 + sweep, -drop, 0.77],
          ],
          0.213,
          (t) => Math.pow(sin(PI * t), 0.49),
        ),
      );
      continue;
    }
    mesh(
      lock,
      i % 3 ? "hair" : "violet",
      strand(
        [
          [0, 0.87, 0.68],
          [0, 0.36, 1.06],
          [0.04, -0.32, 1.13],
          [0.06, -h, 0.92],
          [0.286 * cos(3 * a), -h - 0.192, 0.94],
        ],
        0.235,
        (t) => Math.pow(sin(PI * t), 0.71),
      ),
    );
  }
  const fringe = joint(head, "fringe", 0, 0.084);
  // The fringe parts just to the right of centre.
  const locks = [
    [-0.89, -1.224, -0.197, 0.232],
    [-0.72, -1.035, -0.062, 0.26],
    [-0.414, -0.853, 0.15, 0.319],
    [-0.093, -0.53, 0.156, 0.289],
    [0.187, -0.261, 0.057, 0.308],
    [0.33, 0.014, 0.064, 0.226],
    [0.471, 0.214, 0.114, 0.195],
    [0.632, 1.009, 0.048, 0.26],
    [0.85, 1.23, 0.147, 0.246],
  ];
  locks.forEach(([x, tip, end, w], k) => {
    const dir = Math.sign(tip - x);
    function pt(px: number, y: number, z: number): P {
      return [px, y, z - 0.439 * px * px];
    }
    mesh(
      fringe,
      k === 2 || k === 5 || k === 7
        ? "orchid"
        : k === 0 || k === 8
          ? "violet"
          : "hair",
      curl(
        [
          pt(x * 0.65, 0.982, 0.425),
          pt(x * 0.86, 0.741, 0.922),
          pt(x, 0.43, 1.185),
          pt(x + 0.34 * (tip - x), end + 0.105, 1.258),
          pt(tip - 0.059 * dir, end, 1.27),
          pt(tip, end + 0.026, 1.281),
        ],
        w * 0.813,
      ),
    );
  });
  for (const i of [-1, 1]) {
    const side = joint(head, "temple" + i);
    // The forward locks turn in towards the cheek, then taper at the jaw.
    for (let j = 0; j < 3; j++) {
      const x = 1.019 + 0.11 * j,
        end = [-0.694, -0.931, -1.065][j],
        z = 0.744 - 0.102 * j;
      mesh(
        side,
        j === 0 ? "orchid" : "hair",
        curl(
          [
            [0.804 * i, 0.682, 0.484],
            [(x - 0.071) * i, 0.259, z],
            [x * i, -0.171, z + 0.017],
            [(x - 0.02) * i, end + 0.322, z + 0.012],
            [(x - 0.107) * i, end + 0.119, z + 0.039],
            [(x - 0.245 + 0.039 * j) * i, end, z + 0.058],
          ],
          0.193 + 0.009 * j,
        ),
      );
    }
    // Rounded side locks continue the fringe into the bob behind the temples.
    // Sweep in a local plane oriented along the contour of the skull.
    // Connect the temple to the original hair mass underneath the tips.
    oval(side, "hair", 1.049 * i, -0.408, 0.412, 0.224, 0.565, 0.237);
    const layer = joint(side, "sideHair" + i, 1.154 * i, 0, 0.288);
    layer.rotation.y = i * 1.17;
    for (const [j, end] of [-1.038, -0.954, -0.852].entries()) {
      const offset = (j - 1) * 0.216;
      mesh(
        layer,
        j === 1 ? "orchid" : "hair",
        curl(
          [
            [i * offset * 0.54, 0.696, -0.294],
            [i * (offset - 0.058), 0.296, 0.013],
            [i * offset, -0.145, 0.118],
            [i * (offset + 0.04), -0.499, 0.096],
            [i * (offset + 0.012), end + 0.186, -0.014],
            [i * (offset - 0.084), end, -0.111],
          ],
          0.251,
        ),
      );
    }
  }
  function veil(p: G, hat: boolean) {
    // The last two rings curl under the outer rim to form a rounded lip.
    const profile = new T.CatmullRomCurve3(
      (hat
        ? [
            [0, 2.202],
            [0.723, 2.088],
            [1.323, 1.766],
            [1.751, 1.287],
            [2.027, 0.73],
            [2.21, 0.416],
            [2.379, 0.194],
            [2.403, -0.073],
            [2.25, -0.287],
            [1.964, -0.298],
          ]
        : [
            [0.397, -0.715],
            [0.584, -0.836],
            [0.86, -1.02],
            [1.19, -1.215],
            [1.431, -1.407],
            [1.505, -1.552],
            [1.45, -1.698],
            [1.291, -1.701],
          ]
      ).map(([r, y]) => new T.Vector3(r, y, 0)),
    );
    const fn = (a: number, t: number): P => {
      const wave =
        cos((hat ? 6 : 7) * a - 1.02 + 0.24 * t) + 0.207 * sin(3 * a + 0.9);
      const { x, y } = profile.getPoint(t);
      const flare = T.MathUtils.smoothstep(
        t,
        hat ? 0.196 : 0.042,
        hat ? 0.736 : 0.856,
      );
      const r = x + (hat ? 0.042 : 0.057) * wave * flare;
      const lift = hat
        ? 0.692 * Math.max(0, cos(a)) ** 2 -
          0.088 +
          0.096 * wave +
          0.151 * Math.max(0, cos(a))
        : 0.105 * wave;
      return [r * sin(a), y + lift * flare, r * cos(a) * (hat ? 0.898 : 0.915)];
    };
    if (hat) {
      junction(head, fn, m.junction);
      filaments(head, fn);
    }
    // Wind the outside toward the camera. Transparent interior renders first.
    const shell = surface((a, t) => fn(-a, t), 160, 68);
    const uv: number[] = [];
    for (let j = 0; j <= 68; j++)
      for (let k = 0; k < 160; k++) uv.push(Math.sin((-tau * k) / 160), j / 68);
    shell.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    const sheet = mesh(p, hat ? "glass" : "skirt", shell);
    sheet.renderOrder = hat ? 3 : 1;
    const edge = mesh(
      p,
      "pink",
      new T.TubeGeometry(
        new T.CatmullRomCurve3(
          Array.from(
            { length: 112 },
            (_, j) => new T.Vector3(...fn((tau * j) / 112, hat ? 0.97 : 0.892)),
          ),
          true,
        ),
        224,
        0.012,
        10,
        true,
      ),
    );
    edge.renderOrder = 4;
    if (hat) return;
    for (let j = 0; j < 8; j++) {
      const a = ((j + 0.5) * PI) / 4;
      const path = Array.from({ length: 17 }, (_, k): P => {
        const [x, y, z] = fn(
          a + 0.041 * T.MathUtils.smoothstep(k, 5, 8),
          0.098 + 0.031 * k,
        );
        return [x * 1.008, y + 0.005, z * 1.008];
      });
      line(p, "trace", 0.014, ...path);
      oval(p, "shine", ...path[16], 0.034);
    }
  }
  veil(head, true);
  veil(joint(body, "dress"), false);
  for (let j = 0; j < 8; j++) {
    const a = 1.72 + (j * (tau - 3.44)) / 7;
    const tail = joint(head, "tail" + j);
    tail.rotation.y = a;
    const pivot = joint(tail, "sway" + j, 0, 0.41, 1.33);
    const length = [2.845, 2.078, 2.936, 2.255, 2.405, 2.853, 2.12, 2.726][j];
    const pts: P[] = Array.from({ length: 13 }, (_, k) => {
      const t = k / 12;
      return [
        0.225 * sin(7 * t + j),
        -length * t,
        Math.min(1, 3 * t) *
          (0.447 +
            0.323 * sin(10.28 * t + j * 0.98) +
            0.46 * t +
            (j === 7 ? 0.33 * t : j === 6 ? 0.43 * t : 0)),
      ];
    });
    const g = ribbon(pts, j % 3 === 1 ? 0.134 : 0.171, j);
    const offset = g.attributes.position.clone();
    for (let k = 0; k < offset.count; k++) {
      const t = -offset.getY(k) / length;
      offset.setZ(k, offset.getZ(k) + 0.228 * t * sin(7 * t + j));
      offset.setX(k, offset.getX(k) + 0.175 * t * cos(6 * t + j));
    }
    g.morphAttributes.position = [offset];
    mesh(pivot, "silk", g).name = "flow" + j;
  }
  for (const i of [-1, 1]) {
    const lower = joint(body, "ribbon" + i, i * 0.918, -1.333, -0.35);
    mesh(
      lower,
      "silk",
      ribbon(
        [
          [0, 0, 0],
          [0.045 * i, -0.39, 0.024],
          [-0.055 * i, -0.72, -0.035],
          [0.158 * i, -1.02, 0.05],
          [0.165 * i, -1.253, 0.092],
          [0.043 * i, -1.416, 0.114],
        ],
        0.142,
        i + 2,
      ),
    );
  }
  for (const i of [-1, 1]) {
    const arm = joint(body, "arm" + i, 0.493 * i, 0.024, 0.066);
    oval(arm, "dark", 0, 0, 0, 0.19, 0.191, 0.188);
    const cap = joint(arm, "pauldron", i * 0.061, 0.061, 0.041);
    cap.rotation.z = -i * 1.19;
    oval(cap, "shell", 0, 0.03, 0, 0.231, 0.127, 0.237);
    oval(cap, "halo", 0, 0.051, 0, 0.26, 0.148, 0.263).renderOrder = 1;
    ring(cap, "trace", 0.028, 0.247, 0.009);
    armor(arm, "suit", [
      [0.024, 0.146],
      [-0.114, 0.177],
      [-0.235, 0.162],
      [-0.344, 0.138],
      [-0.573, 0.119],
      [-0.679, 0.085],
    ]);
    armor(arm, "lav", [
      [-0.286, 0.137],
      [-0.318, 0.155],
      [-0.416, 0.158],
      [-0.604, 0.129],
      [-0.678, 0.103],
      [-0.689, 0.077],
    ]);
    const elbow = joint(arm, "elbow" + i, 0, -0.704);
    oval(elbow, "dark", 0, 0, 0, 0.108, 0.119, 0.108);
    armor(elbow, "shell", [
      [-0.016, 0.081],
      [-0.042, 0.118],
      [-0.128, 0.149],
      [-0.301, 0.173],
      [-0.5, 0.206],
      [-0.572, 0.211],
      [-0.617, 0.176],
      [-0.636, 0.132],
    ]);
    ring(elbow, "trace", -0.58, 0.208, 0.009);
    armor(elbow, "suit", [
      [-0.608, 0.126],
      [-0.65, 0.144],
      [-0.719, 0.126],
      [-0.762, 0.101],
    ]);
    const wrist = joint(elbow, "wrist" + i, 0, -0.727);
    oval(wrist, "suit", 0, 0, 0, 0.104, 0.104, 0.103);
    ring(wrist, "shell", -0.063, 0.091, 0.012);
    const hand = joint(wrist, "hand" + i, 0, -0.093);
    hand.scale.setScalar(0.94);
    armor(
      hand,
      "skin",
      [
        [0.039, 0.014],
        [-0.005, 0.105],
        [-0.106, 0.165],
        [-0.19, 0.178],
        [-0.25, 0.163],
        [-0.287, 0.066],
        [-0.29, 0],
      ],
      0.61,
    );
    oval(
      hand,
      "skin",
      0.087 * i,
      -0.134,
      0.043,
      0.084,
      0.132,
      0.063,
    ).rotation.z = 0.39 * i;
    for (let k = 0; k < 5; k++) {
      let base: G = joint(
        hand,
        "digit" + i + "_" + k,
        k === 4 ? i * 0.131 : -i * (k - 1.5) * 0.079,
        k === 4 ? -0.087 : -0.222,
        k === 4 ? 0.036 : 0,
      );
      base.rotation.z = k === 4 ? i * 0.78 : -i * (k - 1.5) * 0.225;
      const len = [0.088, 0.094, 0.084, 0.07, 0.073][k];
      const digit = base,
        bones: T.Bone[] = [];
      for (let b = 0; b < 3; b++) {
        const bone = add(base, new T.Bone(), 0, b ? -len : 0);
        bone.name = "bend" + i + "_" + k + "_" + b;
        bones.push(bone);
        base = bone;
      }
      const skin = finger(len, m.skin);
      digit.add(skin);
      digit.updateWorldMatrix(true, true);
      skin.bind(new T.Skeleton(bones));
    }
    const leg = joint(body, "leg" + i, i * 0.265, -1.24);
    armor(leg, "suit", [
      [0.1, 0.205],
      [-0.28, 0.244],
      [-0.65, 0.183],
      [-0.86, 0.147],
    ]);
    armor(leg, "lav", [
      [-0.423, 0.216],
      [-0.52, 0.229],
      [-0.771, 0.196],
      [-0.864, 0.176],
      [-0.937, 0.156],
      [-0.997, 0.083],
      [-1.022, 0],
    ]);
    const knee = joint(leg, "knee" + i, 0, -0.919);
    leg.scale.set(1.129, 1.039, 1.1);
    oval(knee, "lav", 0, 0.02, 0, 0.127, 0.105, 0.121);
    armor(knee, "purple", [
      [0.074, 0.144],
      [0.027, 0.186],
      [-0.046, 0.21],
      [-0.173, 0.232],
      [-0.371, 0.228],
      [-0.692, 0.182],
      [-0.785, 0.157],
      [-0.896, 0],
    ]);
    ring(knee, "pink", -0.053, 0.216, 0.009);
    for (const s of [-1, 1])
      line(
        knee,
        "trace",
        0.012,
        [0, -0.051, s * 0.216],
        [0.092 * i, -0.207, s * 0.222],
        [0.117 * i, -0.357, s * 0.201],
        [0.039 * i, -0.671, s * 0.19],
      );
    mesh(
      knee,
      "lav",
      surface(
        (a, t) => {
          const r = 0.189 * Math.sqrt(1 - t ** 2),
            sweep = 0.106 * t ** 2;
          return [
            r * sin(a),
            -0.707 + 0.049 * cos(2 * a) * (1 - t) - 0.49 * t,
            r * cos(a) + sweep,
          ];
        },
        44,
        28,
      ),
    );
  }
  return root;
}
