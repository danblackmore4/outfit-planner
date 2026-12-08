"use client";

import { type ThreeEvent, useLoader } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { deformMannequin } from "@/lib/body/deform";
import {
  type BodySection,
  type BodyShape,
  CHROME,
  HEIGHT_LIMITS,
  MODEL_HEIGHT,
  WIDTH_LIMITS,
  baseHalfWidth,
  clamp,
  regionAt,
  sectionRange,
} from "@/lib/body/shape";

const MODEL_URL = "/models/mannequin.glb";
const FRONT_PLANE = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
/** The tint a hovered section takes on. The accent pink, lightened so the shape still reads. */
const HIGHLIGHT = new THREE.Color("#f2a7c6");
const PLAIN = new THREE.Color("#ffffff");

type Mannequin = {
  geometry: THREE.BufferGeometry;
  base: Float32Array;
  armWeights: ArrayLike<number>;
  /** Each vertex's height on the unshaped model, as a fraction of its full height. */
  fractions: Float32Array;
  chrome: THREE.Material;
};

/** Takes the mannequin out of the loaded file, keeps a copy of its original shape, and labels each vertex's section. */
function prepareMannequin(gltf: { scene: THREE.Object3D }): Mannequin {
  let mesh: THREE.Mesh | null = null;
  gltf.scene.traverse((object) => {
    if (!mesh && object instanceof THREE.Mesh) mesh = object;
  });
  if (!mesh) throw new Error("The mannequin model has no mesh.");
  const source = mesh as THREE.Mesh;
  const geometry = (source.geometry as THREE.BufferGeometry).clone();
  const position = geometry.getAttribute("position");
  const armAttribute = geometry.getAttribute("_armweight");
  const armWeights = armAttribute ? (armAttribute.array as ArrayLike<number>) : new Float32Array(position.count);

  const fractions = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) fractions[i] = position.getY(i) / MODEL_HEIGHT;
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(position.count * 3).fill(1), 3));

  const chrome = (source.material as THREE.Material).clone();
  (chrome as THREE.MeshStandardMaterial).vertexColors = true;

  return { geometry, base: new Float32Array(position.array as ArrayLike<number>), armWeights, fractions, chrome };
}

// three.js geometry is meant to be changed in place, so these live outside the
// component, where React's rules about not changing hook values don't apply.
function applyShape(mannequin: Mannequin, body: BodyShape) {
  const position = mannequin.geometry.getAttribute("position") as THREE.BufferAttribute;
  deformMannequin(mannequin.base, mannequin.armWeights, body, position.array as Float32Array);
  position.needsUpdate = true;
  // Clicks are found with the bounds, so keep them up to date.
  mannequin.geometry.computeBoundingBox();
  mannequin.geometry.computeBoundingSphere();
}

/** Smoothly goes from 0 to 1 as x goes from edge0 to edge1. */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Half the width, in body fractions, of the soft edge around a highlighted section. */
const FADE = 0.012;

function paintHighlight(mannequin: Mannequin, section: BodySection | null) {
  const color = mannequin.geometry.getAttribute("color") as THREE.BufferAttribute;
  const [bottom, top] = section === null ? [2, 2] : sectionRange(section);
  const tint = new THREE.Color();
  for (let i = 0; i < color.count; i++) {
    const f = mannequin.fractions[i];
    // A soft fade at both edges hides the mesh's triangles, and the arms are left out.
    const weight =
      smoothstep(bottom - FADE, bottom + FADE, f) *
      (1 - smoothstep(top - FADE, top + FADE, f)) *
      (1 - smoothstep(0.3, 0.6, mannequin.armWeights[i]));
    tint.copy(PLAIN).lerp(HIGHLIGHT, weight);
    color.setXYZ(i, tint.r, tint.g, tint.b);
  }
  color.needsUpdate = true;
}

function setCursor(section: BodySection | null) {
  document.body.style.cursor = section === null ? "" : section === "height" ? "ns-resize" : "ew-resize";
}

type Drag = {
  pointerId: number;
  section: BodySection;
  startX: number;
  startY: number;
  startValue: number;
};

type BodyModelProps = {
  body: BodyShape;
  onChange: (changes: Partial<BodyShape>) => void;
  onBackgroundClick: () => void;
  onHoverSection: (section: BodySection | null) => void;
};

/** The 3D mannequin. Hover a section to see it highlighted, then drag it to reshape that part of the body. */
export function BodyModel({ body, onChange, onBackgroundClick, onHoverSection }: BodyModelProps) {
  const gltf = useLoader(GLTFLoader, MODEL_URL);
  const mannequin = useMemo(() => prepareMannequin(gltf), [gltf]);
  const drag = useRef<Drag | null>(null);
  const [hovered, setHovered] = useState<BodySection | null>(null);

  useEffect(() => applyShape(mannequin, body), [mannequin, body]);
  useEffect(() => paintHighlight(mannequin, hovered), [mannequin, hovered]);
  useEffect(() => {
    setCursor(hovered);
    onHoverSection(hovered);
  }, [hovered, onHoverSection]);
  useEffect(() => () => setCursor(null), []);
  useEffect(
    () => () => {
      mannequin.geometry.dispose();
      mannequin.chrome.dispose();
    },
    [mannequin],
  );

  /** The section under the pointer, or null over the arms. */
  function sectionUnder(e: ThreeEvent<PointerEvent>): BodySection | null {
    const face = e.face;
    if (face) {
      const w = mannequin.armWeights;
      if ((w[face.a] + w[face.b] + w[face.c]) / 3 > 0.5) return null;
    }
    return regionAt(body, e.point.y);
  }

  function pointOnPlane(e: ThreeEvent<PointerEvent>): THREE.Vector3 | null {
    return e.ray.intersectPlane(FRONT_PLANE, new THREE.Vector3());
  }

  function handleDown(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    onBackgroundClick();
    const section = sectionUnder(e);
    const p = pointOnPlane(e);
    if (!section || !p) return;
    drag.current = {
      pointerId: e.pointerId,
      section,
      startX: Math.abs(p.x),
      startY: p.y,
      startValue: section === "height" ? body.height : body[section],
    };
    setHovered(section);
    (e.target as Element).setPointerCapture(e.pointerId);
  }

  function handleMove(e: ThreeEvent<PointerEvent>) {
    const d = drag.current;
    if (!d) {
      setHovered(sectionUnder(e));
      return;
    }
    if (d.pointerId !== e.pointerId) return;
    const p = pointOnPlane(e);
    if (!p) return;
    if (d.section === "height") {
      onChange({ height: clamp(d.startValue + (p.y - d.startY), HEIGHT_LIMITS.min, HEIGHT_LIMITS.max) });
    } else {
      // Halved so a short drag makes a small change and the body never jumps.
      const change = (0.5 * (Math.abs(p.x) - d.startX)) / baseHalfWidth(d.section);
      onChange({ [d.section]: clamp(d.startValue + change, WIDTH_LIMITS.min, WIDTH_LIMITS.max) });
    }
  }

  function handleUp(e: ThreeEvent<PointerEvent>) {
    if (drag.current?.pointerId === e.pointerId) {
      drag.current = null;
      if (e.pointerType !== "mouse") setHovered(null);
    }
  }

  function handleLeave() {
    if (!drag.current) setHovered(null);
  }

  const isChrome = body.skinTone === CHROME;

  return (
    <mesh
      geometry={mannequin.geometry}
      material={isChrome ? mannequin.chrome : undefined}
      renderOrder={0}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onPointerLeave={handleLeave}
    >
      {!isChrome && (
        <meshPhysicalMaterial
          color={body.skinTone}
          vertexColors
          roughness={0.5}
          clearcoat={0.15}
          clearcoatRoughness={0.5}
        />
      )}
    </mesh>
  );
}
