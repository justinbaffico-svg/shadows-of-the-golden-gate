import { useLayoutEffect, useRef } from "react";
import { CanvasTexture, LinearFilter, Mesh, MeshStandardMaterial, SRGBColorSpace, type Object3D } from "three";

/** Paint the current detent in the door's fixed index window, including at phone scale. */
export function useIndexWindow(door: Object3D | undefined, dial: number): void {
  const ink = useRef<{ context: CanvasRenderingContext2D; texture: CanvasTexture } | null>(null);

  useLayoutEffect(() => {
    if (!(door instanceof Mesh) || !(door.material instanceof MeshStandardMaterial)) return;
    const material = door.material;
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 80;
    const context = canvas.getContext("2d");
    if (!context) return;
    const texture = new CanvasTexture(canvas);
    texture.flipY = false;
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    texture.colorSpace = SRGBColorSpace;
    const base = material.emissive.clone();
    const originalMap = material.emissiveMap;
    // Outside the window the UVs clamp to the border. Match the door's baked finish there.
    context.fillStyle = "#" + base.getHexString();
    context.fillRect(0, 0, 128, 80);
    context.fillStyle = "#ac8749";
    context.fillRect(3, 3, 122, 74);
    context.fillStyle = "#352c22";
    context.fillRect(6, 6, 116, 68);
    material.emissive.set(0xffffff);
    material.emissiveMap = texture;
    material.needsUpdate = true;
    ink.current = { context, texture };
    return () => {
      ink.current = null;
      material.emissive.copy(base);
      material.emissiveMap = originalMap;
      material.needsUpdate = true;
      texture.dispose();
    };
  }, [door]);

  useLayoutEffect(() => {
    if (!ink.current) return;
    const { context, texture } = ink.current;
    context.fillStyle = "#d2bd89";
    context.fillRect(10, 10, 108, 60);
    context.fillStyle = "#211c16";
    context.textAlign = "center";
    context.font = "bold 62px Georgia, serif";
    context.fillText(String(dial).padStart(2, "0"), 64, 61);
    texture.needsUpdate = true;
  }, [door, dial]);
}
