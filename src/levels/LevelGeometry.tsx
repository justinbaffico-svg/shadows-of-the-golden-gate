import { useFrame, useLoader } from "@react-three/fiber";
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { GraphicsTierId } from "../contracts/graphics.js";
import { useWorldStage } from "../puzzles/world/store.js";
import { useStoreSelector } from "../state/use-store.js";
import { useGameStore } from "../state/index.js";
import { clearMorning } from "../state/bay-weather.js";
import { storyGateOpen } from "../state/hotspots.js";
import type { StoryGate } from "../scenes/types.js";
import { activeLights, chunkOfNode, isNodeVisible, pooledLamps } from "./chunks.js";
import { useVisibleChunks, type LevelSceneSource } from "./LevelScene.js";
import { useDetailedPbrLibrary } from "../scenes/shared/materials.js";
import type { SurfaceKind } from "../scenes/shared/texture-gen.js";
import { applyLevelMaterials, parseLevelMaterialName, restoreLevelMaterials } from "./materials.js";
import { levelSession } from "./runtime/session.js";
import { spotShadowConfigForTier } from "./shadows.js";
import type { LevelLight, LevelMarkers } from "./types.js";

const LampPools = lazy(() => import("./LampPools.js"));

/**
 * The glb half of `LevelScene`, split into its own lazily loaded chunk so the GLTF loader and
 * meshopt decoder only download when a level is actually entered.
 */

const HIGHLIGHT_COLOR = new THREE.Color("#ffd27a");
const BULB_NEAR_EMISSIVE_METERS = 0.4;

export function levelGlbUrl(markers: LevelMarkers): string {
  const base = (import.meta.env?.BASE_URL as string | undefined) ?? "/";
  return `${base.endsWith("/") ? base : `${base}/`}${markers.glb.replace(/^\/+/, "")}`;
}

function extendLoader(loader: GLTFLoader): void {
  // Meshopt geometry compression decodes offline (the decoder ships its wasm inline).
  loader.setMeshoptDecoder(MeshoptDecoder);
}

/** Positions of every vertex drawn with an `emissive:` or `lamp:` material (lamp glass in the glb). */
function emissivePoints(root: THREE.Object3D): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  root.updateWorldMatrix(true, true);
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const names = (mesh.userData.levelMaterialNames as string[] | undefined)
      ?? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map((material) => material.name);
    if (!names.some((name) => ["emissive", "lamp"].includes(parseLevelMaterialName(name).kind))) return;
    const position = mesh.geometry.getAttribute("position");
    if (!position) return;
    const step = Math.max(1, Math.floor(position.count / 4000));
    for (let i = 0; i < position.count; i += step) {
      points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld));
    }
  });
  return points;
}

interface DoorPose {
  readonly quaternion: THREE.Quaternion;
  readonly position: THREE.Vector3;
}

const AXIS_Y = new THREE.Vector3(0, 1, 0);
const scratchQuat = new THREE.Quaternion();

const NO_NODES: ReadonlySet<string> = new Set();

/** Names of the level's story nodes whose gate is closed for the current progress. */
function useStoryHiddenNodes(gates: Readonly<Record<string, StoryGate>> | undefined): ReadonlySet<string> {
  const key = useGameStore((state) => gates
    ? Object.entries(gates).filter(([, gate]) => !storyGateOpen(state.progress, gate)).map(([name]) => name).join("|")
    : "");
  return useMemo(() => (key ? new Set(key.split("|")) : NO_NODES), [key]);
}

export default function LevelGeometry<Z extends string>({
  source,
  tier,
  lampsLit,
}: {
  readonly source: LevelSceneSource<Z>;
  readonly tier: GraphicsTierId;
  /** False in plain daylight: night-only lamps are not lit and cast no ground pools. */
  readonly lampsLit: boolean;
}) {
  const { markers, levelId } = source;
  const gltf = useLoader(GLTFLoader, levelGlbUrl(markers), extendLoader);
  const root = gltf.scene;
  const session = levelSession(levelId);
  const zoneId = useStoreSelector(session, (state) => state.zoneId) as Z | null;
  const mountedDevice = useWorldStage(s => s.status === "ready" && s.mount ? s.shown?.puzzleId : null);
  const mountHotspot = useWorldStage(s => s.status === "ready" ? s.mount?.hotspotId : null);
  const visibleChunks = useVisibleChunks(source, tier);
  const storyHidden = useStoryHiddenNodes(source.visibility?.storyNodes);
  const detail = useDetailedPbrLibrary();

  const nodes = useMemo(() => {
    const map = new Map<string, THREE.Object3D>();
    root.traverse((object) => {
      if (object.name && !map.has(object.name)) map.set(object.name, object);
    });
    return map;
  }, [root]);

  const doorRest = useMemo(() => {
    const rest = new Map<string, DoorPose>();
    for (const door of markers.doors) {
      const node = nodes.get(door.nodeName);
      if (!node) continue;
      const saved = node.userData.levelDoorRest as DoorPose | undefined;
      const pose = saved ?? { quaternion: node.quaternion.clone(), position: node.position.clone() };
      node.userData.levelDoorRest = pose;
      rest.set(door.doorId, pose);
    }
    return rest;
  }, [markers, nodes]);

  const highlighted = useRef<Map<THREE.Mesh, THREE.Material | THREE.Material[]>>(new Map());
  // Install detailed materials before creating highlight clones. On unmount the GLTF loader
  // retains its scene, so restore authored materials after resetting active highlights.
  useLayoutEffect(() => {
    if (!detail) return;
    applyLevelMaterials(root, tier, detail);
    return () => {
      for (const [mesh, original] of highlighted.current) mesh.material = original;
      highlighted.current.clear();
      restoreLevelMaterials(root);
    };
  }, [root, tier, detail]);

  // Highlight pulse: per-node cloned materials (shared library materials are never touched).
  const highlightNodes = useStoreSelector(session, (state) => state.highlightNodes);
  // Preserve the existing effect order for the legacy library below.
  useLayoutEffect(() => {
    const active = highlighted.current;
    const detailedClones: THREE.Material[] = [];
    for (const [mesh, original] of active) mesh.material = original;
    active.clear();
    for (const name of highlightNodes) {
      nodes.get(name)?.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh || active.has(mesh)) return;
        active.set(mesh, mesh.material);
        let clones = mesh.userData.levelHighlightClones as Map<THREE.Material, THREE.Material> | undefined;
        if (!clones) {
          clones = new Map();
          mesh.userData.levelHighlightClones = clones;
        }
        const cloneOf = (material: THREE.Material): THREE.Material => {
          let clone = clones!.get(material);
          if (!clone) {
            clone = material.clone();
            // Material.copy() drops shader hooks; keep the library's hardened normal mapping.
            clone.onBeforeCompile = material.onBeforeCompile;
            clone.customProgramCacheKey = material.customProgramCacheKey;
            clone.userData = { ...material.userData, levelHighlightClone: true };
            delete clone.userData.pbrLibrary;
            if (detail && material.userData.detailedPbrSurface) {
              (clone as THREE.MeshStandardMaterial).color = (material as THREE.MeshStandardMaterial).color;
              detailedClones.push(clone);
            } else {
              clones!.set(material, clone);
            }
          }
          return clone;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cloneOf) : cloneOf(mesh.material);
      });
    }
    return () => {
      for (const [mesh, original] of active) mesh.material = original;
      active.clear();
      for (const clone of detailedClones) clone.dispose();
    };
  }, [highlightNodes, nodes, tier, detail]);

  // Library materials follow the live tier.
  useLayoutEffect(() => {
    if (!detail) applyLevelMaterials(root, tier);
  }, [root, tier, detail]);

  // Chunk + tier visibility.
  useLayoutEffect(() => {
    const index = chunkOfNode(markers);
    const casting = zoneId ? source.visibility?.shadowCastingChunks?.[zoneId] : undefined;
    const alternate = `PZLSTAND_${mountHotspot}`;
    const hidden = nodes.has(alternate) ? alternate : `PZLSTAND_${mountedDevice}`;
    for (const child of root.children) {
      const mountedWith = source.visibility?.storyNodes?.[child.name]?.hiddenWhileMounted;
      child.visible = child.name !== hidden && !storyHidden.has(child.name) && !(mountedWith && mountedWith === mountedDevice)
        && isNodeVisible(markers, child.name, zoneId, tier, index, visibleChunks);
      // Per-zone shadow casters: a merged chunk mesh spans the whole chunk, so only the chunks
      // around the current zone cast (keeps the shadow pass inside the zone budget).
      const chunk = index.get(child.name);
      if (casting && chunk) {
        const cast = casting.includes(chunk);
        child.traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (mesh.isMesh) mesh.castShadow = cast && parseLevelMaterialName(((mesh.userData.levelMaterialNames as string[] | undefined) ?? [""])[0]!).kind === "pbr";
        });
      }
    }
    if (detail) {
      const kinds = new Set<SurfaceKind>();
      root.traverseVisible((object) => {
        const material = (object as THREE.Mesh).material;
        if (!material) return;
        for (const item of Array.isArray(material) ? material : [material]) {
          const kind = item.userData.detailedPbrSurface as SurfaceKind | undefined;
          if (kind) kinds.add(kind);
        }
      });
      detail.setVisibleLevelSurfaces(kinds);
    }
    // A story node nested below a chunk root (not reached by the loop above).
    for (const name of Object.keys(source.visibility?.storyNodes ?? {})) {
      const node = nodes.get(name);
      if (node && node.parent !== root) node.visible = !storyHidden.has(name);
    }
  }, [root, markers, zoneId, tier, visibleChunks, source.visibility, mountedDevice, mountHotspot, nodes, detail, storyHidden]);

  // Declared after the material and visibility effects: the prewarm may now compile this level.
  useLayoutEffect(() => {
    session.setState({ geometryReady: true });
    return () => session.setState({ geometryReady: false });
  }, [session, root]);

  // Doors follow the session's open amounts without a React render per frame.
  useEffect(() => {
    const apply = (doorOpen: Readonly<Record<string, number>>) => {
      for (const door of markers.doors) {
        const node = nodes.get(door.nodeName);
        const rest = doorRest.get(door.doorId);
        if (!node || !rest) continue;
        const amount = doorOpen[door.doorId] ?? (door.startsOpen ? 1 : 0);
        const eased = amount * amount * (3 - 2 * amount);
        if (door.motion.kind === "hinge") {
          // `openYawRad` is a world-yaw delta about the node origin (the hinge pin).
          node.quaternion.copy(scratchQuat.setFromAxisAngle(AXIS_Y, door.motion.openYawRad * eased)).multiply(rest.quaternion);
          node.position.copy(rest.position);
        } else {
          const [x, y, z] = door.motion.offset;
          node.position.set(rest.position.x + x * eased, rest.position.y + y * eased, rest.position.z + z * eased);
          node.quaternion.copy(rest.quaternion);
        }
      }
    };
    apply(session.getState().doorOpen);
    return session.subscribe((state, previous) => {
      if (state.doorOpen !== previous.doorOpen) apply(state.doorOpen);
    });
  }, [session, markers, nodes, doorRest]);

  useFrame(({ clock }) => {
    if (highlighted.current.size === 0) return;
    const pulse = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 4.2));
    for (const mesh of highlighted.current.keys()) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        const standard = material as THREE.MeshStandardMaterial;
        if (!standard.emissive) continue;
        standard.emissive.copy(HIGHLIGHT_COLOR);
        standard.emissiveIntensity = pulse;
      }
    }
  });

  const emissive = useMemo(() => emissivePoints(root), [root]);

  return (
    <>
      <primitive object={root} />
      <LevelLights markers={markers} zoneId={zoneId} tier={tier} emissive={emissive} lampsLit={lampsLit} />
    </>
  );
}

function LevelLights<Z extends string>({
  markers,
  zoneId,
  tier,
  emissive,
  lampsLit,
}: {
  readonly markers: LevelMarkers<Z>;
  readonly zoneId: Z | null;
  readonly tier: GraphicsTierId;
  readonly emissive: readonly THREE.Vector3[];
  readonly lampsLit: boolean;
}) {
  const sunshine = useGameStore((s) => !lampsLit && clearMorning(s.progress.timeOfDay, s.progress.flags));
  const lights = useMemo(() => {
    const active = activeLights(markers, zoneId, tier).filter((light) => lampsLit || !light.nightOnly);
    if (!sunshine) return active;
    // The reunion's first line calls out the sun through the stained glass.
    // Warm the existing window light, keeping its authored frustum and shadow budget.
    return active.map((light) => light.id === "parlor_bay_window"
      ? { ...light, color: "#ffe1a4", intensity: light.intensity * 3.5 }
      : light);
  }, [markers, zoneId, tier, lampsLit, sunshine]);
  const pooled = useMemo(() => pooledLamps(markers, zoneId), [markers, zoneId]);
  return (
    <group name="level-lights">
      {lights.map((light) => (
        <LevelLightObject key={light.id} light={light} tier={tier} emissive={emissive} />
      ))}
      {pooled.length > 0 && lampsLit && (
        <Suspense fallback={null}>
          <LampPools lights={pooled} tier={tier} />
        </Suspense>
      )}
    </group>
  );
}

function LevelLightObject({
  light,
  tier,
  emissive,
}: {
  readonly light: LevelLight;
  readonly tier: GraphicsTierId;
  readonly emissive: readonly THREE.Vector3[];
}) {
  const target = useMemo(() => new THREE.Object3D(), []);
  const position = useMemo(() => new THREE.Vector3(...light.position), [light.position]);
  const hasGlbBulb = useMemo(
    () => emissive.some((point) => point.distanceTo(position) <= BULB_NEAR_EMISSIVE_METERS),
    [emissive, position],
  );
  useLayoutEffect(() => {
    if (light.target) target.position.set(...light.target);
    target.updateMatrixWorld();
  }, [light.target, target]);
  const bulb = !hasGlbBulb && light.kind === "point";
  const shadowConfig = spotShadowConfigForTier(tier);
  const shadowMapSize = shadowConfig.mapSizePx || 1024;
  return (
    <>
      {light.kind === "point" ? (
        // The engine light pool clamps distance to 6 m, keeps decay 2 and never lets a
        // PointLight cast shadows; it also keeps only the nearest N per tier visible.
        <pointLight
          name={`level_light_${light.id}`}
          position={light.position as [number, number, number]}
          color={light.color}
          intensity={light.intensity}
          distance={light.distance}
          decay={2}
          castShadow={false}
        />
      ) : (
        <>
          <primitive object={target} />
          <spotLight
            name={`level_light_${light.id}`}
            position={light.position as [number, number, number]}
            color={light.color}
            intensity={light.intensity}
            distance={light.distance}
            angle={light.angleRad ?? Math.PI / 5}
            penumbra={0.5}
            decay={2}
            target={target}
            castShadow={light.castShadow && tier !== "mobile"}
            shadow-mapSize={[shadowMapSize, shadowMapSize]}
            shadow-radius={shadowConfig.radius}
            shadow-bias={shadowConfig.bias}
            shadow-normalBias={shadowConfig.normalBias}
          />
        </>
      )}
      {bulb && (
        <mesh name={`level_light_${light.id}_bulb`} position={light.position as [number, number, number]} castShadow={false} receiveShadow={false}>
          <sphereGeometry args={[0.045, 12, 8]} />
          <meshStandardMaterial color={light.color} emissive={light.color} emissiveIntensity={4} toneMapped />
        </mesh>
      )}
    </>
  );
}

