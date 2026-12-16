import { useFrame, useThree } from "@react-three/fiber";
import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Raycaster, Vector2, Vector3, type Mesh, type Object3D } from "three";
import type { PuzzleId } from "../../contracts/puzzles.js";
import type { EngineRuntime } from "../../engine/runtime/EngineRuntime.js";
import { anchorForHotspot, firstAnchorInZone } from "../presentation/inspection-meta.js";
import { usePresentation } from "../presentation/store.js";
import { WorldStageContext, type WorldStageContextValue } from "./hooks.js";
import { beginDrag, endDrag, hitUv, moveDrag, wheelSteps, type DragTrack } from "./input.js";
import { loadWorldGltf, prepareWorldModel, type PreparedWorldModel } from "./model-loader.js";
import { modelOrigin, mountFromAnchor } from "./mount.js";
import { FocusRing } from "./parts/FocusRing.js";
import { clearSight } from "./sight.js";
import { worldViewEntry } from "./registry.js";
import { resetWorldStage, sendWorldInput, useWorldStage, worldStageStore, type WorldSession } from "./store.js";
import type { PuzzleMount, WorldInput, WorldPuzzleView, WorldViewEntry } from "./types.js";
import "./world.css";

/**
 * `<WorldPuzzleStage>`: mounts the open puzzle's world view in the main scene (docs/12 section
 * 3.1). Rendered by `GameViewport` inside the R3F canvas. With no world-mode session it renders
 * nothing and touches nothing, so puzzles without a world view behave exactly as in tier A.
 *
 * Lifecycle per session: resolve the mount (the tier A device anchor), fetch the model, then
 * render the view until the presentation machine is back to `idle` (the device stays in the
 * scene through the solved hold, the close and the return glide). A missing anchor, a failed
 * fetch or a view that throws marks the session failed and `PuzzleHost` swaps in the DOM panel.
 */

const viewCache = new Map<PuzzleId, ReturnType<typeof lazy<WorldPuzzleView>>>();
function lazyView(puzzleId: PuzzleId, entry: WorldViewEntry) {
  let view = viewCache.get(puzzleId);
  if (!view) {
    view = lazy(entry.load);
    viewCache.set(puzzleId, view);
  }
  return view;
}

class ViewBoundary extends Component<{ readonly onError: (error: unknown) => void; readonly children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: unknown) {
    this.props.onError(error);
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function fail(sessionId: number, reason: unknown): void {
  if (import.meta.env.DEV) console.warn(`[tier B] world view failed, using the panel: ${String(reason)}`);
  worldStageStore.setState({ status: "failed", failedSessionId: sessionId });
}

/** Which session the stage shows: the live one, else the last one until the machine is idle. */
function useShownSession(): WorldSession | null {
  const session = useWorldStage((state) => state.session);
  const phase = usePresentation((state) => state.phase);
  const presentedSessionId = usePresentation((state) => state.sessionId);
  const retained = useRef<WorldSession | null>(null);
  if (session) retained.current = session;
  if (session) return session;
  const last = retained.current;
  if (last && phase !== "idle" && presentedSessionId === last.sessionId) return { ...last, interactive: false };
  retained.current = null;
  return null;
}

export function WorldPuzzleStage({ runtime }: { readonly runtime: EngineRuntime }) {
  const shown = useShownSession();
  const failedSessionId = useWorldStage((state) => state.failedSessionId);
  const live = shown && failedSessionId !== shown.sessionId ? shown : null;
  const entry = live ? worldViewEntry(live.puzzleId) : undefined;

  useEffect(() => {
    if (!live) return undefined;
    worldStageStore.setState({
      shown: { puzzleId: live.puzzleId, sessionId: live.sessionId },
      status: "loading",
      mount: null,
      bounds: null,
      controls: {},
      caption: "",
      solved: false,
      focusedControlId: null,
      subFrameIndex: -1,
      activeControlId: null,
      navigating: false,
    });
    return () => resetWorldStage();
  }, [live?.puzzleId, live?.sessionId]);

  if (!live || !entry) return null;
  return <StageSession key={live.sessionId} session={live} entry={entry} runtime={runtime} />;
}

function StageSession({
  session,
  entry,
  runtime,
}: {
  readonly session: WorldSession;
  readonly entry: WorldViewEntry;
  readonly runtime: EngineRuntime;
}) {
  const { puzzleId, sessionId } = session;
  const { manifest } = entry;
  const [mount, setMount] = useState<PuzzleMount | null>(null);
  const [prepared, setPrepared] = useState<PreparedWorldModel | null>(null);
  const phase = usePresentation((state) => state.phase);
  const scene = useThree((state) => state.scene);

  // Mount: the anchor of the hotspot the rig is inspecting; once the camera has arrived without
  // one (a dialogue opened the puzzle), the first anchor in this zone.
  useFrame(() => {
    if (mount) return;
    const zoneId = runtime.controller.zoneId;
    const hotspotId = runtime.controller.inspectingHotspotId;
    let anchor = hotspotId !== undefined ? anchorForHotspot(puzzleId, zoneId, hotspotId) : undefined;
    if (!anchor && phase !== "pushing" && phase !== "idle") anchor = firstAnchorInZone(puzzleId, zoneId);
    if (anchor) {
      const eye = runtime.controller.pose.eye;
      const next = mountFromAnchor(anchor, [eye.x, eye.y, eye.z]);
      setMount(next);
      worldStageStore.setState({ mount: next });
    } else if (phase !== "pushing" && phase !== "idle") {
      fail(sessionId, `no device anchor for ${puzzleId} in ${zoneId}`);
    }
  });

  // Model: fetched as soon as the session starts, so it is ready when the camera arrives.
  useEffect(() => {
    let cancelled = false;
    let owned: PreparedWorldModel | null = null;
    loadWorldGltf(manifest.modelUrl).then(
      (gltf) => {
        if (cancelled) return;
        owned = prepareWorldModel(gltf.scene);
        if (owned.strippedLights > 0 && import.meta.env.DEV) {
          console.warn(`[tier B] ${manifest.modelUrl} contains ${owned.strippedLights} light(s); removed.`);
        }
        setPrepared(owned);
        worldStageStore.setState({ status: "ready", bounds: owned.bounds });
      },
      (error: unknown) => {
        if (!cancelled) fail(sessionId, error);
      },
    );
    return () => {
      cancelled = true;
      owned?.dispose();
    };
  }, [manifest.modelUrl, sessionId]);

  // The level's low-detail stand-in, when the level exports one, is hidden while mounted.
  useEffect(() => {
    if (!prepared || !mount) return undefined;
    const standIn = scene.getObjectByName(`PZLSTAND_${mount.hotspotId}`) ?? scene.getObjectByName(`PZLSTAND_${puzzleId}`);
    if (!standIn || !standIn.visible) return undefined;
    standIn.visible = false;
    return () => {
      standIn.visible = true;
    };
  }, [prepared, mount, scene, puzzleId]);

  // Clear the line of sight: level geometry hanging between the camera and the device face is
  // clipped inside a box in front of the face while the mechanism is mounted (`sight.ts`).
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    if (!prepared?.bounds || !mount) return undefined;
    const sight = clearSight({
      scene,
      renderer: gl,
      mount,
      bounds: prepared.bounds,
      ...(manifest.mountOffset ? { mountOffset: manifest.mountOffset } : {}),
      exclude: [prepared.model.root as Object3D],
    });
    if (import.meta.env.DEV && sight.clipped.length > 0) console.info(`[tier B] clear sight to ${puzzleId}: ${sight.clipped.join(", ")}`);
    return sight.restore;
  }, [prepared, mount, scene, gl, manifest.mountOffset, puzzleId]);

  const View = lazyView(puzzleId, entry);
  const context = useMemo<WorldStageContextValue | null>(
    () => (prepared ? { model: prepared.model, rest: prepared.rest } : null),
    [prepared],
  );
  // The ring is a keyboard and controller aid: hidden while the player works the device with
  // the mouse or a finger, and once the puzzle is solved (the door swings open behind it).
  const focusedControlId = useWorldStage((state) =>
    state.navigating && !state.solved && session.interactive ? state.focusedControlId : null,
  );
  const origin = mount ? modelOrigin(mount, manifest.mountOffset) : null;

  if (!mount || !prepared || !context || !origin) return null;
  return (
    <>
      <group position={origin as [number, number, number]} quaternion={mount.quaternion as [number, number, number, number]}>
        <primitive object={prepared.model.root} />
      </group>
      <WorldStageContext.Provider value={context}>
        <ViewBoundary onError={(error) => fail(sessionId, error)}>
          <Suspense fallback={null}>
            <View {...session.props} manifest={manifest} mount={mount} interactive={session.interactive} />
          </Suspense>
        </ViewBoundary>
      </WorldStageContext.Provider>
      <FocusRing hit={focusedControlId ? prepared.model.hits.get(focusedControlId) : undefined} />
      <PointerInput hits={prepared.model.hits} entry={entry} />
    </>
  );
}

const ndc = new Vector2();
const raycaster = new Raycaster();
const scratch = new Vector3();

/**
 * Mouse and touch on the canvas: ray cast against `HIT_` boxes only. A press on a hit is taken
 * from the engine (no look drag); a press anywhere else is left to it.
 */
function PointerInput({ hits, entry }: { readonly hits: ReadonlyMap<string, Mesh>; readonly entry: WorldViewEntry }) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const controls = entry.manifest.controls;

  useEffect(() => {
    const canvas = gl.domElement;
    const targets = [...hits.entries()].filter(([id]) => controls.some((control) => control.id === id));
    const objects: Object3D[] = targets.map(([, mesh]) => mesh);
    const idOf = new Map<Object3D, string>(targets.map(([id, mesh]) => [mesh, id]));
    let drag: { pointerId: number; track: DragTrack; mesh: Mesh } | null = null;
    let wheelCarry = 0;

    const pick = (event: { clientX: number; clientY: number }) => {
      const rect = canvas.getBoundingClientRect();
      if (!(rect.width > 0) || !(rect.height > 0)) return null;
      ndc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -(((event.clientY - rect.top) / rect.height) * 2 - 1));
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObjects(objects, false)[0];
      const id = hit ? idOf.get(hit.object) : undefined;
      return hit && id ? { id, mesh: hit.object as Mesh, point: hit.point.clone(), rect } : null;
    };
    const live = () => {
      const state = worldStageStore.getState();
      return state.session?.interactive === true && state.status === "ready";
    };
    const send = (inputs: readonly (WorldInput | null)[]) => {
      for (const input of inputs) if (input) sendWorldInput(input);
    };
    const screenCentre = (mesh: Mesh, rect: DOMRect) => {
      const box = mesh.geometry.boundingBox;
      if (box) box.getCenter(scratch);
      else scratch.set(0, 0, 0);
      mesh.localToWorld(scratch).project(camera);
      return { x: rect.left + ((scratch.x + 1) / 2) * rect.width, y: rect.top + ((1 - scratch.y) / 2) * rect.height };
    };

    const onDown = (event: PointerEvent) => {
      if (!live() || event.button > 0) return;
      const found = pick(event);
      if (!found) return;
      const control = controls.find((entry) => entry.id === found.id);
      if (!control) return;
      event.stopPropagation();
      event.preventDefault();
      worldStageStore.setState({ activeControlId: control.id, navigating: false });
      const source = event.pointerType === "touch" ? "touch" : "pointer";
      drag = {
        pointerId: event.pointerId,
        mesh: found.mesh,
        track: beginDrag(control, source, event.clientX, event.clientY, screenCentre(found.mesh, found.rect)),
      };
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Best effort (synthetic events).
      }
    };
    const onMove = (event: PointerEvent) => {
      if (drag && event.pointerId === drag.pointerId) {
        event.stopPropagation();
        const { track, inputs } = moveDrag(drag.track, event.clientX, event.clientY);
        drag = { ...drag, track };
        if (live()) send(inputs);
        return;
      }
      if (event.pointerType === "mouse") canvas.style.cursor = live() && pick(event) ? "pointer" : "";
    };
    const onUp = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      event.stopPropagation();
      const { mesh, track } = drag;
      drag = null;
      let at: { u: number; v: number } | undefined;
      const found = pick(event);
      if (found && found.id === track.controlId && mesh.geometry.boundingBox) {
        at = hitUv(mesh.worldToLocal(found.point), mesh.geometry.boundingBox);
      }
      if (live()) send([endDrag(track, at)]);
    };
    const onCancel = (event: PointerEvent) => {
      if (drag && event.pointerId === drag.pointerId) drag = null;
    };
    const onWheel = (event: WheelEvent) => {
      if (!live()) return;
      const found = pick(event);
      const control = found ? controls.find((entry) => entry.id === found.id) : undefined;
      if (!control || control.drag.kind === "press") return;
      event.preventDefault();
      event.stopPropagation();
      const result = wheelSteps(control, wheelCarry, event.deltaY);
      wheelCarry = result.carried;
      send(result.inputs);
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("wheel", onWheel);
      canvas.style.cursor = "";
    };
  }, [gl, camera, hits, controls]);

  return null;
}
