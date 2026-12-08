"use client";

import { type ThreeEvent, useLoader } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { deformMannequin } from "@/lib/body/deform";
import {
  type BodyShape,
  type WidthKey,
  HEIGHT_LIMITS,
  WIDTH_LIMITS,
  baseHalfWidth,
  clamp,
  regionAt,
} from "@/lib/body/shape";

const MODEL_URL = "/models/mannequin.glb";
const FRONT_PLANE = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

type Mannequin = {
  geometry: THREE.BufferGeometry;
  base: Float32Array;
  armWeights: ArrayLike<number>;
};

/** Takes the mannequin mesh out of the loaded file and keeps a copy of its original shape. */
function prepareMannequin(gltf: { scene: THREE.Object3D }): Mannequin {
  let source: THREE.BufferGeometry | null = null;
  gltf.scene.traverse((object) => {
    if (!source && object instanceof THREE.Mesh) source = object.geometry as THREE.BufferGeometry;
  });
  if (!source) throw new Error("The mannequin model has no mesh.");
  const geometry = (source as THREE.BufferGeometry).clone();
  const position = geometry.getAttribute("position");
  const armWeight = geometry.getAttribute("_armweight");
  return {
    geometry,
    base: new Float32Array(position.array as ArrayLike<number>),
    armWeights: armWeight ? (armWeight.array as ArrayLike<number>) : new Float32Array(position.count),
  };
}

// three.js geometry is meant to be changed in place, so this lives outside the
// component, where React's rules about not changing hook values don't apply.
function applyShape(mannequin: Mannequin, body: BodyShape) {
  const position = mannequin.geometry.getAttribute("position") as THREE.BufferAttribute;
  deformMannequin(mannequin.base, mannequin.armWeights, body, position.array as Float32Array);
  position.needsUpdate = true;
  // Clicks are found with the bounds, so keep them up to date.
  mannequin.geometry.computeBoundingBox();
  mannequin.geometry.computeBoundingSphere();
}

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
  const gltf = useLoader(GLTFLoader, MODEL_URL);
  const mannequin = useMemo(() => prepareMannequin(gltf), [gltf]);
  const drag = useRef<Drag | null>(null);

  useEffect(() => applyShape(mannequin, body), [mannequin, body]);
  useEffect(() => () => mannequin.geometry.dispose(), [mannequin]);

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
    <mesh
      geometry={mannequin.geometry}
      renderOrder={0}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    >
      <meshPhysicalMaterial color={body.skinTone} roughness={0.5} clearcoat={0.15} clearcoatRoughness={0.5} />
    </mesh>
  );
}
