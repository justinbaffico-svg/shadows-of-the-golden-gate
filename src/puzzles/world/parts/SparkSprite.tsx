import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AdditiveBlending, CanvasTexture, SpriteMaterial, type Sprite } from "three";
import type { Vec3 } from "../types.js";

/** Opacity of a spark `elapsedMs` into a flash of `durationMs` (pure; fast attack, eased decay). */
export function sparkOpacity(elapsedMs: number, durationMs: number): number {
  if (!(elapsedMs >= 0) || elapsedMs >= durationMs || durationMs <= 0) return 0;
  const t = elapsedMs / durationMs;
  return t < 0.12 ? t / 0.12 : (1 - t) ** 2 / 0.88 ** 2;
}

let sharedTexture: CanvasTexture | null = null;
function sparkTexture(): CanvasTexture | null {
  if (sharedTexture || typeof document === "undefined") return sharedTexture;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d");
  if (!g) return null;
  const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,240,1)");
  gradient.addColorStop(0.25, "rgba(255,214,140,0.85)");
  gradient.addColorStop(1, "rgba(255,140,40,0)");
  g.fillStyle = gradient;
  g.fillRect(0, 0, 64, 64);
  sharedTexture = new CanvasTexture(canvas);
  return sharedTexture;
}

/**
 * An additive spark flash (no light, two triangles, one draw). It fires whenever `trigger`
 * changes; pass a counter the view bumps on each blow, arc or trip. Position is in the parent's
 * space (mount the sprite inside the part it belongs to, or at the model root).
 */
export function SparkSprite({
  position,
  trigger,
  size = 0.12,
  durationMs = 260,
}: {
  readonly position: Vec3;
  readonly trigger: number;
  readonly size?: number;
  readonly durationMs?: number;
}) {
  const sprite = useRef<Sprite>(null);
  const firedAt = useRef<number | null>(null);
  const first = useRef(trigger);
  const material = useMemo(
    () =>
      new SpriteMaterial({
        map: sparkTexture(),
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        opacity: 0,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    if (trigger !== first.current) firedAt.current = performance.now();
  }, [trigger]);
  useFrame(() => {
    const object = sprite.current;
    if (!object) return;
    const opacity = firedAt.current === null ? 0 : sparkOpacity(performance.now() - firedAt.current, durationMs);
    material.opacity = opacity;
    object.visible = opacity > 0.001;
  });
  return (
    <sprite
      ref={sprite}
      material={material}
      position={position as [number, number, number]}
      scale={[size, size, size]}
      visible={false}
    />
  );
}
