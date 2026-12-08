"use client";

import { type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildBodyParts } from "@/lib/body/geometry";
import {
  type BodyShape,
  type WidthKey,
  HEIGHT_LIMITS,
  WIDTH_LIMITS,
  baseHalfWidth,
  clamp,
  regionAt,
} from "@/lib/body/shape";

const FRONT_PLANE = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

type Drag = {
  pointerId: number;
  region: WidthKey | "height";
  startX: number;
  startY: number;
  startValue: number;
};

type BodyModelProps = {
  body: BodyShape;
  onChange: (changes: Partial<BodyShape>) => void;
  onBackgroundClick: () => void;
};

/** The 3D mannequin. Drag sideways on a body part to widen or narrow it, or drag the head up and down to change height. */
export function BodyModel({ body, onChange, onBackgroundClick }: BodyModelProps) {
  const parts = useMemo(() => buildBodyParts(body), [body]);
  const drag = useRef<Drag | null>(null);

  // Free the old geometry's GPU memory whenever the body is rebuilt.
  useEffect(() => () => parts.forEach((g) => g.dispose()), [parts]);

  function pointOnPlane(e: ThreeEvent<PointerEvent>): THREE.Vector3 | null {
    return e.ray.intersectPlane(FRONT_PLANE, new THREE.Vector3());
  }

  function handleDown(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    onBackgroundClick();
    const p = pointOnPlane(e);
    if (!p) return;
    const region = regionAt(body, p.y);
    drag.current = {
      pointerId: e.pointerId,
      region,
      startX: Math.abs(p.x),
      startY: p.y,
      startValue: region === "height" ? body.height : body[region],
    };
    (e.target as Element).setPointerCapture(e.pointerId);
  }

  function handleMove(e: ThreeEvent<PointerEvent>) {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const p = pointOnPlane(e);
    if (!p) return;
    if (d.region === "height") {
      onChange({ height: clamp(d.startValue + (p.y - d.startY), HEIGHT_LIMITS.min, HEIGHT_LIMITS.max) });
    } else {
      const change = (Math.abs(p.x) - d.startX) / baseHalfWidth(d.region);
      onChange({ [d.region]: clamp(d.startValue + change, WIDTH_LIMITS.min, WIDTH_LIMITS.max) });
    }
  }

  function handleUp(e: ThreeEvent<PointerEvent>) {
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
  }

  return (
    <group
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    >
      {parts.map((geometry, i) => (
        <mesh key={i} geometry={geometry} renderOrder={0}>
          <meshPhysicalMaterial
            color={body.skinTone}
            roughness={0.6}
            clearcoat={0.35}
            clearcoatRoughness={0.45}
          />
        </mesh>
      ))}
    </group>
  );
}
