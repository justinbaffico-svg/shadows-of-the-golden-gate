import { Vector3 } from "three";
import type { CameraNodeTransform } from "../../scenes/types.js";
import { planEyePath } from "../collision/eye-path.js";
import { fail, ok, type CollisionWorld, type Result, type SafePath } from "../collision/types.js";
import { forwardFromLook, lookFromQuaternion, rightFromYaw, type Pose, type Port } from "./orientation.js";

/**
 * Facing-aware Forward / D-Pad Up (spec §2).
 *
 * Authored port labels are graph ports, not a reliable compass (142 labels in
 * the audit disagree with their target bearing). The selector therefore NEVER
 * indexes `neighbors[cardinalBucket]`. It enumerates the node's existing
 * `{key, targetId}` entries, scores each by the bearing of its target, and
 * returns the EXISTING key of the winner. If nothing lies within 45° of the
 * requested direction the result is a failure — Forward never walks backward
 * because a label says north.
 */

export type StepDirection = "forward" | "back" | "left" | "right";

const PORT_ORDER: readonly Port[] = ["north", "east", "south", "west"];
const CONE_COSINE = Math.cos(Math.PI / 4);
export const DEFAULT_CAMERA_SWEEP_RADIUS = 0.16;

export interface FacingOptions {
  /** Requested direction relative to the current view (default "forward"). */
  readonly direction?: StepDirection;
  /** Validated eye path for an edge; defaults to `planEyePath` between node eyes. */
  readonly pathFor?: (from: CameraNodeTransform, to: CameraNodeTransform) => Result<SafePath>;
  /** Story/eligibility filter for target nodes. */
  readonly isNodeAvailable?: (node: CameraNodeTransform) => boolean;
}

export interface FacingSelection {
  readonly port: Port;
  readonly targetId: string;
  readonly path: SafePath;
}

/** Horizontal unit vector for a step direction given the current pose. */
export function directionVector(pose: Pose, direction: StepDirection, fallbackYaw = 0): Vector3 {
  const look = lookFromQuaternion(pose.quaternion, fallbackYaw);
  const forward = forwardFromLook({ yaw: look.yaw, pitch: 0 });
  const right = rightFromYaw(look.yaw);
  switch (direction) {
    case "forward": return forward;
    case "back": return forward.multiplyScalar(-1);
    case "right": return right;
    case "left": return right.multiplyScalar(-1);
  }
}

function firstHorizontalTangent(path: SafePath): Vector3 | undefined {
  for (let i = 1; i < path.points.length; i++) {
    const dx = path.points[i]!.x - path.points[i - 1]!.x;
    const dz = path.points[i]!.z - path.points[i - 1]!.z;
    const length = Math.hypot(dx, dz);
    if (length > 1e-6) return new Vector3(dx / length, 0, dz / length);
  }
  return undefined;
}

/**
 * Selects the authored neighbor that best matches the requested direction.
 *
 * Requirements per candidate: existing target, non-zero horizontal bearing,
 * `f·v >= cos 45°`, an available collision-safe path, and the first non-zero
 * horizontal tangent of that path inside the same cone. Ranking: maximum
 * `f·v`, then shorter path, then lexical target id and key.
 */
export function selectFacingNeighbor(
  node: CameraNodeTransform,
  pose: Pose,
  nodes: ReadonlyMap<string, CameraNodeTransform>,
  world: CollisionWorld,
  options: FacingOptions = {},
): Result<FacingSelection> {
  const facing = directionVector(pose, options.direction ?? "forward");
  const pathFor = options.pathFor ?? ((from: CameraNodeTransform, to: CameraNodeTransform) =>
    planEyePath(world, new Vector3(...from.position), new Vector3(...to.position), DEFAULT_CAMERA_SWEEP_RADIUS));

  interface Ranked { port: Port; targetId: string; path: SafePath; alignment: number }
  let best: Ranked | undefined;
  for (const port of PORT_ORDER) {
    const targetId = node.neighbors[port];
    if (!targetId) continue;
    const target = nodes.get(targetId);
    if (!target || (options.isNodeAvailable && !options.isNodeAvailable(target))) continue;
    const dx = target.position[0] - node.position[0];
    const dz = target.position[2] - node.position[2];
    const distance = Math.hypot(dx, dz);
    if (distance < 1e-6) continue;
    const alignment = (facing.x * dx + facing.z * dz) / distance;
    if (alignment < CONE_COSINE - 1e-12) continue;
    const path = pathFor(node, target);
    if (!path.ok || path.value.revision !== world.revision) continue;
    const tangent = firstHorizontalTangent(path.value);
    if (!tangent || facing.dot(tangent) < CONE_COSINE - 1e-9) continue;
    const candidate: Ranked = { port, targetId, path: path.value, alignment };
    if (!best) { best = candidate; continue; }
    const better = Math.abs(candidate.alignment - best.alignment) > 1e-9
      ? candidate.alignment > best.alignment
      : Math.abs(candidate.path.length - best.path.length) > 1e-9
        ? candidate.path.length < best.path.length
        : candidate.targetId !== best.targetId
          ? candidate.targetId < best.targetId
          : candidate.port < best.port;
    if (better) best = candidate;
  }
  if (!best) return fail(`No authored neighbor of "${node.nodeId}" lies within 45° of the requested direction with a safe path.`);
  return ok({ port: best.port, targetId: best.targetId, path: best.path });
}
