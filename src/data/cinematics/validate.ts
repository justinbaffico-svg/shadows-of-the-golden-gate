import { SOUND_CUE_IDS } from "../../contracts/audio.js";
import { SPEAKER_IDS, validateTokenizedText } from "../../contracts/characters.js";
import type { CinematicDefinition, CinematicShot } from "../../contracts/cinematics.js";
import { STATE_FLAG_IDS } from "../../contracts/flags.js";
import type { ZoneId } from "../../contracts/zones.js";
import { ALL_DIALOGUE_TREES, IN_WORLD_DOCUMENTS } from "../scripts/index.js";
import { ZONE_SCENES } from "../../scenes/index.js";
import { getCharactersConfig } from "../../state/characters.js";
import { STORY_INDEX } from "../../state/story-data.js";

export interface CinematicValidationAssets {
  readonly panels: ReadonlySet<string>;
  /** The same character:pose keys used by the renderer, including permitted silhouettes. */
  readonly poses: ReadonlySet<string>;
  readonly props?: ReadonlyMap<string, { readonly zoneId: string; readonly actions: readonly string[] }>;
}
const trees = new Map(ALL_DIALOGUE_TREES.map((tree) => [tree.treeId, tree]));
const documents = new Set(IN_WORLD_DOCUMENTS.map((doc) => doc.docId));
const audio = new Set<string>(SOUND_CUE_IDS);
const speakers = new Set<string>(SPEAKER_IDS);
const flags = new Set<string>(STATE_FLAG_IDS);
const validPoint = (p: readonly number[]) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);

/** Cross-reference and order validation does not require the optional raster files to exist. */
export function validateCinematics(
  cinematics: readonly CinematicDefinition[],
  assets: CinematicValidationAssets,
): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const declaredNodes = new Set<string>();
  const checkCamera = (label: string, zoneId: string, cameraNode: string) => {
    const scene = ZONE_SCENES[zoneId as ZoneId];
    if (!scene) errors.push(`${label}: unknown zone ${zoneId}`);
    else if (!scene.cameraNodes.some((node) => node.nodeId === cameraNode)) errors.push(`${label}: camera ${cameraNode} is not in ${zoneId}`);
  };
  for (const cinematic of cinematics) {
    const label = cinematic.id;
    if (ids.has(label)) errors.push(`${label}: duplicate cinematic ID`);
    ids.add(label);
    if (cinematic.shots.length === 0) errors.push(`${label}: empty shot list`);
    const tree = cinematic.treeId ? trees.get(cinematic.treeId) : undefined;
    if (cinematic.treeId && !tree) errors.push(`${label}: unknown tree ${cinematic.treeId}`);
    if (tree && (!cinematic.startNodeId || !tree.nodes[cinematic.startNodeId])) errors.push(`${label}: invalid start node ${cinematic.startNodeId}`);
    const nodeIds = cinematic.nodeIds ?? [];
    if (tree && nodeIds[0] !== cinematic.startNodeId) errors.push(`${label}: node path must begin at startNodeId`);
    for (let at = 0; at < nodeIds.length; at++) {
      const nodeId = nodeIds[at]!;
      declaredNodes.add(`${cinematic.treeId}/${nodeId}`);
      if (!tree?.nodes[nodeId]) errors.push(`${label}: unknown node ${nodeId}`);
      const previous = at > 0 ? tree?.nodes[nodeIds[at - 1]!] : undefined;
      if (previous && previous.autoAdvanceToNodeId !== nodeId) errors.push(`${label}: node path crosses an authored choice or is out of order at ${nodeId}`);
    }
    const shotIds = new Set<string>();
    const covered = new Map<string, { lineId: string; range: readonly [number, number]; shot: number }[]>();
    let lastPathIndex = -1;
    cinematic.shots.forEach((shot, shotIndex) => {
      const here = `${label}/${shot.id}`;
      if (shotIds.has(shot.id)) errors.push(`${here}: duplicate shot ID`);
      shotIds.add(shot.id);
      if (shot.durationMs !== "line" && (!Number.isFinite(shot.durationMs) || shot.durationMs < 0)) errors.push(`${here}: invalid duration`);
      if (shot.durationMs === "line" && !shot.syncLineIds.length) errors.push(`${here}: line duration needs a voice line`);
      if (shot.audioCue && !audio.has(shot.audioCue)) errors.push(`${here}: unknown audioCue ${shot.audioCue}`);
      if (shot.lineRange && (shot.syncLineIds.length !== 1 || shot.lineRange[0] < 0 || shot.lineRange[1] > 1 || shot.lineRange[0] >= shot.lineRange[1])) errors.push(`${here}: invalid split-line interval`);
      if (shot.holdAfterMs !== undefined && shot.holdAfterMs < 0) errors.push(`${here}: negative hold`);
      for (const fade of [shot.fadeIn, shot.fadeOut]) if (fade && (!Number.isFinite(fade.ms) || fade.ms < 0)) errors.push(`${here}: invalid fade`);
      const shotTreeId = shot.treeId ?? cinematic.treeId;
      const node = shot.nodeId && shotTreeId ? trees.get(shotTreeId)?.nodes[shot.nodeId] : undefined;
      if (shot.nodeId && !node) errors.push(`${here}: unknown owner ${shotTreeId}/${shot.nodeId}`);
      if (shot.syncLineIds.length && !node) errors.push(`${here}: spoken shot needs an authored node owner`);
      if (shot.syncLineIds.length && shot.nodeId) {
        const pathIndex = nodeIds.indexOf(shot.nodeId);
        if (pathIndex < 0 || pathIndex < lastPathIndex) errors.push(`${here}: owner is absent or out of path order`);
        lastPathIndex = pathIndex;
      }
      for (const lineId of shot.syncLineIds) {
        if (!node?.lines.some((line) => line.lineId === lineId)) errors.push(`${here}: line ${lineId} does not belong to ${shot.nodeId}`);
        const key = `${shotTreeId}/${shot.nodeId}`;
        const entries = covered.get(key) ?? [];
        entries.push({ lineId, range: shot.lineRange ?? [0, 1], shot: shotIndex });
        covered.set(key, entries);
      }
      if (shot.emptyStage && shot.standees?.length) errors.push(`${here}: an empty stage cannot include standees`);
      if (shot.kind === "ENGINE") {
        checkCamera(here, shot.zoneId, shot.cameraNode);
        if (shot.framing) {
          const { eye, target } = shot.framing;
          if (!validPoint(eye) || !validPoint(target) || (eye[0] === target[0] && eye[2] === target[2])) {
            errors.push(`${here}: framing requires two finite positions with a horizontal sight line`);
          } else if (shot.move === "pan" || shot.move === "glide" || shot.yawDeg !== undefined || shot.pitchDeg !== undefined) {
            errors.push(`${here}: explicit framing cannot be combined with node rotation or glide`);
          } else if (shot.move === "push" || shot.move === "drift") {
            const distance = Math.hypot(eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]);
            if ((shot.move === "drift" ? 0.15 : shot.meters ?? 0.3) >= distance) errors.push(`${here}: camera crosses its subject`);
          }
        }
      }
      if ((shot.kind === "PANEL" || shot.kind === "CARD") && shot.panelId && !assets.panels.has(shot.panelId)) errors.push(`${here}: unknown panel ${shot.panelId}`);
      if (shot.kind === "INSERT" && !documents.has(shot.docId)) errors.push(`${here}: unknown document ${shot.docId}`);
      if (shot.kind === "INSERT") for (const lineId of Object.keys(shot.highlightsByLine ?? {})) if (!shot.syncLineIds.includes(lineId)) errors.push(`${here}: highlight line ${lineId} is not synchronized`);
      if (shot.kind === "CARD") for (const issue of validateTokenizedText(shot.text, getCharactersConfig())) errors.push(`${here}: ${issue.message}`);
      if (shot.portraitCharacterId && !speakers.has(shot.portraitCharacterId)) errors.push(`${here}: unknown portrait character ${shot.portraitCharacterId}`);
      for (const standee of shot.standees ?? []) {
        if (standee.stand !== undefined && !validPoint(standee.stand)) errors.push(`${here}: invalid standee position`);
        if (!assets.poses.has(`${standee.characterId}:${standee.pose}`)) errors.push(`${here}: unknown character/pose ${standee.characterId}:${standee.pose}`);
        if (shot.kind !== "ENGINE") errors.push(`${here}: standee requires an engine zone`);
        else {
          const scene = ZONE_SCENES[shot.zoneId];
          if (!scene?.cameraNodes.some((node) => node.nodeId === standee.at) && !scene?.hotspots.some((hotspot) => hotspot.hotspotId === standee.at)) errors.push(`${here}: unknown standee anchor ${standee.at}`);
        }
      }
      for (const cue of shot.propCues ?? []) {
        if (cue.reducedCutAt !== undefined && !(Number.isFinite(cue.reducedCutAt) && cue.reducedCutAt > 0 && cue.reducedCutAt < 1)) {
          errors.push(`${here}: reducedCutAt must be a fraction between zero and one`);
        }
        if (!cue.prop.startsWith("prop-")) errors.push(`${here}: prop must have the prop- prefix`);
        if (assets.props) {
          const prop = assets.props.get(cue.prop);
          if (!prop) errors.push(`${here}: unregistered prop ${cue.prop}`);
          else {
            if (shot.kind !== "ENGINE" || shot.zoneId !== prop.zoneId) errors.push(`${here}: prop ${cue.prop} is in another zone`);
            if (!prop.actions.includes(cue.action)) errors.push(`${here}: unknown action ${cue.prop}/${cue.action}`);
          }
        }
      }
    });
    for (const nodeId of nodeIds) {
      const node = tree?.nodes[nodeId];
      if (!node) continue;
      const entries = covered.get(`${cinematic.treeId}/${nodeId}`) ?? [];
      const actual: string[] = [];
      let offset = 0;
      while (offset < entries.length) {
        const first = entries[offset]!;
        actual.push(first.lineId);
        let end = 0;
        let previousShot = first.shot - 1;
        do {
          const entry = entries[offset]!;
          if (entry.range[0] !== end) errors.push(`${label}/${nodeId}/${entry.lineId}: split coverage has a gap or overlap`);
          if (entry.range[0] > 0 && entry.shot !== previousShot + 1) errors.push(`${label}/${nodeId}/${entry.lineId}: shared voice shots must be adjacent`);
          end = entry.range[1];
          previousShot = entry.shot;
          offset++;
        } while (offset < entries.length && entries[offset]!.lineId === first.lineId);
        if (end !== 1) errors.push(`${label}/${nodeId}/${first.lineId}: line is only partially covered`);
      }
      const expected = node.lines.map((line) => line.lineId);
      if (JSON.stringify(actual) !== JSON.stringify(expected)) errors.push(`${label}/${nodeId}: line coverage/order mismatch; expected ${expected.join(",")}, got ${actual.join(",")}`);
    }
    const handoff = cinematic.handoff;
    if (handoff.zoneId && handoff.cameraNode) checkCamera(`${label}/handoff`, handoff.zoneId, handoff.cameraNode);
    if (handoff.treeId && !trees.has(handoff.treeId)) errors.push(`${label}: unknown handoff tree ${handoff.treeId}`);
    if (handoff.nodeId && !trees.get(handoff.treeId ?? cinematic.treeId ?? "")?.nodes[handoff.nodeId]) errors.push(`${label}: unknown handoff node ${handoff.nodeId}`);
    if (handoff.mode === "secondChance" && (cinematic.maxDurationMs === undefined || cinematic.maxDurationMs > 6000 || cinematic.shots.some((shot) => shot.letterbox !== false))) errors.push(`${label}: stingers need no letterbox and a six-second deadline`);
    if (cinematic.trigger?.kind === "flag" || cinematic.trigger?.kind === "act") if (!flags.has(cinematic.trigger.id ?? "")) errors.push(`${label}: invalid trigger flag`);
    if (cinematic.trigger?.kind === "dag" && !STORY_INDEX.nodesById.has(cinematic.trigger.id ?? "")) errors.push(`${label}: invalid DAG trigger`);
    for (const panelId of Object.values(cinematic.variants ?? {})) if (!assets.panels.has(panelId)) errors.push(`${label}: unknown variant panel ${panelId}`);
    if (cinematic.variantAudioCues) {
      for (const key of Object.keys(cinematic.variants ?? {})) if (!cinematic.variantAudioCues[key]) errors.push(`${label}: variant ${key} has no audio cue`);
      for (const [key, cue] of Object.entries(cinematic.variantAudioCues)) {
        if (!cinematic.variants?.[key]) errors.push(`${label}: audio cue for unknown variant ${key}`);
        if (!audio.has(cue)) errors.push(`${label}: unknown variant audioCue ${cue}`);
      }
    }
  }
  // A newly authored cinematic must not silently fall back to ordinary dialogue forever.
  for (const tree of ALL_DIALOGUE_TREES) for (const node of Object.values(tree.nodes)) if (node.kind === "cinematic" && !declaredNodes.has(`${tree.treeId}/${node.nodeId}`)) errors.push(`${tree.treeId}/${node.nodeId}: authored cinematic node is not staged`);
  return errors;
}

/** Voice identity order after joining split shots. Useful to the Director and regression tests. */
export function cinematicLineOrder(shots: readonly CinematicShot[]): string[] {
  const out: string[] = [];
  for (const shot of shots) for (const lineId of shot.syncLineIds) if (out.at(-1) !== lineId) out.push(lineId);
  return out;
}
