// The user's body shape and the maths that turns it into measurements.
// All lengths are in metres. y = 0 is the floor, x = 0 is the centre line.

export type BodyShape = {
  /** Standing height in metres. */
  height: number;
  /** Width multipliers, where 1 is the default body. */
  shoulders: number;
  bust: number;
  waist: number;
  hips: number;
  legs: number;
  /** Skin colour as a CSS hex string. */
  skinTone: string;
};

/** The measurements a width slider controls. */
export type WidthKey = "shoulders" | "bust" | "waist" | "hips" | "legs";

export const WIDTH_KEYS: readonly WidthKey[] = ["shoulders", "bust", "waist", "hips", "legs"];

export const WIDTH_LIMITS = { min: 0.75, max: 1.4 } as const;
export const HEIGHT_LIMITS = { min: 1.45, max: 1.95 } as const;

export const SKIN_TONES = [
  "#f6dccb",
  "#eac3a6",
  "#d9a47e",
  "#c18660",
  "#a06a45",
  "#7d4f33",
  "#5c3a25",
  "#3f2819",
] as const;

export const DEFAULT_BODY: BodyShape = {
  height: 1.68,
  shoulders: 1,
  bust: 1,
  waist: 1,
  hips: 1,
  legs: 1,
  skinTone: SKIN_TONES[2],
};

/** Half-widths of the default body, in metres. */
const BASE = {
  shoulders: 0.2,
  bust: 0.155,
  waist: 0.13,
  hips: 0.175,
  thigh: 0.075,
  knee: 0.047,
  calf: 0.05,
  ankle: 0.033,
} as const;

/** Heights of body landmarks as a fraction of total height. */
export const LANDMARKS = {
  ankle: 0.045,
  calf: 0.18,
  knee: 0.28,
  crotch: 0.47,
  hip: 0.52,
  waist: 0.62,
  bust: 0.72,
  shoulder: 0.82,
  neck: 0.87,
} as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** A horizontal slice through a body part: centre x, half-width rx and half-depth rz. */
export type Slice = { y: number; cx: number; rx: number; rz: number };

/** Key slices of the torso from the crotch up to the neck. */
export function torsoKeys(shape: BodyShape): Slice[] {
  const H = shape.height;
  const s = shape;
  return [
    { y: LANDMARKS.crotch * H, cx: 0, rx: BASE.hips * s.hips * 0.88, rz: 0.095 },
    { y: LANDMARKS.hip * H, cx: 0, rx: BASE.hips * s.hips, rz: 0.11 },
    { y: LANDMARKS.waist * H, cx: 0, rx: BASE.waist * s.waist, rz: 0.088 * Math.sqrt(s.waist) },
    { y: LANDMARKS.bust * H, cx: 0, rx: BASE.bust * s.bust, rz: 0.1 * s.bust },
    { y: 0.795 * H, cx: 0, rx: BASE.shoulders * s.shoulders * 0.92, rz: 0.075 },
    { y: LANDMARKS.shoulder * H, cx: 0, rx: BASE.shoulders * s.shoulders * 0.82, rz: 0.065 },
    { y: 0.845 * H, cx: 0, rx: BASE.shoulders * s.shoulders * 0.45, rz: 0.05 },
    { y: LANDMARKS.neck * H, cx: 0, rx: 0.048, rz: 0.045 },
  ];
}

/** Distance of each leg's centre line from the body's centre line. */
export function legOffset(shape: BodyShape): number {
  return BASE.hips * shape.hips * 0.5;
}

/** Key slices of one leg (the right one; mirror cx for the left) from ankle to crotch. */
export function legKeys(shape: BodyShape, side: 1 | -1 = 1): Slice[] {
  const H = shape.height;
  const cx = legOffset(shape) * side;
  const l = shape.legs;
  return [
    { y: LANDMARKS.ankle * H, cx, rx: BASE.ankle, rz: BASE.ankle },
    { y: LANDMARKS.calf * H, cx, rx: BASE.calf * l, rz: BASE.calf * l },
    { y: LANDMARKS.knee * H, cx, rx: BASE.knee * l, rz: BASE.knee * l },
    { y: (LANDMARKS.crotch - 0.03) * H, cx, rx: BASE.thigh * l, rz: BASE.thigh * l },
    { y: (LANDMARKS.hip - 0.01) * H, cx, rx: BASE.thigh * l * 1.02, rz: BASE.thigh * l },
  ];
}

/** Smooth (cosine) interpolation between key slices at height y. */
export function sliceAt(keys: Slice[], y: number): Slice {
  if (y <= keys[0].y) return { ...keys[0], y };
  const last = keys[keys.length - 1];
  if (y >= last.y) return { ...last, y };
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (y >= a.y && y <= b.y) {
      const t = (y - a.y) / (b.y - a.y);
      const k = (1 - Math.cos(t * Math.PI)) / 2;
      return {
        y,
        cx: a.cx + (b.cx - a.cx) * k,
        rx: a.rx + (b.rx - a.rx) * k,
        rz: a.rz + (b.rz - a.rz) * k,
      };
    }
  }
  return { ...last, y };
}

/**
 * Half-width of the body's front silhouette at height y, ignoring the arms.
 * Clothes are stretched sideways by the ratio of this value between the
 * user's body and the default body.
 */
export function silhouetteHalfWidth(shape: BodyShape, y: number): number {
  const crotchY = LANDMARKS.crotch * shape.height;
  if (y >= crotchY) {
    return sliceAt(torsoKeys(shape), y).rx;
  }
  const leg = sliceAt(legKeys(shape), y);
  return leg.cx + leg.rx;
}

/** Where the arms hang: shoulder joint and wrist, for the right arm. */
export function armLine(shape: BodyShape): { shoulder: [number, number]; wrist: [number, number] } {
  const H = shape.height;
  const shoulderX = BASE.shoulders * shape.shoulders * 0.9;
  const hipX = BASE.hips * shape.hips;
  return {
    shoulder: [shoulderX, 0.81 * H],
    wrist: [Math.max(hipX + 0.06, shoulderX + 0.02), 0.485 * H],
  };
}

/** Which width a drag at height y on the body should change. */
export function regionAt(shape: BodyShape, y: number): WidthKey | "height" {
  const f = y / shape.height;
  if (f > 0.88) return "height";
  if (f > 0.775) return "shoulders";
  if (f > 0.67) return "bust";
  if (f > 0.575) return "waist";
  if (f > 0.4) return "hips";
  return "legs";
}

/** Default half-width for a width key, used to turn a drag distance into a multiplier change. */
export function baseHalfWidth(key: WidthKey): number {
  switch (key) {
    case "shoulders":
      return BASE.shoulders;
    case "bust":
      return BASE.bust;
    case "waist":
      return BASE.waist;
    case "hips":
      return BASE.hips;
    case "legs":
      return BASE.thigh * 2;
  }
}
