import type { Emotion } from "../controllers";
// Mouth width and opening, lid height and asymmetric lift.
export const pose: Record<Emotion, readonly [number, number, number, number]> =
  {
    neutral: [0.83, 0.77, 1, 0],
    happy: [1.11, 1.18, 0.91, 0],
    curious: [0.46, 0.93, 1, 0.045],
    thoughtful: [0.69, 0.48, 0.88, -0.03],
    surprised: [0.61, 1.29, 1.07, 0],
    focused: [0.79, 0.52, 0.92, 0],
    talking: [0.89, 0.76, 0.99, 0],
    farewell: [1.04, 1.04, 0.86, 0],
  };
export function articulation(
  t: number,
  text: string,
  progress: number,
  level: number | null,
) {
  if (level !== null) return level;
  const ch = text[Math.floor(progress * text.length)];
  if (ch && /[\s,.!?;:]/.test(ch)) return 0.04;
  const amplitude = !ch || /[aeiouáéíóúãõêô]/i.test(ch) ? 1 : 0.62;
  return (
    amplitude *
    (0.46 +
      0.33 * Math.sin(21 * t + 0.8 * Math.sin(4 * t)) +
      0.2 * Math.sin(12.3 * t))
  );
}
