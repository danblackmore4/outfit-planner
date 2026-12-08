"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { BodySection, BodyShape } from "@/lib/body/shape";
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

/** Soft studio reflections, like a photo shoot, from a built-in three.js room. */
function setUpRenderer(gl: THREE.WebGLRenderer, scene: THREE.Scene) {
  gl.localClippingEnabled = true;
  const pmrem = new THREE.PMREMGenerator(gl);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();
}

/** A soft oval shadow under the feet, drawn once into a small canvas. */
function createFloorShadow(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(128, 32, 0, 128, 32, 128);
    gradient.addColorStop(0, "rgba(28, 25, 23, 0.28)");
    gradient.addColorStop(1, "rgba(28, 25, 23, 0)");
    ctx.setTransform(1, 0, 0, 0.25, 0, 24);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
}

function FloorShadow() {
  const texture = useMemo(() => createFloorShadow(), []);
  return (
    <mesh position={[0, 0.005, -0.4]} renderOrder={-1}>
      <planeGeometry args={[0.7, 0.09]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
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
  onHoverSection: (section: BodySection | null) => void;
  onSelect: (uid: string | null) => void;
  onTransform: (uid: string, changes: Partial<ItemTransform>) => void;
};

export default function Scene({ body, layers, selectedUid, onBodyChange, onHoverSection, onSelect, onTransform }: SceneProps) {
  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0.99, 5], near: 0.1, far: 20 }}
      onCreated={({ gl, scene }) => setUpRenderer(gl, scene)}
      onPointerMissed={() => onSelect(null)}
      className="touch-none"
    >
      <FitCamera />
      <ambientLight intensity={0.1} />
      <directionalLight position={[1.5, 3, 4]} intensity={0.75} />
      <directionalLight position={[-2.5, 1.5, -1]} intensity={0.5} />
      <FloorShadow />
      <Suspense fallback={null}>
        <BodyModel
          body={body}
          onChange={onBodyChange}
          onBackgroundClick={() => onSelect(null)}
          onHoverSection={onHoverSection}
        />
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
