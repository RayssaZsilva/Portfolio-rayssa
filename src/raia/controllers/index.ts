import {
  states,
  expressions,
  faces,
  ranks,
  limits,
  type Source,
  type Behavior,
  type Emotion,
} from "./behavior.ts";
export * from "./behavior.ts";
export const animations = [
  "idle",
  "wave",
  "think",
  "speak",
  "celebrate",
  "curious",
  "point",
  "goodbye",
  "smile",
  "lookAt",
  "listen",
] as const;
export type Animation = (typeof animations)[number];

export type Direction = "left" | "right";
export interface Command {
  message?: string;
  emotion?: Emotion;
  animation?: Animation;
  action?: null | { type: "point"; direction: Direction };
}
export function valid(c: unknown): c is Command {
  if (!c || typeof c !== "object" || Array.isArray(c)) return false;
  const o = c as Command,
    a = o.action;
  return (
    Object.keys(o).length > 0 &&
    Object.keys(o).every((k) =>
      ["message", "animation", "emotion", "action"].includes(k),
    ) &&
    (o.message === undefined ||
      (typeof o.message === "string" && o.message.length <= 500)) &&
    (o.animation === undefined || animations.includes(o.animation)) &&
    (o.emotion === undefined || expressions.includes(o.emotion)) &&
    (a == null ||
      (a.type === "point" && ["left", "right"].includes(a.direction)))
  );
}
export function createRaia() {
  let data = {
    animation: "wave" as Animation,
    emotion: "happy" as Emotion,
    state: "greeting" as Behavior,
    source: "ambient" as Source,
    intensity: 1,
    speed: 1,
    duration: 4,
    text: "",
    direction: "right" as Direction,
    tracking: true,
    floating: true,
    light: 1,
    quality: true,
    message:
      "Olá! Eu sou a raIA, assistente virtual da Rayssa. Como posso ajudar?",
    stamp: 0,
    view: 0,
    revision: 0,
  };
  const listeners = new Set<() => void>();
  const set = (patch: Partial<typeof data>) => {
    data = { ...data, ...patch };
    listeners.forEach((f) => f());
  };

  let quiet = 0,
    threshold = 25 + Math.random() * 15,
    elapsed = 0,
    level: number | null = null,
    speechIndex: number | null = null;
  const activity = () => {
    quiet = 0;
    if (data.source === "ambient" && data.state === "curious") play("idle");
  };
  function play(
    animation: Animation,
    source: Source = "manual",
    emotion?: Emotion,
    text = "",
    direction = data.direction,
  ) {
    if (ranks[source] < ranks[data.source]) return false;
    const state =
      animation === "smile"
        ? "happy"
        : animation === "lookAt"
          ? "listening"
          : (Object.keys(states) as Behavior[]).find(
              (k) => states[k] === animation,
            )!;
    elapsed = quiet = 0;
    level = null;
    speechIndex = null;
    set({
      animation,
      state,
      source: animation === "idle" && !emotion ? "ambient" : source,
      emotion: emotion ?? faces[state],
      direction,
      text,
      stamp: data.stamp + 1,
    });
    return true;
  }
  function transition(state: Behavior, source: Source = "agent") {
    return play(states[state], source);
  }
  function point(direction: Direction = "right") {
    return play("point", "manual", undefined, "", direction);
  }
  function run(c: unknown) {
    if (!valid(c)) return false;
    const animation = c.action ? "point" : c.animation;
    if (
      animation &&
      !play(animation, "agent", c.emotion, c.message, c.action?.direction)
    )
      return false;
    if (!animation && c.emotion && !play("idle", "agent", c.emotion))
      return false;
    if (c.message !== undefined) set({ message: c.message });
    return true;
  }
  function tick(dt: number, reduced: boolean) {
    // Browser playback events own the lifetime of a spoken phrase.
    if (data.animation === "speak" && speechIndex !== null) return;
    if (data.animation !== "idle" || data.source !== "ambient") {
      elapsed += dt;
      if (elapsed >= data.duration) play("idle");
    } else if (!reduced && (quiet += dt) >= threshold) {
      threshold = 42 + Math.random() * 34;
      transition("curious", "ambient");
    }
  }
  function tune(key: keyof typeof limits, value: number) {
    if (!Number.isFinite(value)) return;
    const [min, max] = limits[key];
    set({ [key]: Math.max(min, Math.min(max, value)) });
  }
  return {
    transition,
    tick,
    activity,
    tune,
    speechProgress: () => speechIndex === null ? null : speechIndex / Math.max(1, data.text.length),
    setSpeechIndex: (index: number) => {
      if (data.animation === "speak" && Number.isFinite(index)) speechIndex = index;
    },
    speechLevel: () => level,
    setSpeechLevel: (v: number | null) => {
      level =
        v === null || !Number.isFinite(v) ? null : Math.min(1, Math.max(0, v));
    },
    react: () => play("smile", "visitor", "surprised"),
    get: () => data,
    subscribe: (f: () => void) => {
      listeners.add(f);
      return () => {
        listeners.delete(f);
      };
    },
    play,
    point,
    run,
    wave: () => play("wave"),
    think: () => play("think"),
    speak: (text = "") => play("speak", "manual", undefined, text),
    smile: () => play("smile"),
    celebrate: () => play("celebrate"),
    sayGoodbye: () => play("goodbye"),
    setEmotion: (emotion: Emotion) => play("idle", "manual", emotion),
    showMessage: (message: string) => set({ message }),
    setCursorTracking: (tracking: boolean) => set({ tracking }),
    float: (floating: boolean) => set({ floating }),
    lighting: (light: number) => set({ light }),
    quality: (quality: boolean) => set({ quality }),
    turn: (view: number) => set({ view, revision: data.revision + 1 }),
  };
}
export type Raia = ReturnType<typeof createRaia>;
