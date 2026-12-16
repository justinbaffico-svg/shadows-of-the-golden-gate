import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, Object3D, SRGBColorSpace, TextureLoader, type Group, type InstancedMesh, type Texture } from "three";
import type { GraphicsTierId } from "../contracts/graphics.js";
import type { ZoneId } from "../contracts/zones.js";
import type { ProgressState } from "../state/progression.js";
import { CELL_14D_STAND, charactersPresent } from "../state/character-presence.js";
import { PALACE_PODIUM_MARK } from "../data/finds/palace.js";
import { resolveStandee, STANDEE_CAPS } from "../art/standees-manifest.js";
import { ZONE_SCENES } from "./index.js";
import { resolveAtmosphere } from "../levels/atmosphere.js";
import { levelForZone } from "../levels/registry.js";
import { localToLevel } from "../levels/space.js";
import { useSettings } from "../state/settings.js";
import { applyStandeeLighting, createStandeeMesh, setStandeeMap, updateStandeeFrame } from "./standee-material.js";
import { breathingAmount, breathingPhase, standeeLighting, STANDEE_UNLIT_LEVEL_FALLBACK, type StandeeLighting } from "./standee-lighting.js";

export interface StandeeCue {
  readonly characterId: string;
  readonly pose: string;
  readonly at?: string;
  /** Zone-local feet position that overrides the anchor point (a figure behind cell bars). */
  readonly stand?: readonly [number, number, number];
}
export interface StagedCharacter extends StandeeCue { readonly position: readonly [number, number, number]; readonly hotspotId?: string }

/** Active talk hotspot for the archive curator in zone 2a, routed by current story state. */
export function presidioCuratorTalkHotspotId(progress: ProgressState): string {
  const flags = new Set<string>(progress.flags);
  if (flags.has("act4_started") && progress.clues.includes("clue_lidar_planted_cufflink_proof")) {
    return "hotspot_2a_dialogue_act4_bunker_snoop";
  }
  if (flags.has("act2_started")) {
    return "hotspot_2a_dialogue_act2_curator_followup";
  }
  return "hotspot_2a_dialogue_act1_curator_interrogation";
}

/** Talk anchors remain authoritative. Staging never creates a dialogue or changes its gates. */
const TALK_ANCHORS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  zone_1a_parlor: { suspect_victorian: "hotspot_1a_dialogue_julian_interrogation" },
  zone_2a_military_archive: { suspect_presidio: "hotspot_2a_dialogue_act1_curator_interrogation" },
  zone_3a_cable_turnaround: { suspect_cable: "hotspot_3a_dialogue_otis_turnaround" },
  zone_3b_pier43_boardwalk: { suspect_wharf: "hotspot_3b_dialogue_dante_act2" },
  zone_3c_penny_arcade: { suspect_cable: "hotspot_3c_dialogue_oracle_and_otis_act2" },
  zone_3d_chandlery_office: { suspect_wharf: "hotspot_3d_dialogue_fail_wharf_snoop_caught" },
  zone_6a_lagoon_pavilion: { suspect_palace: "hotspot_6a_dialogue_keynote_founder" },
  zone_7a_alcatraz_powerhouse: { suspect_wharf: "hotspot_7a_dialogue_radar_and_powerhouse" },
  zone_7b_cellhouse_broadway: { suspect_presidio: "hotspot_7b_dialogue_broadway_double_cross" },
  zone_7c_brick_citadel_vault: { suspect_presidio: "hotspot_7c_dialogue_citadel_vault_showdown" },
};

/** Where the head sits on a standee quad (fraction of its height): the talk bubble anchor. */
export const STANDEE_HEAD_FRACTION = 0.86;
/** Share of the quad width the figure's body really fills (the art has alpha margins). */
export const STANDEE_BODY_WIDTH_FRACTION = 0.62;

export interface StandeeTarget {
  readonly characterId: string;
  readonly pose: string;
  /** Feet (floor point under the quad centre). */
  readonly base: readonly [number, number, number];
  readonly heightMeters: number;
  readonly widthMeters: number;
  /** The talk bubble / aim anchor at the pose's head height. */
  readonly head: readonly [number, number, number];
  /** For a figure behind a grille, trace to the aperture on the eye-to-head ray. */
  readonly sightPoint?: (eye: { x: number; y: number; z: number }) => StandeeTarget["head"] | null;
  /** The character's talk anchor hotspot here (live or still gated), if any. */
  readonly hotspotIds: readonly string[];
}

/**
 * The level collision box covers the entire west block, including the space behind the
 * bars. Only the open front of this cell can expose the figure. Keep the head for picking
 * and distance, and trace every intervening obstacle up to the bars for visibility.
 */
function cell14DSightPoint(head: StandeeTarget["head"]): NonNullable<StandeeTarget["sightPoint"]> {
  // Level coordinates of the opening between the partitions and rails in alcatraz_parts.cell_row.
  const frontX = -35.15;
  return (eye) => {
    if (eye.x <= frontX) return null;
    const t = (frontX - head[0]) / (eye.x - head[0]);
    const y = head[1] + t * (eye.y - head[1]);
    const z = head[2] + t * (eye.z - head[2]);
    return y > 9.06 && y < 11.38 && z > -64.325 && z < -62.795 ? [frontX, y, z] : null;
  };
}

/**
 * The figures on stage in `zoneId` as interaction targets: the whole visible body picks the
 * character's talk hotspot, and that hotspot's marker sits at the head, so a kneeling
 * contractor is as clickable as a standing one.
 */
export function standeeTargets(zoneId: ZoneId, progress: ProgressState, graphicsTier: GraphicsTierId): readonly StandeeTarget[] {
  return stageCharacters(zoneId, progress, graphicsTier).flatMap((character) => {
    const asset = resolveStandee(character.characterId, character.pose);
    if (!asset) return [];
    const hotspotIds = character.hotspotId ? [character.hotspotId] : [];
    const [x, y, z] = character.position;
    const head = [x, y + asset.heightMeters * STANDEE_HEAD_FRACTION, z] as const;
    return [{
      characterId: character.characterId,
      pose: character.pose,
      base: character.position,
      heightMeters: asset.heightMeters,
      widthMeters: asset.widthMeters,
      head,
      ...(character.stand === CELL_14D_STAND ? { sightPoint: cell14DSightPoint(head) } : {}),
      hotspotIds,
    }];
  });
}

export function stageCharacters(zoneId: ZoneId, progress: ProgressState, graphicsTier: GraphicsTierId, cinematicStandees: readonly StandeeCue[] = [], activeSpeakerId?: string): readonly StagedCharacter[] {
  // Who is here comes from the same table that decides whether they can be talked to.
  const list: readonly StandeeCue[] = charactersPresent(zoneId, progress);
  // A shot pose supersedes that character's ordinary pose, and counts against the same cap.
  const byCharacter = new Map(cinematicStandees.map((cue) => [cue.characterId, cue]));
  for (const { characterId, pose, at, stand } of list) {
    if (!byCharacter.has(characterId)) byCharacter.set(characterId, { characterId, pose, at, ...(stand ? { stand } : {}) });
  }
  const cues = [...byCharacter.values()];
  if (activeSpeakerId) cues.sort((a, b) => Number(b.characterId === activeSpeakerId) - Number(a.characterId === activeSpeakerId));
  const scene = ZONE_SCENES[zoneId];
  return cues.slice(0, STANDEE_CAPS[graphicsTier]).flatMap((cue) => {
    if (!scene || !resolveStandee(cue.characterId, cue.pose)) return [];
    // The shared epilogue conversation has one hotspot: arrange the cast at its authored camera anchors.
    const epilogue = cue.pose.includes("epilogue");
    // The Palace founder at the podium mic (rehearsal, C8) stands on the stage, away from her talk spot.
    const onPodium = zoneId === "zone_6a_lagoon_pavilion" && cue.characterId === "suspect_palace" && cue.pose === "mira_podium_spotlit";
    const talkId = epilogue || onPodium ? undefined : zoneId === "zone_2a_military_archive" && cue.characterId === "suspect_presidio" ? presidioCuratorTalkHotspotId(progress) : cue.pose === "dante_launch_ready" && zoneId === "zone_3b_pier43_boardwalk" ? "hotspot_3b_dialogue_dante_act5_alliance" : TALK_ANCHORS[zoneId]?.[cue.characterId];
    const hotspot = onPodium ? undefined : scene.hotspots.find((h) => h.hotspotId === (talkId ?? cue.at));
    if (cue.stand) {
      // An exact, sealed spot (no nav floor needed); the body still picks the talk hotspot.
      const origin = levelForZone(zoneId)?.markers.zones.find((z) => z.zoneId === zoneId)?.origin;
      if (!origin) return [];
      const position = localToLevel(origin, cue.stand);
      return [{ ...cue, position, ...(hotspot?.target.kind === "dialogue" ? { hotspotId: hotspot.hotspotId } : {}) }];
    }
    const camera = scene.cameraNodes.find((n) => n.nodeId === cue.at);
    const point = onPodium ? PALACE_PODIUM_MARK : hotspot?.position ?? camera?.position;
    if (!point) return [];
    const inside = (f: (typeof scene.walkBounds.floors)[number]) => point[0] >= f.min[0] && point[0] <= f.max[0] && point[2] >= f.min[2] && point[2] <= f.max[2];
    // Continuous levels stack storeys (cellar -2.7, main 0, upper 3.96): stand on the highest
    // walking surface below the anchor, not the first one in plan. Legacy zones are unchanged.
    const floorY = scene.level
      ? scene.walkBounds.floors.filter((f) => inside(f) && f.min[1] <= point[1] + 0.1).reduce((best, f) => Math.max(best, f.min[1]), -Infinity)
      : Math.max(0, scene.walkBounds.floors.find(inside)?.min[1] ?? 0);
    if (!Number.isFinite(floorY)) return [];
    return [{ ...cue, position: [point[0], floorY, point[2]] as const, ...(hotspot?.target.kind === "dialogue" ? { hotspotId: hotspot.hotspotId } : {}) }];
  });
}

function fogTexture(label: string): Texture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas"); canvas.width = 128; canvas.height = 256;
  const context = canvas.getContext("2d"); if (!context) return null;
  const gradient = context.createRadialGradient(64, 130, 10, 64, 130, 120);
  gradient.addColorStop(0, "rgba(130,145,151,.88)"); gradient.addColorStop(.55, "rgba(96,116,128,.72)"); gradient.addColorStop(1, "rgba(56,73,85,0)");
  context.fillStyle = gradient; context.fillRect(0, 0, 128, 256);
  if (import.meta.env.DEV) { context.fillStyle = "#eef0e9"; context.font = "9px sans-serif"; context.textAlign = "center"; context.fillText(label, 64, 132, 115); }
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; return texture;
}

function CharacterQuad({ character, graphicsTier, lighting }: { readonly character: StagedCharacter; readonly graphicsTier: GraphicsTierId; readonly lighting: StandeeLighting }) {
  const asset = resolveStandee(character.characterId, character.pose)!;
  const group = useRef<Group>(null);
  const reduceMotion = useSettings((state) => state.reduceMotion);
  const fallback = useMemo(() => fogTexture(character.pose), [character.pose]);
  const [texture, setTexture] = useState<Texture | null>(null);
  // One 1 x 8 strip and one shader per figure: 16 triangles, one draw, lit from uniforms only.
  const mesh = useMemo(
    () => createStandeeMesh({ tier: graphicsTier, widthMeters: asset.widthMeters, heightMeters: asset.heightMeters, phase: breathingPhase(character.characterId) }),
    [graphicsTier, asset.widthMeters, asset.heightMeters, character.characterId],
  );
  useEffect(() => () => { mesh.geometry.dispose(); mesh.material.dispose(); }, [mesh]);
  useEffect(() => {
    setTexture(null);
    if (!asset.available) return;
    let alive = true;
    const loaded = new TextureLoader().load(asset.src, (result) => { result.colorSpace = SRGBColorSpace; if (alive) setTexture(result); }, undefined, () => { if (alive) setTexture(null); });
    return () => { alive = false; loaded.dispose(); };
  }, [asset.src, asset.available]);
  useEffect(() => () => fallback?.dispose(), [fallback]);
  useEffect(() => setStandeeMap(mesh.material, texture ?? fallback), [mesh, texture, fallback]);
  useEffect(() => applyStandeeLighting(mesh.material, lighting), [mesh, lighting]);
  useFrame(({ camera, clock }) => {
    if (!group.current) return;
    const yaw = Math.atan2(camera.position.x - character.position[0], camera.position.z - character.position[2]);
    group.current.rotation.y = yaw;
    updateStandeeFrame(mesh.material, lighting, yaw, clock.elapsedTime, breathingAmount(reduceMotion));
  });
  return <group ref={group} name={`standee-${character.characterId}-${character.pose}`} position={[...character.position]} userData={{ characterId: character.characterId, hotspotId: character.hotspotId, pose: character.pose }}>
    <primitive object={mesh} />
  </group>;
}

/** Lighting for each staged figure from the hosting level's resolved look and its marker lamps. */
function useStandeeLighting(zoneId: ZoneId, timeOfDay: ProgressState["timeOfDay"], characters: readonly StagedCharacter[]): readonly StandeeLighting[] {
  return useMemo(() => {
    const level = levelForZone(zoneId);
    if (!level) return characters.map(() => STANDEE_UNLIT_LEVEL_FALLBACK);
    // Same rule as the level's own lights (LevelScene): any time other than day is night.
    const atmosphere = resolveAtmosphere(level.atmosphere, zoneId, timeOfDay !== "day");
    return characters.map((character) => {
      const asset = resolveStandee(character.characterId, character.pose);
      return standeeLighting({ atmosphere, lights: level.markers.lights, zoneId, base: character.position, heightMeters: asset?.heightMeters ?? 1.75 });
    });
  }, [zoneId, timeOfDay, characters]);
}

/** One instanced draw for all soft contact decals; each figure itself is exactly one quad/draw. */
function ContactShadows({ characters }: { readonly characters: readonly StagedCharacter[] }) {
  const mesh = useRef<InstancedMesh>(null);
  useEffect(() => {
    const transform = new Object3D();
    characters.forEach((character, i) => {
      transform.position.set(character.position[0], character.position[1] + 0.008, character.position[2]);
      transform.rotation.set(-Math.PI / 2, 0, 0); transform.scale.set(.75, .45, 1); transform.updateMatrix(); mesh.current?.setMatrixAt(i, transform.matrix);
    });
    if (mesh.current) mesh.current.instanceMatrix.needsUpdate = true;
  }, [characters]);
  if (!characters.length) return null;
  return <instancedMesh ref={mesh} args={[undefined, undefined, characters.length]} castShadow={false} receiveShadow={false} name="standee-contact-decals">
    <planeGeometry args={[1, 1]} />
    <shaderMaterial transparent depthWrite={false} vertexShader="varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}" fragmentShader="varying vec2 vUv;void main(){float a=1.0-smoothstep(0.05,0.5,length(vUv-0.5));gl_FragColor=vec4(0.055,0.045,0.035,a*0.3);}" />
  </instancedMesh>;
}

export function CharacterStandees({ zoneId, graphicsTier, progress, cinematicStandees = [], activeSpeakerId }: { readonly zoneId: ZoneId; readonly graphicsTier: GraphicsTierId; readonly progress: ProgressState; readonly cinematicStandees?: readonly StandeeCue[]; readonly activeSpeakerId?: string }) {
  const characters = useMemo(() => stageCharacters(zoneId, progress, graphicsTier, cinematicStandees, activeSpeakerId), [zoneId, progress, graphicsTier, cinematicStandees, activeSpeakerId]);
  const lighting = useStandeeLighting(zoneId, progress.timeOfDay, characters);
  return <group name="character-staging" userData={{ excludeFromAo: true }}><ContactShadows characters={characters} />{characters.map((character, i) => <CharacterQuad key={`${character.characterId}:${character.pose}`} character={character} graphicsTier={graphicsTier} lighting={lighting[i]!} />)}</group>;
}
