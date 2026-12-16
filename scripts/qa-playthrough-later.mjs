/**
 * DAG-directed continuation after the Act I route. Only world interactions and transit UI
 * move the case. Authored conditions help choose an interaction; no conditions are set here.
 */
import assert from "node:assert/strict";

const explicit = {
  act2_inspect_presidio_battery_overlook: ["hotspot_2b_clue_battery_azimuth_plaque"],
  act2_wharf_confront_dante: ["hotspot_3b_dialogue_dante_act2", /cufflink|crest/i],
  act2_penny_arcade_haunted_oracle: ["hotspot_3c_dialogue_oracle_and_otis_act2", /oracle/i],
  act2_fort_point_enter_and_search_casemate: ["hotspot_4b_item_wooden_elevation_quoins"],
  act2_claim_bastion_ring_in_counterscarp: ["hotspot_4d_item_artifact_bastion_ring"],
  act2_fort_magazine_ambush_trap: ["hotspot_4b_dialogue_magazine_ambush"],
  act3_use_lands_end_coin_binoculars: ["hotspot_5a1_terrace_discovery_dialogue", /feed a wharf silver quarter/i, /step back from the parapet/i],
  act3_open_sea_cave_copper_chest: ["hotspot_5a3_open_copper_chest", /unlatch the copper dispatch box/i, /step back toward the sea-cave mouth/i],
  act3_enter_1907_throwback: ["hotspot_5a3_stereoscope_dialogue", /stereoscope/i],
  act3_exit_1907_to_present: ["hotspot_5b1_oracle_ring_hide_dialogue"],
  act3_confront_otis_family_secret: ["hotspot_3c_dialogue_otis_1907_diary_act3"],
  act4_snoop_trigger_tessa_crissy_call: ["hotspot_2a_dialogue_act4_bunker_snoop"],
  act4_shift_to_gaslit_night: ["hotspot_1c_day_night_alarm_clock_ready"],
  act4_phone_brothers_syndicate_history: ["hotspot_1c_dialogue_phone_brothers_act3_4"],
  act4_palace_meet_mira_and_get_gobos: ["hotspot_6a_dialogue_keynote_founder"],
  act4_palace_collect_scintillator_gobos: ["hotspot_6a_item_1915_scintillator_gobos"],
  act4_palace_inspect_maybeck_chart: ["hotspot_6a_clue_maybeck_1915_color_notes"],
  act4_inspect_whispering_rotunda_plinths: ["hotspot_6b_clue_weeping_maiden_inscriptions"],
  act5_ally_with_dante_at_pier43: ["hotspot_3b_dialogue_dante_act5_alliance"],
  act5_broadway_confrontation_and_hatch: ["hotspot_7b_dialogue_broadway_double_cross"],
  act5_enter_1859_citadel_antechamber: ["hotspot_7c_dialogue_citadel_vault_showdown"],
  act5_epilogue_alamo_square: ["hotspot_1a_dialogue_act5_sunny_alamo_epilogue"],
};

const preArrival = {
  act3_enter_1907_throwback: "zone_5a3_basalt_sea_cave",
  act5_puzzle_24_midnight_radar_crossing: "zone_3b_pier43_boardwalk",
};

function effectIds(effect) {
  if (!effect) return [];
  return [
    ...(effect.grantItems ?? []),
    ...(effect.unlockClues ?? []),
    ...(effect.setFlags ?? []),
    effect.triggerPuzzleId,
    effect.transitionToZoneId,
  ].filter(Boolean);
}

export async function continueCase(q, dag, solve, inspect) {
  const { page, read, btn, press, delay, step, still, worldClick, geometry, drain } = q;
  const catalogs = await page.evaluate(async () => {
    const { ZONE_SCENES } = await import("/src/scenes/index.ts");
    const { CANONICAL_ZONES } = await import("/src/contracts/zones.ts");
    const { ALL_DIALOGUE_TREES } = await import("/src/data/scripts/index.ts");
    const { SF_TRANSIT_LANDMARK_PINS } = await import("/src/art/index.ts");
    const { resolveTokens } = await import("/src/state/characters.ts");
    return {
      zones: Object.fromEntries(Object.entries(ZONE_SCENES).map(([id, scene]) => [id, scene.hotspots])),
      landmarks: Object.fromEntries(Object.entries(CANONICAL_ZONES).map(([id, z]) => [id, z.landmarkId])),
      pins: SF_TRANSIT_LANDMARK_PINS,
      trees: Object.fromEntries(ALL_DIALOGUE_TREES.map(tree => [tree.treeId, {
        nodes: Object.values(tree.nodes).map(node => ({
          ...node, choices: node.choices?.map(choice => ({ ...choice, text: resolveTokens(choice.text) })),
        })),
      }])),
    };
  });

  async function hop(h, expected) {
    step("later door", { hotspot: h.hotspotId, expected });
    if (!await worldClick(h.hotspotId)) return false;
    let s = await read();
    if (s.progress.zoneId !== expected) return false;
    const rig = await geometry();
    if (rig.snapshot.mode === "classic" && !rig.steps.length &&
        !rig.nodes.some(node => node.id === rig.snapshot.nodeId)) {
      await still("classic-stranded", expected);
      await page.reload();
      await q.setupObservers();
      await press(btn(/Continue/));
      await page.waitForFunction(() => !!window.__sotgg, null, { timeout: 45000 });
      await drain();
      s = await read();
    }
    return s.progress.zoneId === expected;
  }

  function route(start, end, progress) {
    const met = condition => !condition ||
      (!condition.era || condition.era === progress.era) &&
      (!condition.timeOfDay || condition.timeOfDay === "any" || condition.timeOfDay === progress.timeOfDay) &&
      (condition.requiredFlags ?? []).every(flag => progress.flags.includes(flag)) &&
      (condition.forbiddenFlags ?? []).every(flag => !progress.flags.includes(flag)) &&
      (condition.requiredItems ?? []).every(item => progress.inventory.includes(item)) &&
      (condition.requiredClues ?? []).every(clue => progress.clues.includes(clue));
    const queue = [{ zone: start, path: [] }];
    const seen = new Set([start]);
    const landmark = catalogs.landmarks[start];
    for (const current of queue) {
      if (current.zone === end) return current.path;
      for (const h of catalogs.zones[current.zone]) {
        if (h.target.kind !== "transition" || !met(h.condition) || h.retireWhen?.some(met)) continue;
        if (process.env.QA_FORT_EAST === "1" && h.hotspotId === "hotspot_4a_transition_to_4c_barbette_roof") continue;
        const destination = h.target.targetZoneId;
        if (seen.has(destination) || catalogs.landmarks[destination] !== landmark) continue;
        seen.add(destination);
        queue.push({ zone: destination, path: [...current.path, h] });
      }
    }
    return null;
  }

  async function goTo(end) {
    let from = (await read()).progress.zoneId;
    if (from === end) return;
    const landmark = catalogs.landmarks[end];
    if (landmark !== catalogs.landmarks[from]) {
      await press(btn("Map"));
      const pin = page.locator("button[data-landmark='" + landmark + "']");
      assert(await pin.count(), "Map did not expose landmark " + landmark);
      await still("map", landmark);
      await press(pin);
      const entry = catalogs.pins[landmark].entryZoneId;
      await page.waitForFunction(entry => window.__sotgg?.gameStore.getState().progress.zoneId === entry, entry, { timeout: 12000 });
      await drain();
      from = entry;
    }
    const path = route(from, end, (await read()).progress);
    assert(path, "No same-landmark route from " + from + " to " + end);
    for (const h of path) {
      assert(await hop(h, h.target.targetZoneId), "Could not traverse " + h.hotspotId);
    }
  }

  async function playBeat(node) {
    const original = await read();
    if (original.progress.completedNodeIds.includes(node.nodeId)) return;
    step("DAG beat", { nodeId: node.nodeId, zoneId: node.zoneId });
    if (!original.activePuzzle) await goTo(preArrival[node.nodeId] ?? node.zoneId);
    if ((await read()).progress.completedNodeIds.includes(node.nodeId)) return;
    const current = (await read()).progress.zoneId;
    const wants = new Set([...node.setsFlags, ...node.grantsItems, ...node.unlocksClues, node.puzzleId]);
    if (node.nodeId === "act3_phone_subpoena_wayfarer_lidar") {
      const label = await page.evaluate(async () =>
        (await import("/src/state/characters.ts")).resolveTokens("{{phoneFriends.dad.label}}"));
      await press(btn("Phone"));
      await press(page.locator(".nd-contact").filter({ hasText: label }));
      await drain([/serve the.*subpoena/i, /love you/i]);
    }
    const explicitAction = explicit[node.nodeId];
    const { inZone } = await geometry();
    const possible = inZone.filter(h => h.eligible);
    if (explicitAction && !((await read()).activePuzzle)) {
      const [hotspot, ...choices] = explicitAction;
      await worldClick(hotspot, { choices });
      if (q.journal.events.some(e => e.kind === "credits")) return;
    }
    if (node.nodeId === "act4_shift_to_gaslit_night" && await btn("Sleep until night").count()) {
      await press(btn("Sleep until night"));
      await delay(700);
      await drain();
    }
    if ((await read()).progress.completedNodeIds.includes(node.nodeId)) return;
    const scored = possible.map(h => {
      const target = h.target;
      if (target.itemId && wants.has(target.itemId) || target.clueId && wants.has(target.clueId) ||
          target.puzzleId && wants.has(target.puzzleId)) return { h, score: 100, choices: [] };
      const tree = catalogs.trees[target.treeId];
      if (!tree) return { h, score: 0, choices: [] };
      const matches = tree.nodes.flatMap(n => n.choices ?? []).filter(c => effectIds(c.effects).some(i => wants.has(i)));
      const score = matches.length * 10 + tree.nodes.reduce((sum, n) => sum +
        effectIds(n.onEnterEffects).filter(i => wants.has(i)).length, 0);
      const choices = matches.map(c => new RegExp(c.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      return { h, score, choices };
    }).filter(choice => choice.score > 0).sort((a, b) => b.score - a.score);
    for (const { h, choices } of scored) {
      const s = await read();
      if (s.activePuzzle || s.progress.completedNodeIds.includes(node.nodeId) || s.progress.zoneId !== current) break;
      await worldClick(h.id, { choices });
    }
    if (q.journal.events.some(e => e.kind === "credits")) return;
    const after = await read();
    if (after.activePuzzle) await solve(q, after.activePuzzle.puzzleId.slice(7, 9));
    const final = await read();
    assert(final.progress.completedNodeIds.includes(node.nodeId), "DAG beat remained pending: " + node.nodeId);
    await inspect();
  }

  for (const node of dag.nodes.filter(n => n.act > 1)) {
    if (q.journal.events.some(e => e.kind === "credits")) break;
    // A branch of the DAG may be ready earlier than its position in the authoring array.
    const p = (await read()).progress;
    if (p.completedNodeIds.includes(node.nodeId)) continue;
    if (!node.requiresNodeIds.every(id => p.completedNodeIds.includes(id))) continue;
    await playBeat(node);
  }
  await drain();
  assert(q.journal.events.some(e => e.kind === "credits"), "End credits were not observed");
}
