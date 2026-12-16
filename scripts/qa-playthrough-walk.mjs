/**
 * Plan a short path on read-only collision geometry and return its next waypoint.
 * The caller uses normal mouse look and WASD to reach it.
 */
export async function walkWaypoint(page, hotspotId, checkpoint = null) {
  return page.evaluate(async ({ hotspotId, checkpoint }) => {
    const { runtime } = window.__sotgg;
    const { ZONE_SCENES, adoptedLevelForZone } = await import("/src/scenes/index.ts");
    const { feetValidatorAtX } = await import("/src/engine/collision/world.ts");
    const rig = runtime.controller;
    const feet = rig.capsuleState?.feet;
    const world = rig.collisionWorld;
    const scene = ZONE_SCENES[rig.zoneId];
    const hotspot = scene.hotspots.find(h => h.hotspotId === hotspotId);
    if (!feet || !world || !hotspot) return null;

    const transition = hotspot.target.kind === "transition";
    const level = adoptedLevelForZone(rig.zoneId);
    const doorId = level?.doorByHotspot[hotspotId];
    const openDoor = doorId && runtime.levelDriver?.isDoorOpen(doorId);
    const destination = transition && level?.markers.zones.find(z => z.zoneId === hotspot.target.targetZoneId)?.spawn.position;
    let [tx, ty, tz] = hotspot.position;
    let radius = Math.max(0.2, hotspot.interactionRadiusMeters - 0.26);
    // Plan to the inspection side of a directional object. The nearest point in a radial
    // search can be on the back of a fuse board, or across the cabinet holding the clue.
    if (hotspot.facing && !checkpoint && !transition) {
      const [nx, , nz] = hotspot.facing.normal;
      const offset = radius * 0.8 / Math.hypot(nx, nz);
      tx += nx * offset;
      tz += nz * offset;
      radius = 0.24;
    }
    if (openDoor && destination) {
      const door = level.markers.doors.find(d => d.doorId === doorId);
      const solid = level.markers.nav.solids.find(s => s.id === door.solidId);
      // Follow the centre of the threshold, perpendicular to its thin axis.
      const xNormal = solid.max[0] - solid.min[0] < solid.max[2] - solid.min[2];
      tx = (solid.min[0] + solid.max[0]) / 2;
      tz = (solid.min[2] + solid.max[2]) / 2;
      if (xNormal) tx += Math.sign(destination[0] - tx) * 0.84;
      else tz += Math.sign(destination[2] - tz) * 0.84;
      radius = 0.24;
    }

    const spacing = 0.23;
    const queue = [{ x: 0, z: 0, y: feet.y, previous: -1 }];
    const rows = new Map();
    const visited = new Map();
    const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const eyeOffset = checkpoint || openDoor && destination ? 0 : 1.4;
    if (openDoor && destination) ty = destination[1];
    if (checkpoint) {
      [tx, ty, tz] = checkpoint;
      radius = 0.28;
    }
    const heuristic = (x, z, y) => Math.hypot(tx - x, tz - z, (ty - y - eyeOffset) * 1.35);
    let best = 0;
    let bestDistance = heuristic(feet.x, feet.z, feet.y);
    for (let i = 0; i < queue.length && i < 18000; i++) {
      const current = queue[i];
      const x = feet.x + current.x * spacing;
      const z = feet.z + current.z * spacing;
      const distance = heuristic(x, z, current.y);
      if (distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
      if (distance <= radius && i > 0) {
        best = i;
        break;
      }
      for (const [dx, dz] of directions) {
        const nx = current.x + dx;
        const nz = current.z + dz;
        const px = feet.x + nx * spacing;
        const pz = feet.z + nz * spacing;
        if (Math.hypot(nx, nz) > 84) continue;
        if (!rows.has(nx)) rows.set(nx, feetValidatorAtX(world, px, world.spec));
        for (const patch of world.patches) {
          const y = patch.y + world.spec.skin;
          if (Math.abs(current.y - y) > 0.34 ||
            px < patch.minX - 0.12 || px > patch.maxX + 0.12 ||
            pz < patch.minZ - 0.12 || pz > patch.maxZ + 0.12) continue;
          const key = [nx, nz, y].join("/");
          if (visited.has(key) || !rows.get(nx)(y, pz)) continue;
          visited.set(key, true);
          queue.push({ x: nx, z: nz, y, previous: i });
        }
      }
    }
    if (best === 0) return { point: [tx, ty, tz], openDoor: !!openDoor, planned: false };
    const path = [];
    for (let index = best; index > 0; index = queue[index].previous) path.push(queue[index]);
    path.reverse();
    const first = path[0];
    let node = first;
    for (const next of path.slice(1, 4)) {
      if (Math.sign(next.x) !== Math.sign(first.x) || Math.sign(next.z) !== Math.sign(first.z)) break;
      node = next;
    }
    return { point: [feet.x + node.x * spacing, node.y, feet.z + node.z * spacing], openDoor: !!openDoor, planned: true };
  }, { hotspotId, checkpoint });
}
