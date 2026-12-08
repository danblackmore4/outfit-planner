import * as THREE from "three";
import { type BodyShape, type Slice, armLine, legKeys, sliceAt, torsoKeys } from "./shape";

/**
 * Builds a smooth tube through a list of key slices, sampling `rows` slices
 * between the first and last key. Each slice is an oval whose front and back
 * halves can reach different depths (for the bust, seat and calves).
 */
export function loft(keys: Slice[], rows = 96, segments = 48): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const y0 = keys[0].y;
  const y1 = keys[keys.length - 1].y;

  for (let r = 0; r <= rows; r++) {
    const s = sliceAt(keys, y0 + ((y1 - y0) * r) / rows);
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const c = Math.cos(a);
      positions.push(s.cx + Math.sin(a) * s.rx, s.y, c * (c >= 0 ? s.rz : s.rb));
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

/** A tapered limb between two points in the x/y plane. Joints are covered by spheres. */
function limb(
  from: [number, number],
  to: [number, number],
  radiusFrom: number,
  radiusTo: number,
): THREE.BufferGeometry {
  const [x0, y0] = from;
  const [x1, y1] = to;
  const length = Math.hypot(x1 - x0, y1 - y0);
  const geometry = new THREE.CylinderGeometry(radiusFrom, radiusTo, length, 32, 12, true);
  // CylinderGeometry stands along +y; tilt it to point from `from` to `to`.
  geometry.rotateZ(Math.atan2(x1 - x0, y0 - y1));
  geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  return geometry;
}

function ellipsoid(
  center: [number, number, number],
  radii: [number, number, number],
  tiltZ = 0,
): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 48, 32);
  geometry.scale(...radii);
  if (tiltZ) geometry.rotateZ(tiltZ);
  geometry.translate(...center);
  return geometry;
}

/** All the pieces of the mannequin, rebuilt whenever the shape changes. */
export function buildBodyParts(shape: BodyShape): THREE.BufferGeometry[] {
  const H = shape.height;
  const { shoulder, wrist } = armLine(shape);

  const parts: THREE.BufferGeometry[] = [
    loft(torsoKeys(shape)),
    loft(legKeys(shape, 1)),
    loft(legKeys(shape, -1)),
    // Faceless, egg-shaped head.
    ellipsoid([0, H - 0.108, 0.012], [0.074, 0.108, 0.09]),
  ];

  for (const side of [1, -1] as const) {
    const s: [number, number] = [shoulder[0] * side, shoulder[1]];
    const w: [number, number] = [wrist[0] * side, wrist[1]];
    // The elbow sits a little outward from the straight line, for a relaxed arm.
    const e: [number, number] = [(s[0] + w[0]) / 2 + 0.012 * side, (s[1] + w[1]) / 2 + 0.01];
    const angle = Math.atan2(w[0] - e[0], e[1] - w[1]);
    parts.push(
      ellipsoid([s[0] * 0.97, s[1] - 0.014, 0], [0.044, 0.042, 0.044]),
      limb(s, e, 0.042, 0.033),
      ellipsoid([e[0], e[1], 0], [0.033, 0.033, 0.033]),
      limb(e, w, 0.033, 0.024),
      ellipsoid([w[0], w[1], 0], [0.024, 0.024, 0.024]),
      // Paddle hand, palm facing the thigh, following the forearm's angle.
      ellipsoid(
        [w[0] + Math.sin(angle) * 0.065, w[1] - Math.cos(angle) * 0.065, 0.006],
        [0.02, 0.07, 0.042],
        angle,
      ),
    );
    // Mannequin foot: long and narrow, pointing forward.
    const legX = legKeys(shape, side)[0].cx;
    parts.push(ellipsoid([legX, 0.032, 0.035], [0.036, 0.032, 0.115]));
  }

  return parts;
}
