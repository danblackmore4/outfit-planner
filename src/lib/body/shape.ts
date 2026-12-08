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

/**
 * A horizontal slice through a body part: centre x, half-width rx, and how far
 * the surface reaches forward (rz) and backward (rb) from the centre.
 */
export type Slice = { y: number; cx: number; rx: number; rz: number; rb: number };

function slice(y: number, rx: number, rz: number, rb = rz, cx = 0): Slice {
  return { y, cx, rx, rz, rb };
}

/**
 * Key slices of the mannequin's torso, from the closed base between the legs up
 * through the neck (the top ends inside the head). Shaped like a fashion
 * mannequin: sloped shoulders, defined bust and waist, rounded seat.
 */
export function torsoKeys(shape: BodyShape): Slice[] {
  const H = shape.height;
  const { hips, waist, bust, shoulders } = shape;
  const hip = BASE.hips * hips;
  const sh = BASE.shoulders * shoulders;
  return [
    slice(0.44 * H, hip * 0.2, 0.02, 0.03),
    slice(0.455 * H, hip * 0.62, 0.055, 0.075),
    slice(LANDMARKS.crotch * H, hip * 0.84, 0.072, 0.098),
    slice(0.495 * H, hip * 0.96, 0.08, 0.112),
    slice(LANDMARKS.hip * H, hip, 0.082, 0.108),
    slice(0.57 * H, hip * 0.45 + BASE.waist * waist * 0.6, 0.078, 0.085),
    slice(LANDMARKS.waist * H, BASE.waist * waist, 0.072 * Math.sqrt(waist), 0.072 * Math.sqrt(waist)),
    slice(0.665 * H, BASE.bust * bust * 0.9, 0.082, 0.078),
    slice(LANDMARKS.bust * H, BASE.bust * bust, 0.1 + 0.03 * (bust - 1), 0.08),
    slice(0.76 * H, sh * 0.84, 0.085, 0.08),
    slice(0.795 * H, sh * 0.92, 0.068, 0.072),
    slice(LANDMARKS.shoulder * H, sh * 0.8, 0.058, 0.064),
    slice(0.842 * H, sh * 0.46, 0.05, 0.052),
    slice(0.862 * H, 0.05, 0.045, 0.046),
    slice(0.89 * H, 0.043, 0.042, 0.042),
    slice(0.905 * H, 0.042, 0.04, 0.04),
  ];
}

/** Distance of each leg's centre line from the body's centre line, at the hip. */
export function legOffset(shape: BodyShape): number {
  return BASE.hips * shape.hips * 0.5;
}

/** Key slices of one leg (side 1 is the right; -1 mirrors it) from inside the foot up into the pelvis. */
export function legKeys(shape: BodyShape, side: 1 | -1 = 1): Slice[] {
  const H = shape.height;
  const top = legOffset(shape) * side;
  // Knees and ankles sit a little closer together than the hips, as in a natural stance.
  const low = top * 0.88;
  const l = shape.legs;
  return [
    slice(0.02 * H, BASE.ankle * 0.95, 0.03, 0.03, low),
    slice(LANDMARKS.ankle * H, BASE.ankle, BASE.ankle, BASE.ankle, low),
    slice(0.11 * H, BASE.calf * l * 0.78, 0.036 * l, 0.042 * l, low),
    slice(LANDMARKS.calf * H, BASE.calf * l, 0.04 * l, 0.056 * l, low + (top - low) * 0.15),
    slice(0.245 * H, BASE.knee * l * 1.02, 0.042 * l, 0.045 * l, low + (top - low) * 0.3),
    slice(LANDMARKS.knee * H, BASE.knee * l, 0.046 * l, 0.042 * l, low + (top - low) * 0.38),
    slice(0.36 * H, BASE.thigh * l * 0.82, 0.058 * l, 0.06 * l, low + (top - low) * 0.65),
    slice((LANDMARKS.crotch - 0.03) * H, BASE.thigh * l, 0.07 * l, 0.072 * l, top * 0.97),
    slice((LANDMARKS.hip - 0.01) * H, BASE.thigh * l * 1.02, 0.07 * l, 0.075 * l, top),
  ];
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Smooth (Catmull-Rom) interpolation between key slices at height y. Exact at each key. */
export function sliceAt(keys: Slice[], y: number): Slice {
  if (y <= keys[0].y) return { ...keys[0], y };
  const last = keys[keys.length - 1];
  if (y >= last.y) return { ...last, y };
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (y >= a.y && y <= b.y) {
      const before = keys[Math.max(0, i - 1)];
      const after = keys[Math.min(keys.length - 1, i + 2)];
      const t = (y - a.y) / (b.y - a.y);
      const field = (k: "cx" | "rx" | "rz" | "rb") => catmullRom(before[k], a[k], b[k], after[k], t);
      return {
        y,
        cx: field("cx"),
        rx: Math.max(0.001, field("rx")),
        rz: Math.max(0.001, field("rz")),
        rb: Math.max(0.001, field("rb")),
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
