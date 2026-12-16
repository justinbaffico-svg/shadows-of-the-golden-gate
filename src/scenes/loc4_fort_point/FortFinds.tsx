import { Component, Suspense, useEffect, useMemo, type ReactNode } from "react";
import { useLoader } from "@react-three/fiber";
import { BufferGeometry, Float32BufferAttribute, SRGBColorSpace, TextureLoader, Vector3 } from "three";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import atlas from "../../data/finds/fort-point-atlas.json";
import { FORT_DECALS, PROUD, type FortDecal, type FortZone } from "../../data/finds/fort-point.js";
import { useGameStore } from "../../state/index.js";
import { storyGateOpen } from "../../state/hotspots.js";
import type { ZoneGpuDescriptor } from "../gpu-descriptor.js";

/**
 * Fort Point's painted decal cards (src/data/finds/fort-point.ts `FORT_DECALS`): one atlas
 * (`/assets/art/clues/fort-decals.webp`, pixel rects in fort-point-atlas.json) and one unshadowed
 * draw per zone, on Laptop and Ultra only. Mobile draws none (as Hawthorne's FindCards), which
 * keeps the courtyard's and the gallery's Mobile draw headroom; the plates and the 3D details
 * carry the meaning there. Each card is gated with the object it is painted on (the gun's foundry
 * stamp follows the gun pose, the seal card the unbroken seal).
 */

export const FORT_DECAL_ATLAS_URL = "/assets/art/clues/fort-decals.webp";

const tileRect = (tile: number): readonly [number, number, number, number] => {
  const entry = atlas.tiles.find((candidate) => candidate.index === tile);
  if (!entry) throw new Error(`fort-decals atlas has no tile ${tile}`);
  return entry.rect as unknown as readonly [number, number, number, number];
};

/** Atlas UV of a point on a tile: x left to right, y bottom to top, half a texel inside the face. */
function tileUv(tile: number, x: number, y: number): [number, number] {
  const [left, top, width, height] = tileRect(tile);
  return [(left + 0.5 + x * (width - 1)) / atlas.atlasWidth, 1 - (top + 0.5 + (1 - y) * (height - 1)) / atlas.atlasHeight];
}

const v3 = (value: readonly number[]) => new Vector3(value[0], value[1], value[2]);

/** The reader's right on a flat card (`up x normal`). */
export function decalRight(decal: Pick<FortDecal, "up" | "normal">): Vector3 {
  return v3(decal.up).cross(v3(decal.normal)).normalize();
}

/**
 * A card as quads, each with corners lower-left, lower-right, upper-left, upper-right (as the
 * reader sees it) and the tile point (x, y) of each corner. Flat cards are one quad; an arc card
 * is a strip of segments along its circle. Corners include the 1.5 mm proud offset.
 */
export interface DecalQuad {
  readonly corners: readonly [Vector3, Vector3, Vector3, Vector3];
  readonly tilePoints: readonly (readonly [number, number])[];
}

const CORNER_POINTS = [[0, 0], [1, 0], [0, 1], [1, 1]] as const;

export function decalQuads(decal: FortDecal): DecalQuad[] {
  const lift = v3(decal.normal).normalize().multiplyScalar(PROUD);
  if (decal.arc) {
    const { pivot, radius, fromDeg, toDeg, segments } = decal.arc;
    const half = decal.size[1] / 2;
    const at = (t: number, r: number) => {
      const bearing = (fromDeg + t * (toDeg - fromDeg)) * Math.PI / 180;
      return new Vector3(pivot[0] + r * Math.cos(bearing), decal.centre[1], pivot[2] + r * Math.sin(bearing)).add(lift);
    };
    return Array.from({ length: segments }, (_, i) => {
      const [t0, t1] = [i / segments, (i + 1) / segments];
      return {
        corners: [at(t0, radius - half), at(t1, radius - half), at(t0, radius + half), at(t1, radius + half)] as const,
        tilePoints: [[t0, 0], [t1, 0], [t0, 1], [t1, 1]],
      };
    });
  }
  const right = decalRight(decal).multiplyScalar(decal.size[0]);
  const up = v3(decal.up).normalize().multiplyScalar(decal.size[1]);
  const centre = v3(decal.centre).add(lift);
  const corner = ([x, y]: readonly [number, number]) => centre.clone().addScaledVector(right, x - 0.5).addScaledVector(up, y - 0.5);
  return [{ corners: CORNER_POINTS.map(corner) as unknown as DecalQuad["corners"], tilePoints: CORNER_POINTS }];
}

export function decalGeometry(decals: readonly FortDecal[]): BufferGeometry {
  const vertices: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (const decal of decals) {
    for (const quad of decalQuads(decal)) {
      const base = vertices.length / 3;
      quad.corners.forEach((corner, i) => {
        vertices.push(corner.x, corner.y, corner.z);
        const [x, y] = quad.tilePoints[i]!;
        uv.push(...tileUv(decal.tile, x, y));
      });
      indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function zoneDecals(zone: FortZone): readonly FortDecal[] {
  return FORT_DECALS.filter((decal) => decal.zone === zone);
}

function PaintedDecals({ zone }: { zone: FortZone }) {
  const progress = useGameStore((state) => state.progress);
  const texture = useLoader(TextureLoader, FORT_DECAL_ATLAS_URL);
  texture.colorSpace = SRGBColorSpace;
  const shown = zoneDecals(zone).filter((decal) => storyGateOpen(progress, decal.gate));
  const key = shown.map((decal) => FORT_DECALS.indexOf(decal)).join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` names the cards shown
  const geometry = useMemo(() => decalGeometry(shown), [key]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  if (shown.length === 0) return null;
  return <mesh name={`fort-${zone}-painted-decals`} geometry={geometry}>
    <meshLambertMaterial map={texture} emissive="white" emissiveMap={texture} emissiveIntensity={0.11}
      alphaTest={0.45} polygonOffset polygonOffsetFactor={-2} />
  </mesh>;
}

/** The cards are decoration: a failed atlas fetch must never take the scene down with it. */
class DecalsErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() { return this.state.failed ? null : this.props.children; }
}

export function FortFinds({ zone, graphicsTier }: { zone: FortZone; graphicsTier: GraphicsTierId }) {
  if (graphicsTier === "mobile" || typeof document === "undefined") return null;
  return <DecalsErrorBoundary><Suspense fallback={null}><PaintedDecals zone={zone} /></Suspense></DecalsErrorBoundary>;
}

/** Triangles of every card in the zone (both gun poses' stamps counted: an upper bound). */
export function decalTriangles(zone: FortZone): number {
  return zoneDecals(zone).reduce((sum, decal) => sum + 2 * (decal.arc?.segments ?? 1), 0);
}

/** Adds the zone's card draw (one, Laptop and Ultra) to its story props descriptor. */
export function fortFindsGpu(zone: FortZone, base: ZoneGpuDescriptor["mobile"]): ZoneGpuDescriptor {
  const triangles = decalTriangles(zone);
  const painted = triangles > 0
    ? { ...base, nonInstancedTriangles: base.nonInstancedTriangles + triangles, nonInstancedDrawCalls: base.nonInstancedDrawCalls + 1 }
    : base;
  return { mobile: base, laptop: painted, ultra: painted };
}
