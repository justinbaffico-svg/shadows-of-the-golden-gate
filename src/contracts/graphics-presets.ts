import {
  ZoneGraphicsBudgetManifestSchema,
  type ZoneGraphicsBudget,
  type ZoneGraphicsBudgetManifest,
} from "./graphics.js";
import { CANONICAL_ZONES, ZONE_IDS, type ZoneId } from "./zones.js";

const ZONE_INSTANCED_PROPS: Readonly<Record<ZoneId, string[]>> = {
  zone_1a_parlor: ["Victorian turned redwood spindles", "Eastlake dado molding tiles", "Tiffany sconce prisms"],
  zone_1b_turret_library: ["Leather-bound shelf volumes", "Leaded octagonal window mullions"],
  zone_1c_guest_bedroom: ["Four-poster turned bedposts", "Wainscot wall panels"],
  zone_1d_cellar_workshop: ["Seismic brick pier courses", "Porcelain knob-and-tube insulators"],
  zone_1e_hidden_staircase: ["Spiral timber stair treads", "Exposed lath strips"],
  zone_2a_military_archive: ["Mahogany card-catalog drawers", "Framed ordnance map moldings"],
  zone_2b_battery_overlook: ["Eucalyptus trunks", "Concrete gun-pit anchor bolts", "Iron safety railings"],
  zone_2c_plotting_bunker: ["Rivet-plate steel wall ribs", "Signal Corps relay rack modules"],
  zone_3a_cable_turnaround: ["Turntable timber planks", "Cobblestone setts", "Cast-iron track yokes"],
  zone_3b_pier43_boardwalk: ["Creosote pier pilings", "Sourdough bread bowls", "String-light bulbs"],
  zone_3c_penny_arcade: ["Mahogany penny-arcade cabinets", "Marquee incandescent bulbs", "Brass coin slots"],
  zone_3d_chandlery_office: ["Nautical chart tubes", "Brass cleat hooks", "Coiled hemp hawsers"],
  zone_3e_cable_sheave_vault: ["Idler pulley sheaves", "600V porcelain busbar standoffs", "granite vault blocks"],
  zone_4a_fort_courtyard: ["Civil War brick casemate arches", "Stacked iron cannonballs", "Granite stair risers"],
  zone_4b_powder_magazine: ["Barrel-vault brick courses", "Iron munition grate bars", "Powder kegs"],
  zone_4c_barbette_roof: ["Golden Gate Bridge steel truss rivets", "Iron cannon traverse rail plates"],
  zone_4d_counterscarp_gallery: ["1858 brick loophole embrasures", "Granite ashlar blocks"],
  zone_5a1_lands_end_terrace: ["Cypress windbreak trees", "Concrete balustrade posts"],
  zone_5a2_sutro_baths_ruins: ["Ruined concrete basin piers", "Rusted sluice gate teeth"],
  zone_5a3_basalt_sea_cave: ["Fractured basalt rock columns", "Iron survey ringbolts"],
  zone_5b1_1907_ocean_parlor: ["1907 gingerbread fretwork brackets", "Gasolier globes", "Timber scaffolding clamps"],
  zone_5b2_1907_camera_obscura: ["Curved turret wainscot ribs", "Brass optical rail brackets"],
  zone_5b3_1907_edison_dynamo: ["Copper knife-switch blades", "Stator winding coils", "Pneumatic brass tubes"],
  zone_6a_lagoon_pavilion: ["Corinthian colonnade flutes", "Monumental urn pedestals", "Keynote truss spots"],
  zone_6b_whispering_rotunda: ["Octagonal coffered dome rosettes", "Weeping-maiden colonnade plinths"],
  zone_6c_sub_plinth_chamber: ["1915 ceramic transformer bushings", "Cast-iron conduit elbows"],
  zone_7a_alcatraz_powerhouse: ["Industrial brick window bays", "Steam manifold flanges", "Switchgear gauges"],
  zone_7b_cellhouse_broadway: ["Three-tier steel cell bars", "Concrete catwalk brackets"],
  zone_7c_brick_citadel_vault: ["1859 Citadel casemate brick arches", "Iron gunport shutters", "Cistern piers"],
};

function buildZoneBudget(zoneId: ZoneId): ZoneGraphicsBudget {
  const zone = CANONICAL_ZONES[zoneId];
  const isCompactPassage = zone.isHiddenPassageway && zoneId !== "zone_3e_cable_sheave_vault" && zoneId !== "zone_7b_cellhouse_broadway";
  const isHeroOutdoor = zone.isOutdoor;

  const profile = isCompactPassage
    ? {
        mobileTris: 48_000,
        mobileDraws: 48,
        laptopTris: 115_000,
        laptopShadowTris: 65_000,
        laptopDraws: 92,
        laptopPoints: 3,
        ultraTris: 240_000,
        ultraShadowTris: 105_000,
        ultraDraws: 155,
        ultraPoints: 5,
        ultraShadows: 1,
      }
    : isHeroOutdoor
      ? {
          mobileTris: 72_000,
          mobileDraws: 70,
          laptopTris: 175_000,
          laptopShadowTris: 110_000,
          laptopDraws: 132,
          laptopPoints: 4,
          ultraTris: 380_000,
          ultraShadowTris: 165_000,
          ultraDraws: 228,
          ultraPoints: 6,
          ultraShadows: 2,
        }
      : {
          mobileTris: 65_000,
          mobileDraws: 64,
          laptopTris: 155_000,
          laptopShadowTris: 95_000,
          laptopDraws: 120,
          laptopPoints: 4,
          ultraTris: 330_000,
          ultraShadowTris: 135_000,
          ultraDraws: 205,
          ultraPoints: 6,
          ultraShadows: 2,
        };

  return {
    zoneId,
    usesBakedLightmaps: true,
    usesInstancedArchitectureMeshes: true,
    instancedPropExamples: ZONE_INSTANCED_PROPS[zoneId],
    pointLightPool: Array.from({ length: profile.ultraPoints }, (_, idx) => ({
      lightId: `${zoneId}_pt_${String(idx + 1).padStart(2, "0")}`,
      type: "PointLight" as const,
      castShadow: false as const,
      maxDistanceMeters: 5.5,
      decay: 2 as const,
      usesEmissiveHaloSprite: true,
    })),
    shadowCasterLights:
      profile.ultraShadows === 1
        ? [
            {
              lightId: `${zoneId}_key_spot_01`,
              type: "SpotLight" as const,
              castShadow: true as const,
              enabledOnTiers: ["laptop", "ultra"],
              shadowFilter: "PCFSoft" as const,
              estimatedShadowFrustumTriangles: profile.laptopShadowTris,
            },
          ]
        : [
            {
              lightId: `${zoneId}_key_light_01`,
              type: isHeroOutdoor ? ("DirectionalLight" as const) : ("SpotLight" as const),
              castShadow: true as const,
              enabledOnTiers: ["laptop", "ultra"],
              shadowFilter: "PCFSoft" as const,
              estimatedShadowFrustumTriangles: profile.laptopShadowTris,
            },
            {
              lightId: `${zoneId}_rim_spot_02`,
              type: "SpotLight" as const,
              castShadow: true as const,
              enabledOnTiers: ["ultra"],
              shadowFilter: "PCFSoft" as const,
              estimatedShadowFrustumTriangles: profile.ultraShadowTris,
            },
          ],
    closeUpInspectionRig: {
      maxCloseUpTriangles: 38_000,
      freezeBackgroundShadowUpdates: true,
      maxCloseUpSpotLights: 1,
    },
    tiers: {
      mobile: {
        tier: "mobile",
        targetFps: 60,
        maxDpr: 1.5,
        maxVisibleTriangles: profile.mobileTris,
        maxShadowPassTrianglesPerLight: 0,
        maxTrianglesPerSecond: 5_000_000,
        maxDrawCalls: profile.mobileDraws,
        maxActivePointLights: 2,
        activeShadowSpotOrDirLights: 0,
        shadowMapResolutionPx: 0,
        fogMode: "fog_exp2_2d_planes",
        postProcessingMode: "tonemap_only",
        textureCompressionFormat: "basis_ktx2_1k",
        maxTextureAtlasPx: 1024,
      },
      laptop: {
        tier: "laptop",
        targetFps: 60,
        maxDpr: 1.75,
        maxVisibleTriangles: profile.laptopTris,
        maxShadowPassTrianglesPerLight: profile.laptopShadowTris,
        maxTrianglesPerSecond: 18_000_000,
        maxDrawCalls: profile.laptopDraws,
        maxActivePointLights: profile.laptopPoints,
        activeShadowSpotOrDirLights: 1,
        shadowMapResolutionPx: 1024,
        fogMode: "fog_exp2_simplex_drift",
        postProcessingMode: "merged_bloom_vignette",
        textureCompressionFormat: "ktx2_webp_2k",
        maxTextureAtlasPx: 2048,
      },
      ultra: {
        tier: "ultra",
        targetFps: 60,
        maxDpr: 2.0,
        maxVisibleTriangles: profile.ultraTris,
        maxShadowPassTrianglesPerLight: profile.ultraShadowTris,
        maxTrianglesPerSecond: 45_000_000,
        maxDrawCalls: profile.ultraDraws,
        maxActivePointLights: profile.ultraPoints,
        activeShadowSpotOrDirLights: profile.ultraShadows,
        shadowMapResolutionPx: 2048,
        fogMode: "multi_layer_depth_godrays",
        postProcessingMode: "bloom_grain_ssr",
        textureCompressionFormat: "ktx2_hero_4k",
        maxTextureAtlasPx: 4096,
      },
    },
  };
}

export const CANONICAL_ZONE_GRAPHICS_BUDGET_MANIFEST: ZoneGraphicsBudgetManifest =
  ZoneGraphicsBudgetManifestSchema.parse({
    schemaVersion: "1.0.0",
    zones: ZONE_IDS.map((id) => buildZoneBudget(id)),
  });
