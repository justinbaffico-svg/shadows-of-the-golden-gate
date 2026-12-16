/**
 * Scene-level exponential fog. `<fogExp2 attach="fog" />` nested inside a kit's `<group>`
 * attaches to that group (which three.js ignores), so no zone ever rendered fog. This sets
 * `scene.fog` directly and restores the previous value on unmount.
 */
import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";

export interface SceneFogProps {
  readonly color: THREE.ColorRepresentation;
  readonly density: number;
}

export function SceneFog({ color, density }: SceneFogProps) {
  const scene = useThree((state) => state.scene);
  const fog = useMemo(() => new THREE.FogExp2(0x000000, 0), []);
  fog.color.set(color);
  fog.density = density;

  useLayoutEffect(() => {
    const previous = scene.fog;
    scene.fog = fog;
    return () => {
      if (scene.fog === fog) scene.fog = previous;
    };
  }, [scene, fog]);

  return null;
}
