"use client";

import { type ThreeEvent, useLoader } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { BodyShape } from "@/lib/body/shape";
import { fitPoint, fittedSpan } from "@/lib/clothing/fit";
import type { Garment } from "@/lib/clothing/garments";
import type { ItemTransform, PlacedItem } from "@/lib/outfit/outfit";

const FRONT_PLANE = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const COLUMNS = 24;
const ROWS = 72;

/** A flat grid over the image, with every vertex moved onto the user's body shape. */
function buildFittedPlane(garment: Garment, body: BodyShape, centerY: number): THREE.BufferGeometry {
  const { x0, x1, y0, y1 } = garment.region;
  const geometry = new THREE.PlaneGeometry(x1 - x0, y1 - y0, COLUMNS, ROWS);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) + (x0 + x1) / 2;
    const y = position.getY(i) + (y0 + y1) / 2;
    const [fx, fy] = fitPoint(x, y, body);
    position.setXY(i, fx, fy - centerY);
  }
  position.needsUpdate = true;
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * Reads the image's pixels once, so clicks on see-through parts can pass to
 * whatever is behind. Returns a function from texture coordinates to opacity (0 to 1).
 */
function createAlphaSampler(texture: THREE.Texture): (uv: THREE.Vector2) => number {
  const image = texture.image as HTMLImageElement;
  const width = 256;
  const height = Math.max(1, Math.round((image.height / image.width) * width));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return () => 1;
  ctx.drawImage(image, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  return (uv) => {
    const px = Math.min(width - 1, Math.max(0, Math.floor(uv.x * width)));
    const py = Math.min(height - 1, Math.max(0, Math.floor((1 - uv.y) * height)));
    return data[(py * width + px) * 4 + 3] / 255;
  };
}

// three.js objects are meant to be changed in place, so this lives outside the
// component, where React's rules about not changing hook values don't apply.
function configureTexture(texture: THREE.Texture) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
}

type GarmentLayerProps = {
  garment: Garment;
  item: PlacedItem;
  body: BodyShape;
  order: number;
  selected: boolean;
  cutY: number | null;
  onSelect: () => void;
  onTransform: (changes: Partial<ItemTransform>) => void;
};

export function GarmentLayer({ garment, item, body, order, selected, cutY, onSelect, onTransform }: GarmentLayerProps) {
  const texture = useLoader(THREE.TextureLoader, garment.src);
  const isOpaqueAt = useMemo(() => createAlphaSampler(texture), [texture]);
  const drag = useRef<{ pointerId: number; start: THREE.Vector3; startX: number; startY: number } | null>(null);

  useEffect(() => configureTexture(texture), [texture]);

  const centerY = fittedSpan(garment.region, body).centerY;
  const geometry = useMemo(() => buildFittedPlane(garment, body, centerY), [garment, body, centerY]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  // Tucking: hide everything below the waistband of the bottoms underneath.
  const clippingPlanes = useMemo(
    () => (cutY === null ? [] : [new THREE.Plane(new THREE.Vector3(0, 1, 0), -cutY)]),
    [cutY],
  );

  const outline = useMemo(() => {
    const box = geometry.boundingBox ?? new THREE.Box3();
    const pad = 0.01;
    const { min, max } = box;
    return new Float32Array([
      min.x - pad, min.y - pad, 0, max.x + pad, min.y - pad, 0,
      max.x + pad, max.y + pad, 0, min.x - pad, max.y + pad, 0,
    ]);
  }, [geometry]);

  function handleDown(e: ThreeEvent<PointerEvent>) {
    if (e.uv && isOpaqueAt(e.uv) < 0.1) return; // see-through: let the click fall through
    e.stopPropagation();
    onSelect();
    const start = e.ray.intersectPlane(FRONT_PLANE, new THREE.Vector3());
    if (!start) return;
    drag.current = { pointerId: e.pointerId, start, startX: item.offsetX, startY: item.offsetY };
    (e.target as Element).setPointerCapture(e.pointerId);
  }

  function handleMove(e: ThreeEvent<PointerEvent>) {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const p = e.ray.intersectPlane(FRONT_PLANE, new THREE.Vector3());
    if (!p) return;
    onTransform({ offsetX: d.startX + (p.x - d.start.x), offsetY: d.startY + (p.y - d.start.y) });
  }

  function handleUp(e: ThreeEvent<PointerEvent>) {
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
  }

  if (item.hidden) return null;

  return (
    <group
      position={[item.offsetX, centerY + item.offsetY, 0.3 + order * 0.001]}
      rotation={[0, 0, item.rotation]}
      scale={[item.scale, item.scale, 1]}
    >
      <mesh
        geometry={geometry}
        renderOrder={10 + order}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
      >
        <meshBasicMaterial
          map={texture}
          transparent
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
          clippingPlanes={clippingPlanes}
          side={THREE.DoubleSide}
        />
      </mesh>
      {selected && (
        <lineLoop renderOrder={1000}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[outline, 3]} />
          </bufferGeometry>
          <lineBasicMaterial color="#be185d" depthTest={false} />
        </lineLoop>
      )}
    </group>
  );
}
