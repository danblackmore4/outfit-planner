"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useEffect } from "react";
import * as THREE from "three";
import type { BodyShape } from "@/lib/body/shape";
import { findGarment } from "@/lib/clothing/garments";
import { type ItemTransform, type PlacedItem, tuckCutY } from "@/lib/outfit/outfit";
import { BodyModel } from "./body-model";
import { GarmentLayer } from "./garment-layer";

/** Zooms the camera so 2.15 m of height and 1 m of width always fit in the canvas. */
function frameBody(camera: THREE.Camera, width: number, height: number) {
  if (!(camera instanceof THREE.OrthographicCamera)) return;
  camera.zoom = Math.min(height / 2.15, width / 1.0);
  camera.position.set(0, 0.99, 5);
  camera.lookAt(0, 0.99, 0);
  camera.updateProjectionMatrix();
}

/** Keeps the whole body in view, whatever the canvas size. */
function FitCamera() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(() => frameBody(camera, size.width, size.height), [camera, size]);
  return null;
}

export type SceneProps = {
  body: BodyShape;
  layers: PlacedItem[];
  selectedUid: string | null;
  onBodyChange: (changes: Partial<BodyShape>) => void;
  onSelect: (uid: string | null) => void;
  onTransform: (uid: string, changes: Partial<ItemTransform>) => void;
};

export default function Scene({ body, layers, selectedUid, onBodyChange, onSelect, onTransform }: SceneProps) {
  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0.99, 5], near: 0.1, far: 20 }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }}
      onPointerMissed={() => onSelect(null)}
      className="touch-none"
    >
      <FitCamera />
      <ambientLight intensity={1.1} />
      <directionalLight position={[1.5, 3, 4]} intensity={1.6} />
      <directionalLight position={[-2, 1, 2]} intensity={0.5} />
      <BodyModel body={body} onChange={onBodyChange} onBackgroundClick={() => onSelect(null)} />
      <Suspense fallback={null}>
        {layers.map((item, index) => {
          const garment = findGarment(item.garmentId);
          if (!garment) return null;
          return (
            <GarmentLayer
              key={item.uid}
              garment={garment}
              item={item}
              body={body}
              order={index}
              selected={item.uid === selectedUid}
              cutY={tuckCutY(layers, index, body)}
              onSelect={() => onSelect(item.uid)}
              onTransform={(changes) => onTransform(item.uid, changes)}
            />
          );
        })}
      </Suspense>
    </Canvas>
  );
}
