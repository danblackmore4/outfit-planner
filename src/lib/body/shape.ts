// The user's body shape and the maths that reshapes the mannequin to match it.
// All lengths are in metres. y = 0 is the floor, x = 0 is the centre line.

import { ARMPIT_Y, ARM_LINE, BODY_HALF_WIDTH, HAND_BOTTOM_Y } from "./mannequin-profile";

export type BodyShape = {
  /** Standing height in metres. */
  height: number;
  /** Width multipliers, where 1 is the default mannequin. */
  shoulders: number;
  bust: number;
  waist: number;
  hips: number;
  thighs: number;
  calves: number;
  /** The mannequin's finish: "chrome", or a skin colour as a CSS hex string. */
  skinTone: string;
};

/** The model's own polished finish, used by default. */
export const CHROME = "chrome";

/** The measurements a width slider controls. */
export type WidthKey = "shoulders" | "bust" | "waist" | "hips" | "thighs" | "calves";

export const WIDTH_KEYS: readonly WidthKey[] = ["shoulders", "bust", "waist", "hips", "thighs", "calves"];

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

/** The mannequin model is 1.68 m tall; other heights scale it. */
export const MODEL_HEIGHT = 1.68;

export const DEFAULT_BODY: BodyShape = {
  height: MODEL_HEIGHT,
  shoulders: 1,
  bust: 1,
  waist: 1,
  hips: 1,
  thighs: 1,
  calves: 1,
  skinTone: CHROME,
};

/** Where each measurement sits on the mannequin, as a fraction of its height. */
export const LANDMARKS = {
  knee: 0.28,
  crotch: 0.46,
  hip: 0.5,
  waist: 0.643,
  bust: 0.735,
  shoulder: 0.8,
  neck: 0.86,
} as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Linear lookup in a list of [x, y] points, eased between points so the body stays smooth. */
function easedLookup(points: readonly (readonly [number, number])[], x: number): number {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (x <= x1) return y0 + (y1 - y0) * smooth((x - x0) / (x1 - x0));
  }
  return points[points.length - 1][1];
}

/**
 * How much wider (or narrower) the body is than the default mannequin at a
 * given fraction of its height. Each slider controls its own band, and the
 * bands blend smoothly into each other. The neck and head never change.
 */
export function widthMultiplier(shape: BodyShape, fraction: number): number {
  const ankles = 1 + (shape.calves - 1) * 0.5;
  return easedLookup(
    [
      [0, ankles],
      [0.1, shape.calves],
      [0.24, shape.calves],
      [0.32, shape.thighs],
      [0.4, shape.thighs],
      [LANDMARKS.hip, shape.hips],
      [0.55, shape.hips],
      [LANDMARKS.waist, shape.waist],
      [LANDMARKS.bust, shape.bust],
      [LANDMARKS.shoulder, shape.shoulders],
      [0.835, shape.shoulders],
      [LANDMARKS.neck, 1],
    ],
    fraction,
  );
}

/** Depth changes a little less than width, so a wider body doesn't balloon forwards. */
export function depthMultiplier(shape: BodyShape, fraction: number): number {
  return 1 + (widthMultiplier(shape, fraction) - 1) * 0.8;
}

/** Half-width of the default mannequin's outline (arms excluded) at height y. */
export function modelHalfWidth(y: number): number {
  const i = clamp(y * 100, 0, BODY_HALF_WIDTH.length - 1);
  const lo = Math.floor(i);
  const hi = Math.min(lo + 1, BODY_HALF_WIDTH.length - 1);
  return BODY_HALF_WIDTH[lo] + (BODY_HALF_WIDTH[hi] - BODY_HALF_WIDTH[lo]) * (i - lo);
}

/**
 * Half-width of the body's front outline at height y, ignoring the arms.
 * Clothes are stretched sideways by the ratio of this value between the
 * user's body and the default mannequin.
 */
export function silhouetteHalfWidth(shape: BodyShape, y: number): number {
  const k = shape.height / MODEL_HEIGHT;
  return modelHalfWidth(y / k) * widthMultiplier(shape, y / shape.height);
}

/**
 * How far sideways the arm moves at height y on the default mannequin. At the
 * shoulder it moves with the shoulders; further down it also clears wider hips.
 */
export function armShift(shape: BodyShape, modelY: number): number {
  const atShoulder = modelHalfWidth(ARMPIT_Y) * (widthMultiplier(shape, ARMPIT_Y / MODEL_HEIGHT) - 1);
  const hipY = ARM_LINE.wrist[1];
  const atHip = modelHalfWidth(hipY) * (widthMultiplier(shape, hipY / MODEL_HEIGHT) - 1);
  const t = clamp((ARMPIT_Y - modelY) / (ARMPIT_Y - HAND_BOTTOM_Y), 0, 1);
  return atShoulder + (Math.max(atShoulder, atHip) - atShoulder) * smooth(t);
}

/** x of the arm's centre line at height y (right arm), for a body of this shape. */
export function armCenterX(shape: BodyShape, y: number): number {
  const k = shape.height / MODEL_HEIGHT;
  const modelY = y / k;
  const [sx, sy] = ARM_LINE.shoulder;
  const [wx, wy] = ARM_LINE.wrist;
  const t = clamp((sy - modelY) / (sy - wy), 0, 1);
  return sx + (wx - sx) * t + armShift(shape, modelY);
}

/** A part of the body the user can drag to reshape. */
export type BodySection = WidthKey | "height";

export const SECTIONS: readonly { key: BodySection; label: string; hint: string }[] = [
  { key: "height", label: "Height", hint: "Drag the head up or down" },
  { key: "shoulders", label: "Shoulders", hint: "Drag sideways" },
  { key: "bust", label: "Bust", hint: "Drag sideways" },
  { key: "waist", label: "Waist", hint: "Drag sideways" },
  { key: "hips", label: "Hips", hint: "Drag sideways" },
  { key: "thighs", label: "Thighs", hint: "Drag sideways" },
  { key: "calves", label: "Calves", hint: "Drag sideways" },
];

/** Which section a point at this fraction of the body's height belongs to. */
/**
 * Where each section starts, as a fraction of body height from the feet.
 * Sections run from their own start up to the next one's start (the head runs to 1).
 */
const SECTION_STARTS: readonly [BodySection, number][] = [
  ["height", 0.875],
  ["shoulders", 0.775],
  ["bust", 0.69],
  ["waist", 0.585],
  ["hips", 0.42],
  ["thighs", 0.29],
  ["calves", 0],
];

export function sectionAt(fraction: number): BodySection {
  for (const [key, start] of SECTION_STARTS) if (fraction > start) return key;
  return "calves";
}

/** The [bottom, top] of a section, as fractions of body height. */
export function sectionRange(key: BodySection): [number, number] {
  const index = SECTION_STARTS.findIndex(([k]) => k === key);
  const top = index === 0 ? 1.01 : SECTION_STARTS[index - 1][1];
  return [index === SECTION_STARTS.length - 1 ? -0.01 : SECTION_STARTS[index][1], top];
}

/** Which section a drag at height y on the body should change. */
export function regionAt(shape: BodyShape, y: number): BodySection {
  return sectionAt(y / shape.height);
}

/** Typical half-width for a width key, used to turn a drag distance into a multiplier change. */
export function baseHalfWidth(key: WidthKey): number {
  switch (key) {
    case "shoulders":
      return 0.19;
    case "bust":
      return 0.13;
    case "waist":
      return 0.115;
    case "hips":
      return 0.165;
    case "thighs":
      return 0.14;
    case "calves":
      return 0.12;
  }
}
