import { useTexture } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import { BufferGeometry, Float32BufferAttribute, SRGBColorSpace, Vector3 } from "three";
import { LANDS_END_ATLAS, LANDS_END_DECALS, LANDS_END_ZONES, type LandsEndDecal, type LandsEndZoneId } from "../../data/finds/lands-end.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";

export function decalCorners(decal: LandsEndDecal) {
  const normal = new Vector3(...decal.normal).normalize();
  const right = new Vector3(...decal.right).normalize();
  const up = normal.clone().cross(right).normalize();
  const center = new Vector3(...decal.center).addScaledVector(normal, decal.offset);
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([x, y]) =>
    center.clone().addScaledVector(right, x * decal.size[0] / 2).addScaledVector(up, y * decal.size[1] / 2));
}

export function decalGeometry(decals: readonly LandsEndDecal[]): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const { atlasWidth, atlasHeight, tiles } = LANDS_END_ATLAS;
  for (const [index, decal] of decals.entries()) {
    const [x, y, w, h] = tiles[decal.tile].rect as [number, number, number, number];
    const left = x / atlasWidth;
    const right = (x + w) / atlasWidth;
    const bottom = 1 - (y + h) / atlasHeight;
    const top = 1 - y / atlasHeight;
    for (const corner of decalCorners(decal)) positions.push(...corner.toArray());
    uvs.push(left, bottom, right, bottom, right, top, left, top);
    const first = index * 4;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function useLandsEndAtlas() {
  const atlas = useTexture(LANDS_END_ATLAS.atlas);
  if (atlas.colorSpace !== SRGBColorSpace) {
    atlas.colorSpace = SRGBColorSpace;
    atlas.anisotropy = 4;
    atlas.needsUpdate = true;
  }
  return atlas;
}

export function LandsEndFinds({ zone }: { readonly zone: LandsEndZoneId }) {
  const atlas = useLandsEndAtlas();
  // Keep the batch stable across unrelated progress updates.
  const key = useGameStore(({ progress }) => LANDS_END_DECALS
    .filter(decal => decal.zone === zone && storyGateOpen(progress, decal.gate))
    .map(decal => decal.id).join(","));
  const geometry = useMemo(() => {
    const ids = new Set(key.split(","));
    return decalGeometry(LANDS_END_DECALS.filter(decal => ids.has(decal.id)));
  }, [key]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const cave = zone === LANDS_END_ZONES.cave;
  return (
    <mesh name="lands-end-painted-finds" geometry={geometry} receiveShadow>
      <meshStandardMaterial map={atlas} roughness={0.86}
        {...(cave ? { emissiveMap: atlas, emissive: "#ffffff", emissiveIntensity: 0.12 } : {})} />
    </mesh>
  );
}
