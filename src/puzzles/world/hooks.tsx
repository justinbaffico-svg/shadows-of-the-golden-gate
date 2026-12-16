import { useFrame } from "@react-three/fiber";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Euler, Quaternion, Vector3, type Mesh, type Object3D } from "three";
import type { SleuthMode } from "../../contracts/puzzles.js";
import { settingsStore } from "../../state/settings.js";
import type { PuzzleComponentProps } from "../types.js";
import { worldStageStore } from "./store.js";
import type { PartPose, WorldFeedbackCue, WorldInput, WorldModelNodes, WorldStatus } from "./types.js";

/**
 * Hooks a world view uses inside the stage (see README.md). Everything that touches the store
 * or the loaded model goes through here, so views stay small and their mappings stay pure.
 */

export type LoadedWorldModel = WorldModelNodes<Object3D, Mesh>;

export interface PartRest {
  readonly position: Vector3;
  readonly quaternion: Quaternion;
  readonly scale: Vector3;
}

export interface WorldStageContextValue {
  readonly model: LoadedWorldModel;
  /** Rest transform of every `PART_` node, captured when the model was loaded. */
  readonly rest: ReadonlyMap<string, PartRest>;
}

export const WorldStageContext = createContext<WorldStageContextValue | null>(null);

function useStageContext(): WorldStageContextValue {
  const value = useContext(WorldStageContext);
  if (!value) throw new Error("World view hooks must be used inside <WorldPuzzleStage>.");
  return value;
}

/** The loaded model: root (placed at the mount), `PART_` nodes and `HIT_` meshes by control id. */
export function useWorldModel(): LoadedWorldModel {
  return useStageContext().model;
}

/** Receive every `WorldInput` for this session. The latest handler is always used. */
export function useWorldInput(handler: (input: WorldInput) => void): void {
  const latest = useRef(handler);
  latest.current = handler;
  useEffect(() => {
    const stable = (input: WorldInput) => latest.current(input);
    worldStageStore.setState({ handler: stable });
    return () => {
      if (worldStageStore.getState().handler === stable) worldStageStore.setState({ handler: null });
    };
  }, []);
}

/** Publish control state text and the caption to the strip (only when they change). */
export function useWorldStatus(status: WorldStatus): void {
  const key = JSON.stringify([status.controls, status.caption ?? "", status.solved === true]);
  useEffect(() => {
    worldStageStore.setState({ controls: status.controls, caption: status.caption ?? "", solved: status.solved === true });
    // `key` captures the content; the object identity changes every render.
  }, [key]);
}

/** Sound and rumble for one detent, throw or spark, through the host's `playCue` / `rumble`. */
export function useWorldFeedback(props: Pick<PuzzleComponentProps, "playCue" | "rumble">): (cue: WorldFeedbackCue) => void {
  const live = useRef(props);
  live.current = props;
  return useCallback((cue: WorldFeedbackCue) => {
    if (cue.cue) live.current.playCue(cue.cue);
    if (cue.rumble !== null) live.current.rumble(cue.rumble);
  }, []);
}

// ---------------------------------------------------------------------------------------
// Part poses
// ---------------------------------------------------------------------------------------

const euler = new Euler();
const turn = new Quaternion();

/** Set `object` to `rest` plus `pose` (pure apart from writing the object's transform). */
export function applyPartPose(object: Object3D, rest: PartRest, pose: PartPose): void {
  const offset = pose.offset ?? [0, 0, 0];
  object.position.set(rest.position.x + offset[0], rest.position.y + offset[1], rest.position.z + offset[2]);
  const rotation = pose.rotation ?? [0, 0, 0];
  turn.setFromEuler(euler.set(rotation[0], rotation[1], rotation[2], "XYZ"));
  object.quaternion.copy(rest.quaternion).multiply(turn);
  object.scale.copy(rest.scale).multiplyScalar(pose.scale ?? 1);
  if (pose.visible !== undefined) object.visible = pose.visible;
}

interface Animated {
  offset: [number, number, number];
  rotation: [number, number, number];
  scale: number;
}

function wrapAngle(value: number): number {
  let wrapped = value % (Math.PI * 2);
  if (wrapped > Math.PI) wrapped -= Math.PI * 2;
  if (wrapped < -Math.PI) wrapped += Math.PI * 2;
  return wrapped;
}

/** One smoothing step toward `target` (rotations take the short way round). Exported for tests. */
export function easePose(current: Animated, target: PartPose, alpha: number): Animated {
  const offset = target.offset ?? [0, 0, 0];
  const rotation = target.rotation ?? [0, 0, 0];
  return {
    offset: [0, 1, 2].map((i) => current.offset[i]! + (offset[i]! - current.offset[i]!) * alpha) as Animated["offset"],
    rotation: [0, 1, 2].map(
      (i) => current.rotation[i]! + wrapAngle(rotation[i]! - current.rotation[i]!) * alpha,
    ) as Animated["rotation"],
    scale: current.scale + ((target.scale ?? 1) - current.scale) * alpha,
  };
}

/**
 * Pose `PART_` nodes from state every frame. `poses` is keyed by part id (control id or
 * display part). `smoothingSeconds` is the time constant of the ease toward each new pose
 * (0 snaps; reduce motion snaps too).
 */
export function usePartPoses(
  model: LoadedWorldModel,
  poses: Readonly<Record<string, PartPose>>,
  smoothingSeconds = 0.06,
): void {
  const { rest } = useStageContext();
  const target = useRef(poses);
  target.current = poses;
  const current = useRef(new Map<string, Animated>());

  useLayoutEffect(() => {
    // First pose (and every part that has none yet) snaps, so nothing swings in on open.
    for (const [id, pose] of Object.entries(poses)) {
      if (current.current.has(id)) continue;
      const object = model.parts.get(id);
      const restPose = rest.get(id);
      if (!object || !restPose) continue;
      current.current.set(id, {
        offset: [...(pose.offset ?? [0, 0, 0])] as Animated["offset"],
        rotation: [...(pose.rotation ?? [0, 0, 0])] as Animated["rotation"],
        scale: pose.scale ?? 1,
      });
      applyPartPose(object, restPose, pose);
    }
  });

  useFrame((_, delta) => {
    // Reduce motion: every part cuts straight to its pose (no swing, no spin).
    const snap = smoothingSeconds <= 0 || settingsStore.getState().reduceMotion;
    const alpha = snap ? 1 : 1 - Math.exp(-Math.min(delta, 0.1) / smoothingSeconds);
    for (const [id, pose] of Object.entries(target.current)) {
      const object = model.parts.get(id);
      const restPose = rest.get(id);
      const now = current.current.get(id);
      if (!object || !restPose || !now) continue;
      const next = easePose(now, pose, alpha);
      current.current.set(id, next);
      applyPartPose(object, restPose, { ...next, ...(pose.visible !== undefined ? { visible: pose.visible } : {}) });
    }
  });
}

// ---------------------------------------------------------------------------------------
// State for `model.ts` puzzles (puzzle 21 and the other Cat C tech puzzles)
// ---------------------------------------------------------------------------------------

export interface ModelMachineOptions<S> {
  /** The model's own initial state (e.g. `() => initialSafe()`). */
  readonly create: (mode: SleuthMode) => S;
  readonly solved: (state: S) => boolean;
  /** Hazard puzzles only. */
  readonly failed?: (state: S) => boolean;
  /** Win flourish before `onSolved` (ms). Default 1200. */
  readonly solvedDelayMs?: number;
  readonly failedDelayMs?: number;
}

export interface ModelMachine<S> {
  readonly state: S;
  readonly stateRef: { readonly current: S };
  /** Apply one model function, e.g. `update((s) => rotateSafe(s, 1))` or `update(seatSafe)`. */
  readonly update: (step: (state: S) => S) => void;
}

/**
 * The `model.ts` counterpart of the kit's `usePuzzleMachine`: state lives in React, the model's
 * pure functions transform it, Reset and a sleuth-mode switch rebuild it, and `onSolved` /
 * `onFailed` are reported exactly once. The model file is called, never changed.
 */
export function useModelMachine<S>(props: PuzzleComponentProps, options: ModelMachineOptions<S>): ModelMachine<S> {
  const { sleuthMode, resetSignal } = props;
  const [state, setState] = useState<S>(() => options.create(sleuthMode));
  const stateRef = useRef(state);
  const live = useRef(props);
  live.current = props;
  const opts = useRef(options);
  opts.current = options;
  const reported = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const commit = useCallback((next: S) => {
    stateRef.current = next;
    setState(next);
    if (reported.current) return;
    const solved = opts.current.solved(next);
    const failed = !solved && (opts.current.failed?.(next) ?? false);
    if (!solved && !failed) return;
    reported.current = true;
    const delay = solved ? (opts.current.solvedDelayMs ?? 1200) : (opts.current.failedDelayMs ?? 1300);
    timer.current = setTimeout(() => (solved ? live.current.onSolved() : live.current.onFailed()), delay);
  }, []);

  const update = useCallback(
    (step: (state: S) => S) => {
      if (reported.current) return;
      const previous = stateRef.current;
      const next = step(previous);
      if (next !== previous) commit(next);
    },
    [commit],
  );

  const seen = useRef({ resetSignal, sleuthMode });
  useEffect(() => {
    if (seen.current.resetSignal === resetSignal && seen.current.sleuthMode === sleuthMode) return;
    seen.current = { resetSignal, sleuthMode };
    if (reported.current) return;
    commit(opts.current.create(sleuthMode));
  }, [resetSignal, sleuthMode, commit]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return { state, stateRef, update };
}
