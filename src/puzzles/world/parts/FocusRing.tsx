import { useEffect, useMemo } from "react";
import { Box3, BufferGeometry, Float32BufferAttribute, LineBasicMaterial, LineLoop, Vector3, type Mesh } from "three";

/**
 * Corners of the focus outline for a `HIT_` box, in the box's local space: the front (+Z) face
 * rectangle, grown by `pad` metres. Pure; exported for tests.
 */
export function focusOutline(box: { readonly min: Vector3; readonly max: Vector3 }, pad = 0.008): Vector3[] {
  const z = box.max.z + 0.002;
  return [
    new Vector3(box.min.x - pad, box.min.y - pad, z),
    new Vector3(box.max.x + pad, box.min.y - pad, z),
    new Vector3(box.max.x + pad, box.max.y + pad, z),
    new Vector3(box.min.x - pad, box.max.y + pad, z),
  ];
}

/**
 * The keyboard and DualSense focus ring: a bright outline on the front face of the focused
 * control's `HIT_` box. Drawn by the host (`WorldPuzzleStage`); views never draw it. One line
 * loop, one draw, no light. The hit mesh itself is hidden, so the outline is parented to the
 * hit's parent with the hit's local transform.
 */
export function FocusRing({ hit }: { readonly hit: Mesh | undefined }) {
  const line = useMemo(() => {
    const material = new LineBasicMaterial({ color: "#ffe39a", depthTest: false, transparent: true, toneMapped: false });
    const loop = new LineLoop(new BufferGeometry(), material);
    loop.renderOrder = 999;
    loop.raycast = () => undefined;
    return loop;
  }, []);
  useEffect(
    () => () => {
      line.geometry.dispose();
      (line.material as LineBasicMaterial).dispose();
    },
    [line],
  );
  useEffect(() => {
    const parent = hit?.parent;
    if (!hit || !parent) {
      line.visible = false;
      return undefined;
    }
    if (!hit.geometry.boundingBox) hit.geometry.computeBoundingBox();
    const box = hit.geometry.boundingBox ?? new Box3();
    const points = focusOutline(box).flatMap((p) => [p.x, p.y, p.z]);
    line.geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
    line.geometry.computeBoundingSphere();
    line.position.copy(hit.position);
    line.quaternion.copy(hit.quaternion);
    line.scale.copy(hit.scale);
    line.visible = true;
    parent.add(line);
    return () => {
      parent.remove(line);
    };
  }, [hit, line]);
  return null;
}
