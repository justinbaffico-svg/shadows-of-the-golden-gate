import { useEffect, useMemo, useState } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, SRGBColorSpace, TextureLoader, type Texture } from "three";

// Upper panes of level_1_hawthorne_house.py's canted parlor_bay. Each edge runs
// left to right as seen indoors, halfway through the 6 mm glass in window_sash.
// The geometry test checks these against the exported house, including both returns.
const PANES = [
  { left: [-2.4475, -4.68982], right: [-1.5893, -5.42332], u: [520, 760] },
  { left: [-1.21632, -5.561], right: [1.21632, -5.561], u: [0, 512] },
  { left: [1.5893, -5.42332], right: [2.4475, -4.68982], u: [520, 760] },
] as const;
export const BAY_GLASS_TRIANGLES = PANES.length * 2;

/** One draw for the whole bay. The narrow returns share artwork, not the wide window's aspect ratio. */
export function parlorTransomGeometry(): BufferGeometry {
  const bottom = 1.8065,
    top = 2.978;
  const positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  for (const {
    left: [x0, z0],
    right: [x1, z1],
    u: [u0, u1],
  } of PANES) {
    const i = positions.length / 3;
    positions.push(x0, bottom, z0, x1, bottom, z1, x1, top, z1, x0, top, z0);
    uvs.push(u0 / 760, 0, u1 / 760, 0, u1 / 760, 1, u0 / 760, 1);
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function Transoms() {
  const geometry = useMemo(parlorTransomGeometry, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <primitive object={geometry} attach="geometry" />;
}

export function ParlorBayGlass({ isNight, legacy }: { readonly isNight: boolean; readonly legacy: boolean }) {
  const [glass, setGlass] = useState<Texture | null>(null);
  useEffect(() => {
    if (typeof document === "undefined") return;
    let mounted = true;
    const src = legacy ? "parlor-leaded-bay.svg" : "parlor-transoms.svg";
    const texture = new TextureLoader().load(`/assets/art/plates/${src}`, (loaded) => {
      if (mounted) setGlass(loaded);
    });
    texture.colorSpace = SRGBColorSpace;
    return () => {
      mounted = false;
      texture.dispose();
    };
  }, [legacy]);
  return (
    <mesh name="parlor-stained-glass" position={legacy ? [0, 1.85, -4.275] : [0, 0, 0]}>
      {legacy ? <planeGeometry args={[4.24, 2.24]} /> : <Transoms />}
      <meshBasicMaterial
        key={glass ? "leaded-glass" : "glass-loading"}
        map={glass}
        color={glass ? (isNight ? "#607c9c" : "#e9e0d0") : isNight ? "#314350" : "#8a9991"}
        side={DoubleSide}
        transparent={!legacy}
        depthWrite={legacy}
        forceSinglePass
      />
    </mesh>
  );
}
