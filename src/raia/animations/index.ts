import { pose as expressions, articulation } from "./expressions.ts";
import * as T from "three";
import type { Raia } from "../controllers";
export function animate(root: T.Group, api: Raia) {
  const map: Record<string, T.Object3D> = {};
  root.traverse((o) => (map[o.name] = o));
  let nextBlink = 2.1 + Math.random(),
    clock = 0,
    strength = 1,
    speed = 1,
    eyes = 1,
    asym = 0,
    light = 1;
  let stamp = -1,
    time = 0,
    age = 0;
  return (
    dt: number,
    _camera: T.Camera,
    pointer: T.Vector2,
    hover: boolean,
    reduced: boolean,
    hasPointer = true,
  ) => {
    api.tick(dt, reduced);
    const state = api.get();
    strength = T.MathUtils.damp(strength, state.intensity, 6, dt);
    speed = T.MathUtils.damp(speed, state.speed, 6, dt);
    if (stamp !== state.stamp) {
      stamp = state.stamp;
      age = 0;
    }
    age += dt;
    time += reduced ? 0 : dt * speed;
    clock += dt;
    const a = state.animation,
      wave = a === "wave" || a === "goodbye",
      happy = a === "celebrate",
      speak = a === "speak",
      think = a === "think",
      curious = a === "curious",
      listen = a === "listen",
      bye = a === "goodbye";
    const mix = (x: number, y: number) =>
      T.MathUtils.damp(x, y, reduced ? 30 : 7, dt);
    const { sin, cos } = Math,
      s = strength * (0.86 * sin(time * 2) + 0.14 * sin(time * 1.17)),
      tracking = hasPointer && (state.tracking || a === "lookAt");
    // Saturate each axis independently so a distant corner still moves both eyes.
    // The root yaw belongs exclusively to manual rotation and the original poses.
    const facing = tracking && !reduced ? Math.max(0, cos(root.rotation.y)) : 0;
    const x = Math.tanh(pointer.x * 1.35) * facing;
    const y = Math.tanh(pointer.y * 1.35) * facing;
    const { head, neck, torso, mouth } = map;
    root.position.y = mix(
      root.position.y,
      (state.floating ? 0.078 * s : 0) +
        (happy ? strength * 0.12 * (1 - cos(time * 5)) * 0.5 : 0),
    );
    const lean = wave || think || a === "point" ? 0.35 : 1;
    torso.rotation.y = T.MathUtils.damp(torso.rotation.y, x * 0.052 * lean, 4, dt);
    torso.rotation.x = T.MathUtils.damp(torso.rotation.x, -y * 0.023 * lean, 4, dt);
    torso.scale.y = 1 + s * 0.007;
    if (map.fringe) map.fringe.rotation.z = 0.011 * sin(time * 1.91);
    if (map.dress) map.dress.rotation.y = 0.026 * sin(time * 1.58);
    neck.rotation.y = mix(neck.rotation.y, x * 0.089);
    head.rotation.y = mix(
      head.rotation.y,
      x * 0.215 + strength * 0.018 * sin(time * 0.83),
    );
    head.rotation.x = mix(
      head.rotation.x,
      -y * 0.135 +
        strength *
          ((hover ? -0.04 : 0) +
            (listen
              ? 0.058 + 0.023 * s
              : bye
                ? 0.042 * s
                : think
                  ? -0.045
                  : 0.012 * sin(time * 1.33))),
    );
    head.rotation.z = mix(
      head.rotation.z,
      strength *
        (think
          ? 0.18
          : curious
            ? -0.205
            : wave
              ? 0.123
              : listen
                ? -0.085
                : 0.052) +
        s * 0.022,
    );

    const face =
      state.source === "visitor" && age > 0.72
        ? "happy"
        : hover && state.source === "ambient" && a === "idle"
          ? "happy"
          : state.emotion;
    const [width, opening, height, lift] = expressions[face];
    const talking = face === "talking";
    const energy = articulation(
      time,
      state.text,
      api.speechProgress() ?? age / state.duration,
      api.speechLevel(),
    );
    mouth.scale.y = mix(
      mouth.scale.y,
      talking ? 0.31 + 0.99 * energy : opening,
    );
    mouth.scale.x = mix(
      mouth.scale.x,
      talking ? width + 0.09 * (0.5 - energy) : width,
    );
    mouth.userData.sync?.();
    eyes = mix(eyes, height);
    asym = mix(asym, lift);
    if (clock > nextBlink + 0.13) nextBlink = clock + 2.6 + Math.random() * 3.2;
    const blink = reduced
      ? 1
      : T.MathUtils.smoothstep(Math.abs(clock - nextBlink), 0, 0.112);
    for (const i of [-1, 1]) {
      const at = i === 1,
        up = at && wave,
        pose = at && think,
        point = a === "point" && at === (state.direction === "right");
      const rot = (key: string, axis: "x" | "y" | "z", v: number) => {
        const r = map[key + i].rotation;
        const base =
          key === "arm"
            ? axis === "z"
              ? i * 0.455
              : -0.16
            : key === "elbow"
              ? axis === "x"
                ? -0.33
                : axis === "z"
                  ? i * 0.37
                  : 0
              : key === "wrist"
                ? -i * 0.099
                : 0;
        const gain = ["arm", "elbow", "wrist", "hand"].includes(key)
          ? Math.min(1.06, strength)
          : 1;
        r[axis] = mix(r[axis], base + (v - base) * gain);
      };
      map["lid" + i].scale.y = Math.max(0.012, blink) * (eyes + i * asym);
      map["lid" + i].userData.sync?.();
      const eye = map["eye" + i];
      eye.position.x = mix(eye.position.x, x * 0.046);
      eye.position.y = mix(eye.position.y, y * 0.038);
      rot(
        "arm",
        "z",
        i *
          (up
            ? 0.97
            : pose
              ? 0.43
              : happy
                ? 1.38
                : point
                  ? 1.57
                  : speak
                    ? 0.7 + i * s * 0.24
                    : wave
                      ? 0.63 + 0.023 * s
                      : 0.455 + 0.039 * s),
      );
      rot("arm", "x", pose ? -0.94 : up ? -1.145 : -0.16);
      rot(
        "elbow",
        "z",
        i *
          (up
            ? 0.652 + 0.063 * sin(time * 7)
            : pose
              ? -0.5
              : happy
                ? 0.9
                : point
                  ? 0
                  : wave
                    ? 0.376
                    : 0.37),
      );
      rot(
        "elbow",
        "x",
        pose ? -2.09 : speak ? -0.85 + s * 0.35 : up ? -0.238 : -0.33,
      );
      rot("elbow", "y", up ? -1.39 : pose ? -0.335 : 0);
      rot(
        "wrist",
        "z",
        up
          ? 0.213 + (bye ? 0.22 : 0.329) * sin(time * (bye ? 4.6 : 7))
          : pose
            ? -0.4
            : point
              ? 0
              : -i * 0.099,
      );
      rot("hand", "y", up ? -0.41 : 0);
      for (let k = 0; k < 5; k++)
        for (let b = 0; b < 3; b++) {
          const f = map["bend" + i + "_" + k + "_" + b];
          f.rotation.x = mix(
            f.rotation.x,
            point && k !== 0
              ? -0.95
              : pose
                ? -0.46
                : up || happy || point
                  ? 0
                  : -0.153,
          );
        }
      if (map["temple" + i])
        rot("temple", "z", 0.018 * sin(time * 1.74 + i * 0.87));
      rot("leg", "x", i === -1 ? -0.742 + s * 0.055 : 0.06);
      rot("leg", "z", -i * 0.021 - 0.155);
      rot("knee", "x", i === -1 ? 1.483 + 0.1 * s : 0.3);
      rot("ribbon", "z", 0.115 * sin(time * 1.6 + i));
    }
    for (let j = 0; j < 8; j++) {
      const o = map["sway" + j];
      const flow = map["flow" + j] as T.Mesh | undefined;
      if (flow?.morphTargetInfluences)
        flow.morphTargetInfluences[0] =
          0.5 +
          0.5 *
            Math.min(1, strength) *
            sin(time * (1.83 + 0.047 * j) + j * 0.87);
      o.rotation.x =
        -0.036 + strength * 0.079 * sin(time * (1.55 + 0.034 * j) + j);
      o.rotation.z =
        strength * 0.092 * cos(time * (1.82 - 0.039 * j) + j * 0.83);
    }
    light = mix(light, happy ? 1.38 : think ? 1 + 0.33 * s : 1);
    return state.light * light;
  };
}
