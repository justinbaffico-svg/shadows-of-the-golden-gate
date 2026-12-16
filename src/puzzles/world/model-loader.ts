import { Box3, type Light, type Material, type Mesh, type Object3D } from "three";
import type { ModelBounds } from "./framing.js";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { LoadedWorldModel, PartRest } from "./hooks.js";

/**
 * Loads a tier B hero model once per URL and hands each session its own copy (its own
 * materials, so a blackened fuse never leaks into the next session).
 */

const cache = new Map<string, Promise<GLTF>>();

export function loadWorldGltf(url: string): Promise<GLTF> {
  let pending = cache.get(url);
  if (!pending) {
    pending = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
    // A failed load is not cached, so a later session can retry.
    pending.catch(() => cache.delete(url));
    cache.set(url, pending);
  }
  return pending;
}

export interface PreparedWorldModel {
  readonly model: LoadedWorldModel;
  readonly rest: ReadonlyMap<string, PartRest>;
  readonly dispose: () => void;
  /** Lights found (and removed) in the file: docs/06 forbids them in a hero model. */
  readonly strippedLights: number;
  /** Visible meshes' bounds in the root's parent space (`HIT_` boxes excluded): what the camera frames. */
  readonly bounds: ModelBounds | null;
}

/** Bounds of the visible meshes under `root` (pick boxes and hidden nodes excluded), in root-parent space. */
export function visibleBounds(root: Object3D): ModelBounds | null {
  root.updateMatrixWorld(true);
  const box = new Box3();
  const part = new Box3();
  const walk = (object: Object3D) => {
    if (!object.visible || object.name.startsWith("HIT_")) return;
    const mesh = object as Mesh;
    if (mesh.isMesh && mesh.geometry) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) box.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
    }
    for (const child of object.children) walk(child);
  };
  walk(root);
  if (box.isEmpty()) return null;
  return { min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] };
}

function firstMesh(object: Object3D): Mesh | undefined {
  if ((object as Mesh).isMesh) return object as Mesh;
  let found: Mesh | undefined;
  object.traverse((child) => {
    if (!found && (child as Mesh).isMesh) found = child as Mesh;
  });
  return found;
}

/** Clone the loaded scene for one session and index its `PART_` and `HIT_` nodes. */
export function prepareWorldModel(source: Object3D): PreparedWorldModel {
  const root = source.clone(true);
  const parts = new Map<string, Object3D>();
  const hits = new Map<string, Mesh>();
  const rest = new Map<string, PartRest>();
  const owned: Material[] = [];
  const lights: Light[] = [];

  root.traverse((object) => {
    if ((object as Light).isLight) {
      lights.push(object as Light);
      return;
    }
    const mesh = object as Mesh;
    if (mesh.isMesh) {
      // Per-session materials; never a shadow from a PointLight (none exist here) and no new casters.
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((material) => {
          const copy = material.clone();
          owned.push(copy);
          return copy;
        });
      } else if (mesh.material) {
        const copy = mesh.material.clone();
        owned.push(copy);
        mesh.material = copy;
      }
    }
    if (object.name.startsWith("PART_")) {
      const id = object.name.slice("PART_".length);
      parts.set(id, object);
      rest.set(id, { position: object.position.clone(), quaternion: object.quaternion.clone(), scale: object.scale.clone() });
    } else if (object.name.startsWith("HIT_")) {
      const hit = firstMesh(object);
      if (hit) {
        hits.set(object.name.slice("HIT_".length), hit);
        object.visible = false;
        hit.visible = false;
        hit.geometry.computeBoundingBox();
      }
    }
  });
  for (const light of lights) light.removeFromParent();

  return {
    model: { root, parts, hits },
    rest,
    strippedLights: lights.length,
    bounds: visibleBounds(root),
    dispose: () => {
      for (const material of owned) material.dispose();
      root.removeFromParent();
    },
  };
}
