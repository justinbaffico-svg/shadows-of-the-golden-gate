# Step 3.5 character staging reconciliation

The §6 placement-authority rule takes precedence over the illustrative camera/inspection anchors. No existing dialogue hotspot, condition, radius, story script, or navigation node was moved. `CharacterStandees` carries the authoritative `hotspotId` in `userData`; the existing engine hotspot path remains responsible for interaction and gates.

| Character / zone | Bible staging anchor | Existing dialogue authority used |
| --- | --- | --- |
| Victorian suspect, parlor | Pocket-door inspection hotspot / east workbench camera | `hotspot_1a_dialogue_julian_interrogation`, [3.2, 1.45, 0.5]. The kneeling pose stays here. A wordless contractor reveal shot was added from the existing center-rug node. The workbench's visible box was narrowed and shifted east within its unchanged conservative collider so the standee is not embedded in it. |
| Presidio suspect, archive | Curator desk camera | `hotspot_2a_dialogue_act1_curator_interrogation`, [-4.15, 1.35, 1.1]. The Act II follow-up remains a separate nearby hotspot. |
| Wharf suspect, boardwalk | Charter booth / fog-bell-slip cameras | `hotspot_3b_dialogue_dante_act2`, [4.4, 1.35, -1.9]; Act V pose uses `hotspot_3b_dialogue_dante_act5_alliance`, [4.8, 1.35, -2.6]. |
| Cable suspect, turnaround | Gripman kiosk camera | `hotspot_3a_dialogue_otis_turnaround`, [4.3, 1.35, -1.6]. This is the actual Act II conversation site. |
| Cable suspect, arcade | Central promenade camera | `hotspot_3c_dialogue_oracle_and_otis_act2`, [0, 1.5, -2.35]. Act III diary conversation remains at its existing separate nearby hotspot. |
| Palace suspect, pavilion | Keynote bridge camera | `hotspot_6a_dialogue_keynote_founder`, [0, 1.65, -4.6]. Her snoop pose remains distant at this podium. The caught stinger uses the existing fail-dialogue hotspot. |
| Wharf suspect, powerhouse | Dock-landing camera | `hotspot_7a_dialogue_radar_and_powerhouse`, [-1.2, 1.3, -8.4]. |
| Presidio suspect, Broadway | Floor-grate camera | `hotspot_7b_dialogue_broadway_double_cross`, [2.4, 1.4, -2.2]. |
| Presidio suspect, Citadel | Assay-table camera | `hotspot_7c_dialogue_citadel_vault_showdown`, [2.2, 1.4, 3.6]. |

The cellar suspect, imprisoned Palace suspect, C10 ladder arrival, and cinematic-only silhouettes have no dedicated local character-talk hotspot. They remain visual-only at the bible's existing camera anchor. The epilogue is one existing ensemble conversation; its four characters use the four authored camera anchors and do not duplicate that conversation's hotspot. Mobile shows three, preferring the current speaker so the cable suspect can appear during his lines.

The opened chimney breast is north of the existing pocket door, on the west wall at [-4.48, 0.16, -3.5]. This clears the pocket-door geometry without moving its passage/inspection anchors. It has exposed brick, steel retrofit braces, dark opened cavity, and a debris sill. All required props have literal `prop-…` scene group names and `required: "story"` registration.
