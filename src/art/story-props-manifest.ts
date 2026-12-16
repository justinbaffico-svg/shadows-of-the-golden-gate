import type { ZoneId } from "../contracts/zones.js";
/** Named scene groups consumed by Director cues; all are story-required, even on Mobile. */
export const STORY_PROP_MANIFEST: Readonly<Record<string, { zoneId: ZoneId; actions: readonly string[]; required: "story" }>> = {
  "prop-chimney_breast_opened": {
    "zoneId": "zone_1a_parlor",
    "actions": [
      "static"
    ],
    "required": "story"
  },
  "prop-display_case_glass": {
    "zoneId": "zone_1a_parlor",
    "actions": [
      "glint"
    ],
    "required": "story"
  },
  "prop-pocket_door": {
    "zoneId": "zone_1a_parlor",
    "actions": [
      "static",
      "slide"
    ],
    "required": "story"
  },
  "prop-grandfather_clock": {
    "zoneId": "zone_1a_parlor",
    "actions": [
      "tick"
    ],
    "required": "story"
  },
  "prop-golden_gate_oracle": {
    "zoneId": "zone_3c_penny_arcade",
    "actions": [
      "head_track_player",
      "eyes_glow"
    ],
    "required": "story"
  },
  "prop-copper_dispatch_chest": {
    "zoneId": "zone_5a3_basalt_sea_cave",
    "actions": [
      "lid_open"
    ],
    "required": "story"
  },
  "prop-brass_stereoscope": {
    "zoneId": "zone_5a3_basalt_sea_cave",
    "actions": [
      "raise_to_camera"
    ],
    "required": "story"
  },
  "prop-golden_gate_oracle_1907": {
    "zoneId": "zone_5b1_1907_ocean_parlor",
    "actions": [
      "fortune_tray_click_shut"
    ],
    "required": "story"
  },
  "prop-flying_cloud_painting": {
    "zoneId": "zone_3d_chandlery_office",
    "actions": [
      "swing_open"
    ],
    "required": "story"
  },
  "prop-travertine_urn_pedestal": {
    "zoneId": "zone_6b_whispering_rotunda",
    "actions": [
      "slide_aside"
    ],
    "required": "story"
  },
  "prop-sentinel_ring": {
    "zoneId": "zone_6c_sub_plinth_chamber",
    "actions": ["snatch"],
    "required": "story"
  },
  "prop-magazine_iron_grate": {
    "zoneId": "zone_4b_powder_magazine",
    "actions": [
      "slam"
    ],
    "required": "story"
  },
  "prop-triad_vault_door": {
    "zoneId": "zone_7c_brick_citadel_vault",
    "actions": [
      "static"
    ],
    "required": "story"
  },
  "prop-triad_vault_bolts": {
    "zoneId": "zone_7c_brick_citadel_vault",
    "actions": [
      "bolts_retract"
    ],
    "required": "story"
  },
  "prop-cistern_water": {
    "zoneId": "zone_7c_brick_citadel_vault",
    "actions": [
      "drain",
      "surge"
    ],
    "required": "story"
  }
};
