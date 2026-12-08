import * as THREE from "three";
import {
  type BodyShape,
  type Slice,
  LANDMARKS,
  armLine,
  legKeys,
  sliceAt,
  torsoKeys,
} from "./shape";

/**
 * Builds a smooth tube through a list of key slices, sampling `rows` slices
 * between the first and last key. Each slice is an ellipse.
 */
export function loft(keys: Slice[], rows = 48, segments = 40): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const y0 = keys[0].y;
  const y1 = keys[keys.length - 1].y;

  for (let r = 0; r <= rows; r++) {
    const s = sliceAt(keys, y0 + ((y1 - y0) * r) / rows);
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      positions.push(s.cx + Math.sin(a) * s.rx, s.y, Math.cos(a) * s.rz);
    }
  }

  const ring = segments + 1;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < segments; i++) {
      const a = r * ring + i;
      const b = a + ring;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A tapered tube between two points in the x/y plane, used for arms. */
function limb(
  from: [number, number],
  to: [number, number],
  radiusFrom: number,
  radiusTo: number,
): THREE.BufferGeometry {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const length = Math.hypot(x1 - x0, y1 - y0);
  const geometry = new THREE.CylinderGeometry(radiusFrom, radiusTo, length, 24, 8);
  // CylinderGeometry stands along +y; tilt it to point from `from` to `to`.
  const angle = Math.atan2(x1 - x0, y0 - y1);
  geometry.rotateZ(angle);
  geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  return geometry;
}

function ellipsoid(
  center: [number, number, number],
  radii: [number, number, number],
): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 32, 24);
  geometry.scale(...radii);
  geometry.translate(...center);
  return geometry;
}

/** All the pieces of the body, rebuilt whenever the shape changes. */
export function buildBodyParts(shape: BodyShape): THREE.BufferGeometry[] {
  const H = shape.height;
  const { shoulder, wrist } = armLine(shape);
  const headRadius = 0.075 + H * 0.012;
  const neckTop = LANDMARKS.neck * H;

  const parts: THREE.BufferGeometry[] = [
    loft(torsoKeys(shape)),
    loft(legKeys(shape, 1)),
    loft(legKeys(shape, -1)),
    // Neck and head
    limb([0, neckTop - 0.02], [0, neckTop + 0.06], 0.046, 0.042),
    ellipsoid([0, H - headRadius * 1.22, 0.005], [headRadius * 0.86, headRadius * 1.22, headRadius]),
  ];

  for (const side of [1, -1] as const) {
    const s: [number, number] = [shoulder[0] * side, shoulder[1]];
    const w: [number, number] = [wrist[0] * side, wrist[1]];
    parts.push(
      ellipsoid([s[0] * 0.97, s[1] - 0.012, 0], [0.046, 0.044, 0.045]),
      limb(s, w, 0.043, 0.026),
      ellipsoid([w[0] + 0.004 * side, w[1] - 0.045, 0], [0.027, 0.06, 0.016]),
    );
    const legX = legKeys(shape, side)[0].cx;
    parts.push(ellipsoid([legX, 0.035, 0.03], [0.04, 0.035, 0.11]));
  }

  return parts;
}
