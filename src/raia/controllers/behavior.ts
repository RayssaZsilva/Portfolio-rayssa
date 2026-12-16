export const states = {
  idle: "idle",
  greeting: "wave",
  listening: "listen",
  thinking: "think",
  speaking: "speak",
  curious: "curious",
  happy: "celebrate",
  pointing: "point",
  farewell: "goodbye",
} as const;
export type Behavior = keyof typeof states;
export const expressions = [
  "neutral",
  "happy",
  "curious",
  "thoughtful",
  "surprised",
  "focused",
  "talking",
  "farewell",
] as const;
export type Emotion = (typeof expressions)[number];
export const faces: Record<Behavior, Emotion> = {
  idle: "neutral",
  greeting: "happy",
  listening: "focused",
  thinking: "thoughtful",
  speaking: "talking",
  curious: "curious",
  happy: "happy",
  pointing: "focused",
  farewell: "farewell",
};
export const ranks = { ambient: 0, visitor: 1, agent: 2, manual: 3 };
export type Source = keyof typeof ranks;
export const limits = {
  intensity: [0.25, 1.25],
  speed: [0.5, 1.75],
  duration: [1, 12],
} as const;
