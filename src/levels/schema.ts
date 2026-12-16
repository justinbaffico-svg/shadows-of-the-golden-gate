import { z } from "zod";
import type { LevelMarkers } from "./types.js";

/**
 * zod schema for `src/levels/data/<levelId>.markers.json` (spec §4, version 1, contract v1.1).
 * Zone ids are validated as strings here; `verify:levels` checks canonical levels against
 * `ZoneId` separately so the fixture's synthetic ids stay legal.
 */

const finite = z.number().refine(Number.isFinite, "must be finite");
const vec3 = z.tuple([finite, finite, finite]);
const box = z
  .strictObject({ min: vec3, max: vec3 })
  .refine((b) => b.min.every((v, i) => v <= b.max[i]!), "box min must be <= max on every axis");
const tier = z.enum(["mobile", "laptop", "ultra"]);
const stats = z.strictObject({ triangles: z.number().int().nonnegative(), meshes: z.number().int().nonnegative() });
const tierStats = z.strictObject({ mobile: stats, laptop: stats, ultra: stats });
const id = z.string().min(1);

const door = z.strictObject({
  doorId: id,
  nodeName: id,
  solidId: id,
  motion: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("hinge"), openYawRad: finite }),
    z.strictObject({ kind: z.literal("slide"), offset: vec3 }),
  ]),
  fromZoneId: id,
  toZoneId: id,
  transitionHotspotId: id.optional(),
  startsOpen: z.boolean().optional(),
});

const light = z
  .strictObject({
    id,
    kind: z.enum(["point", "spot"]),
    position: vec3,
    target: vec3.optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    intensity: finite.nonnegative(),
    distance: finite.positive(),
    angleRad: finite.positive().optional(),
    castShadow: z.boolean(),
    minTier: tier,
    zoneIds: z.array(id),
    pool: z.strictObject({ y: finite, radius: finite.positive() }).optional(),
    nightOnly: z.boolean().optional(),
  })
  .refine((l) => !(l.kind === "spot" && l.pool), "only a point light can have a ground pool")
  .refine((l) => !(l.kind === "point" && l.castShadow), "a point light must never cast shadows");

export const LevelMarkersSchema = z.strictObject({
  version: z.literal(1),
  levelId: id,
  glb: id,
  zones: z
    .array(
      z.strictObject({
        zoneId: id,
        origin: z.strictObject({
          position: vec3,
          yawQuarterTurns: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
        }),
        volumes: z.array(box).min(1),
        spawn: z.strictObject({ position: vec3, yawRad: finite }),
      }),
    )
    .min(1),
  nav: z.strictObject({
    supports: z
      .array(
        z.strictObject({
          id,
          y: finite,
          minXZ: z.tuple([finite, finite]),
          maxXZ: z.tuple([finite, finite]),
        }),
      )
      .min(1),
    stepLinks: z.array(z.tuple([id, id])),
    solids: z.array(
      z
        .strictObject({ id, min: vec3, max: vec3 })
        .refine((b) => b.min.every((v, i) => v <= b.max[i]!), "solid min must be <= max on every axis"),
    ),
  }),
  doors: z.array(door),
  hotspots: z.array(
    z.strictObject({
      hotspotId: id,
      zoneId: id,
      position: vec3,
      interactionRadiusMeters: finite.positive().optional(),
      highlightNodes: z.array(id).optional(),
    }),
  ),
  cameraNodes: z.array(
    z.strictObject({
      zoneId: id,
      nodeId: id,
      position: vec3,
      quaternion: z.tuple([finite, finite, finite, finite]),
    }),
  ),
  lights: z.array(light),
  tierNodes: z.strictObject({ laptopOnly: z.array(id), ultraOnly: z.array(id) }),
  chunks: z.array(
    z.strictObject({
      chunkId: id,
      nodes: z.array(id),
      visibleFromZones: z.array(id),
      stats: tierStats,
    }),
  ),
  stats: tierStats,
});

export type ParsedLevelMarkers = z.infer<typeof LevelMarkersSchema>;

/**
 * Parses raw markers JSON. Throws with every schema issue listed. Markers written before
 * contract v1.1 (no `chunks`) are accepted by `parseLevelMarkersLenient` only.
 */
export function parseLevelMarkers(raw: unknown): LevelMarkers {
  const parsed = LevelMarkersSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`);
    throw new Error(`Invalid level markers:\n  ${issues.join("\n  ")}`);
  }
  return parsed.data as LevelMarkers;
}

/**
 * Runtime loader used by the registry: accepts pre-1.1 markers without `chunks` by treating
 * every static node as one chunk visible from every zone (Ultra semantics on every tier), so a
 * stale fixture still loads. `verify:levels` uses the strict parser and reports the gap.
 */
export function parseLevelMarkersLenient(raw: unknown): LevelMarkers {
  if (raw && typeof raw === "object" && !("chunks" in raw)) {
    const record = raw as { zones?: { zoneId?: unknown }[]; stats?: unknown };
    return parseLevelMarkers({
      ...raw,
      chunks: [
        {
          chunkId: "__all__",
          nodes: [],
          visibleFromZones: (record.zones ?? []).map((zone) => zone.zoneId),
          stats: record.stats,
        },
      ],
    });
  }
  return parseLevelMarkers(raw);
}

/** The pre-1.1 synthetic chunk: an empty node list means "every node not in another chunk". */
export const CATCH_ALL_CHUNK_ID = "__all__";
