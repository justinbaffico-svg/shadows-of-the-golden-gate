# Step 3A — Camera, capsule, input and performance math

Status: implementation specification, 2026-11-11. No engine implementation or device-playtest claim. `src/engine/` did not exist at audit time. Read with `AGENTS.md`, `src/scenes/types.ts`, and design-bible chapters 05–06. This document locks engine decisions without changing `src/contracts/`, React UI, or scene coordinates.

## 1. Coordinates and missing geometry semantics

Use meters, radians, seconds, a right-handed frame, +Y up, camera forward −Z, and quaternion tuples **[x,y,z,w]**. Keep scene roots at identity for Step 3A. If a root transform is introduced, transform every camera, collider, support and hotspot together; reject nonuniform scale and tilted gravity rather than applying an AABB algorithm to rotated boxes. Compass north means zone −Z, east +X, south +Z, west −X; it does not assert geographic SF orientation.

`CameraNodeTransform.position` is an **eye** position. `walkBounds.spawn` is a **feet** position. The current `floors` boxes are walkable-region envelopes, not unambiguous solid floor slabs: their upper Y values range from 0.2 m to 3.5 m, while all spawns have Y=0. Do **not** stand on `floor.max.y`, clamp the entire capsule inside these thin envelopes, or infer a physical floor from `cameraY − eyeHeight`.

Implementation must compile a CPU-only navigation sidecar, owned by `src/engine/collision/`, with explicit horizontal support patches `{floorIndex, rectXZ, supportY}`, walkable step links, and solid stair risers/ceilings where needed. Derive these from the authored geometry, not mesh names or an arbitrary raycast against decorative props. An explicitly reviewed flat patch may use the zone's spawn Y. Stairs need individual tread supports/risers; ramps need an explicitly supported surface representation in a later extension. Reject a missing support definition with a zone diagnostic. Existing broad envelopes alone cannot prove stair climbing, head clearance or physical reachability.

Standing defaults: height **H=1.80**, eye height **h=1.62**, radius **r=0.25**, collision skin **s=0.002**, maximum step up/down **0.30**, geometric tolerance **ε=10⁻⁶ m**. These are chosen engine constants, not previously authored measurements. Do not shrink r to conceal scene defects. Crouching, if implemented, uses a separately configured H/h with H≥2r and a full clearance check before standing.

For feet p, capsule segment endpoints are A=p+(0,r,0), B=p+(0,H−r,0), radius r; eye E=p+(0,h,0). The physical capsule spans p.y through p.y+H. Its collider never rotates with camera pitch.

Skin convention: a grounded body's physical feet are at `support.y+s`; the 2 mm separation keeps the inflated collider tangent to the support solid instead of repeatedly pushing the body upward. Measure step heights between support surfaces, so skin cancels. Validate the support surface Y against its floor envelope, and allow the body's corresponding skin offset. Spawn coordinates identify the support location; initialize the body with this offset through the normal placement path.

## 2. Horizon-locked orientation, panning and glides

Let `wrap(a)=atan2(sin(a),cos(a))`, and let `Qy`, `Qx` be unit axis-angle quaternions. With column-vector transforms and Three.js multiplication order:

```text
Q(ψ,θ) = Qy(ψ) Qx(θ)                 // Euler order YXZ, roll=0
forward = (−sinψ cosθ, sinθ, −cosψ cosθ)
ψ = atan2(−forward.x, −forward.z)
θ = asin(clamp(forward.y, −1, 1))
right = (cosψ, 0, −sinψ)
```

Positive yaw turns left toward −X; positive pitch looks up. Normalize all imported quaternions; reject nonfinite/zero quaternions. Extract the base node (ψ₀,θ₀) from its forward vector. Require zero roll within 10⁻⁵ rad, and |θ₀|≤85°. Keep yaw unwrapped during input accumulation; wrap only differences. At a vertical-forward degeneracy retain the last valid yaw; normal operation is pitch-limited and never reaches it.

For requested relative angles a,b:

```text
a′ = clamp(a, node.panBounds.yaw.min, node.panBounds.yaw.max)
bLo = max(node.panBounds.pitch.min, −85° − θ₀)
bHi = min(node.panBounds.pitch.max, +85° − θ₀)
b′ = clamp(b, bLo, bHi)                // reject empty interval
Qpan = Qy(a′) Qbase Qx(b′)
     = Qy(ψ₀+a′) Qx(θ₀+b′)
```

The yaw multiplication is on the **left/world-Y** side; pitch is on the **right/local-X** side. `Qbase * Qy(a) * Qx(b)` yaws about the pitched local Y axis and introduces roll. Four-way turn commands add ±π/2 to a and obey the same bounds; they do not bypass a narrow authored pan range.

Snapshot endpoints once when a transition starts. For duration D=0.35 s, u=clamp(elapsed/D,0,1), e=3u²−2u³. Never repeatedly lerp from the current pose. Normalize q₀,q₁; if q₀·q₁<0, negate **all four** q₁ components. For d=clamp(q₀·q₁,0,1), Ω=acos(d):

```text
qRaw = [sin((1−e)Ω) q₀ + sin(eΩ) q₁] / sinΩ
```

Use normalized linear interpolation when d>0.9995. q and −q represent the same orientation; near-antipodal input after the sign correction is an ordinary near-identical rotation.

**SLERP alone does not preserve a level horizon between pitched endpoints.** A checked example, (yaw,pitch)=(0°,0.3 rad) → (90°,−0.2 rad), produces 5.966294° midpoint roll. Render `Q(azimuth(qRaw.forward), elevation(qRaw.forward))`, clamping elevation to ±85° if necessary. This is shortest-arc SLERP followed by horizon projection, not an exact quaternion geodesic after projection. It preserves the SLERP look direction whenever the pitch limit is inactive, removes twist, and preserves both valid endpoints. This distinction is required to satisfy zero-roll rendering.

Eye translation follows a collision-validated polyline by arc length L: E(t)=path(eL). A straight line is allowed only after a swept camera-volume check. Never use an unchecked spline that cuts a corner. D=0.35 is the normal glide; a long detour uses D=max(0.35,L/6) seconds (a 6 m/s **average**, not peak, speed limit). If no safe path exists, leave the current pose intact and disable that edge with a diagnostic.

### Facing-aware Forward / D-Pad Up

Normalize horizontal forward f. Its clockwise azimuth is α=atan2(f.x,−f.z). A mathematical cardinal bucket is:

```text
k = floor(((α + π/4) modulo 2π) / (π/2))
[north, east, south, west][k]
```

Modulo here returns [0,2π); exact 45° ties go clockwise. **Do not directly index `neighbors[bucket]` in these scenes.** The scan found authored port labels that disagree with target bearings, including Alcatraz links labeled north that travel +Z. The keys identify graph ports, not a reliable world-compass mapping.

Instead, enumerate the current node's existing `{key,targetId}` entries. For each target, calculate horizontal bearing v=(targetEye−currentEye).xz/length, reject zero-length or unavailable/unsafe edges, and require f·v≥cos(45°). Also require the first nonzero horizontal tangent of its validated path to lie within that cone. Select maximum f·v, then shorter path length, then lexical target ID and key for ties. Return the **existing key** of that target. This is the exact runtime mapping from current azimuth to an authored neighbor key. If none qualifies, Forward does nothing; it must never walk backward because a label says north. Back/side-step use −f/±right in the same selector; L1/R1 turn the view. Sample selection on button rising edge, never once per render frame. Do not fabricate graph edges or rewrite IDs.

## 3. Union collision, MTV and stepping

### Floor union without false seams

For a compatible support layer, form the planar Boolean **union U** of its floor/support rectangles **before** clearance operations. Retain disconnected components and holes. The valid feet-center footprint is the disk erosion:

```text
F = U ⊖ disk(r+s)
  = {x : x∈U and distance(x, complement(U)) ≥ r+s}
```

Eroding each rectangle and then taking the union is wrong: it creates invisible gaps at internal seams. Compile the union by partitioning at all rectangle X/Z edges, marking covered cells, and extracting only covered/uncovered boundary edges; cancel covered/covered edges. Compute point/segment distance including boundary vertices and holes. Offset corners by circular arcs, not square expansion, for the exact disk boundary. Collision with the exterior uses these exposed boundaries only. At an outer convex corner the valid feet domain is the corresponding inward offset; at a concave corner use the appropriate circular clearance arc.

For adjacent support patches at different heights, a declared step link joins their footprints for lateral boundary purposes only if its rise/drop is ≤0.30 m and the swept step test below passes. Do not union stacked floors just because their XZ projections overlap. A step link does not imply physical support at an interpolated height: the current foot center's XZ must lie on an actual support patch, with feet Y=patch.y+s and support Y permitted by the associated floor envelope. Floor-top/ceiling solids remain active during crossing. A zero-width corner contact is not a capsule portal; clearance must exist over a finite-width connection.

### Exact upright capsule–AABB MTV

This is an exact reduction for an **upright** capsule and an axis-aligned solid box. Let C=p+(0,H/2,0), ℓ=H/2−r, R=r+s. Expand only the obstacle's Y interval by ℓ to obtain B′; leave XZ unchanged. Let b=clamp(C,B′), d=C−b, ρ=|d|.

* If ρ≥R: no penetration (treat ≤ε residual as contact).
* If 0<ρ<R: outward normal n=d/ρ and MTV=(R−ρ)n.
* If ρ=0: C is inside/on B′. For each of its six faces, calculate distance from C to that face **plus R**; choose the smallest distance and the associated outward axis normal. Break ties by the normal most opposing attempted motion, then fixed X/Y/Z and sign order. MTV is that distance times the chosen normal. This handles capsule-center-inside-box cases that a zero closest-point vector cannot normalize.

Apply MTV to feet p. This is the minimum separating translation for one box; sequential MTVs across several boxes are not a global nearest-free-point solver. Recheck all boxes and floor feasibility after every correction. Use at most eight correction passes; if unresolved, restore the previous proven-valid pose and report the overlap. Do not accept an invalid final state or allow floor correction and obstacle correction to oscillate forever. Large recovery displacements during mode conversion use the global placement query in §4, not arbitrary MTV iteration.

For compiling a feasible feet polygon on a fixed support height, C.y is fixed. Let g be its distance to B′'s Y interval. If g≥R, this obstacle does not exclude horizontal positions at that height. Otherwise its forbidden XZ region is the obstacle's XZ rectangle dilated by a disk of radius `sqrt(R²−g²)`. Subtract the union of these rounded forbidden regions from F. This supplies the exact planar geometry for placement/path queries without falsely expanding every corner by a square.

### Sweeps and sliding

Discrete MTV after a long displacement can tunnel through a thin wall. Sweep first. For translation Δ, the capsule distance to a box is `distance(C(t),B′)−R`; this distance is 1-Lipschitz in translation. Conservative advancement may advance normalized t by at most clearance/|Δ|, recomputing the minimum clearance across all solids and exposed floor boundaries. Stop at ε clearance, retain the last safe t, and consume the remaining motion with sliding. Cap at 32 advancement iterations; exhaustion is a conservative stop, not permission to take the endpoint. Handle initially touching surfaces using their contact normals: tangent/outward motion may continue while inward motion is removed. Include support/portal crossings as sweep events. Expanded-AABB slab tests can supply broad-phase candidates but square-expanded corners are not the exact rounded capsule boundary.

For one outward contact normal n, remove inward normal motion from remaining displacement and velocity:

```text
Δslide = Δ − n min(0, n·Δ)
vslide = v − n min(0, n·v)
```

For several contacts, solve the tiny convex projection `argmin_w |w−Δ|²` subject to nᵢ·w≥0; in 3D enumerate feasible active sets of up to three independent normals and choose the closest feasible result. Use the same operation for velocity. This avoids alternately reintroducing penetration at a two-wall corner. Resweep the projected displacement; cap at four slide contacts per physics tick, then stop safely.

### Frame integration and step-up sequence

Use a fixed physics tick τ=1/120 s, accumulate `min(max(realFrameDt,0),0.10)`, and run at most 12 ticks per displayed frame. Do not accumulate hidden-tab time; clear input/velocity and restart the timestamp on resume. Ordinary 30/60/120 Hz runs integrate the same simulated time; stalls intentionally discard excess wall time, so “frame-rate independent” does not mean catching up a suspended tab in one giant move.

Combine walk axes with radial normalization so diagonals are not faster. Ground velocity goal is `speed*(right*strafe + horizontalForward*forward)`, with speed=1.8 m/s (brisk=2.8). Optional acceleration uses v←v+(1−exp(−12τ))(vGoal−v), followed by Δ=vτ and swept collision. Camera pitch never changes walking speed or adds vertical movement.

On a blocking horizontal contact while grounded, evaluate **both** normal sliding and a step candidate from the same pre-contact pose:

1. Find the next explicitly walkable support patch along intended motion; rise δ must satisfy 0<δ≤0.30. Furniture tops are not automatically walkable.
2. Sweep the full capsule upward by δ+s; reject ceiling contact.
3. Sweep across the remaining intended horizontal displacement at the raised height; reject blocked clearance or invalid portal width.
4. Sweep down onto the highest eligible support below the candidate, at most δ+0.30+s; check the landing footprint, envelope Y and all solids. Require the resulting positive rise to remain ≤0.30.
5. Accept only if it advances farther along requested horizontal motion than sliding and remains fully valid. Otherwise take the safe slide.

For descending stairs, snap down at most 0.30 per support transition using a swept landing test. Stop at unsupported ledges in Step 3A; story-triggered hazards use the existing Second Chance flow, not accidental geometry falls. Small landing interpolation may smooth the rendered eye over 0.10 s with an independently swept camera path; never smooth the collision body through a riser. A physical stairs audit remains mandatory because the present broad `floors` boxes do not encode those supports.

## 4. Zero-snap mode changes and reachable-node selection

One controller owns the rendered camera. States: `classic`, `free`, `transition`, `inspect`. The transition record contains immutable start/end poses, validated path, elapsed time, destination state and a zone/revision token. A toggle during a transition changes only one pending desired mode; complete the current safe transition before evaluating it. Zone changes, load and Second Chance invalidate pending transitions. Input focus loss clears held movement and button latches. Inspection saves/restores the full navigation snapshot, not just node ID.

### Classic → Free-Roam

Capture the **rendered** eye E₀ and normalized q₀; do not reset to the node's base quaternion. On eligible support patches below E₀, first project its XZ vertically and test full capsule clearance. If blocked, solve nearest feasible placement over the same reachable support component:

```text
p* = argmin_p ||p.xz − E₀.xz||²
subject to p is supported, capsule(p) is clear, and a safe camera path exists
```

Tie-break by smallest |(p.y+h)−E₀.y|, then support ID and coordinates. Limit horizontal recovery to 1 m and vertical eye correction to 0.75 m; beyond that fail with a scene diagnostic rather than moving the player to a remote part of the room. Implement this query against the compiled feasible polygons/rounded boundaries: test the vertical candidate, closest points on each boundary segment/arc, their intersections, and component vertices, validating every candidate against **all** solids. MTV may accelerate the search but cannot certify its global optimum or reachability.

Prepare the destination capsule at p*, freeze locomotion during the transfer, and sweep the rendered eye from E₀ to E₁=p*+(0,h,0) with the 0.35 s easing rule. Keep **q(t)=q₀** throughout; preserve yaw **and pitch**, giving exactly 0° orientation discontinuity. At t=0 the eye equals E₀, so height correction or obstacle push-out does not become a position snap. At completion commit the valid body and zero velocity. If E₀ itself is embedded in a solid, or no safe eye path exists, keep Classic and report the invalid node; a collision-safe, zero-snap exit from an already embedded eye is not mathematically guaranteed.

### Free-Roam → Classic

Filter nodes by active zone/story access, legal supported capsule anchor, safe target eye volume, and a collision-valid path in the current support component. Euclidean nearest through a wall is not reachable. For each candidate with base ψ₀,θ₀ and current ψ,θ:

```text
relYaw = clamp(wrap(ψ−ψ₀), yawMin, yawMax)
relPitch = clamp(θ−θ₀, effectivePitchMin, effectivePitchMax)
qTarget = Q(ψ₀+relYaw, θ₀+relPitch)
angleError = acos(clamp(fCurrent·fTarget, −1, 1))
score = validatedPathLengthMeters + 0.5 * angleErrorRadians
```

For a yaw interval not containing the principal wrapped difference, evaluate equivalent differences `wrap(ψ−ψ₀)+2kπ` near that interval and choose the clamped result with smallest orientation error. Choose minimum score, then lexical node ID. The current authored narrow yaw ranges normally use k=0. Transfer from the current eye/q snapshot using the safe path and horizon-projected shortest-arc SLERP. Store the selected relative pan values at arrival. Clamping can change look direction over the glide; it must never snap on the first frame. No candidate means stay in Free-Roam.

## 5. Input, inspection framing and magnetic cursor

### Common input units

Mouse/touch look deltas are **displacements**, in CSS pixels, consumed exactly once: Δyaw=−2.4*Δx/viewportWidth; Δpitch=−2.4*Δy/viewportHeight. Pointer movement right looks right; upward movement looks up. Do not multiply these deltas by dt. Gamepad axes are **rates**: apply radial dead zone d=0.15, `g(a)=0` for |a|≤d, otherwise `(a/|a|)*((min(|a|,1)−d)/(1−d))^1.5`. Right-stick look adds `−2.2*g.x*dt` yaw and `−1.6*g.y*dt` pitch, then applies the relevant pitch/pan limits. Left-stick walk maps forward=−g.y and strafe=g.x. Track pointer IDs for touch roles; `pointercancel`, disconnect and focus loss release them. Only the active interaction context consumes each action. Standard Gamepad mapping uses axes 0/1 and 2/3 only after checking `mapping === "standard"`; an unmapped controller requires an explicit adapter. R3/Tab toggles are edge-triggered.

### Close-up pose and collision

`HotspotAnchor3D` supplies a point and interaction distance, **not** object extent, visible-surface normal or a close-up pose. Keep `interactionRadiusMeters` as the activation-distance gate, never reinterpret it as object radius. Add engine-owned inspection metadata `{focusPoint, boundsRadius, preferredViewDirection?, targetColliderIds}` or derive a verified visual bound from the target object. For point-only barks/dialogue without such metadata, retain the current safe eye and smoothly aim at the visible focus point; do not invent a large dolly distance.

For target sphere radius R, vertical half-FOV βv, aspect a, βh=atan(a*tanβv), choose:

```text
d = max(R / (0.85 * sin(min(βv,βh))), R + near + 0.05)
E = focus − viewForward*d
f = normalize(focus−E)
qLook = Q(atan2(−f.x,−f.z), asin(clamp(f.y,−1,1)))
```

Reject/clamp near-vertical candidates consistently with the 85° pitch limit and verify target fit afterward. Try preferred direction first, then current sight direction with yaw offsets 0,±15°,±30°,±60° at the same elevation. Select the valid candidate requiring the least safe travel; ties use the listed order. If no candidate safely frames the target, keep the current eye and use the non-dolly fallback. Do not shorten d below framing fit to hide a wall collision.

Sweep a sphere around the camera eye whose radius is `max(0.08, sqrt(near²+(near*tanβv)²+(near*tanβh)²))+s`; this conservatively contains the near plane for every orientation. Check endpoint and full route against solids/room shell. Enforce unobstructed eye-to-focus sight. An anchor embedded inside a prop needs an authored visible focus point/target surface; ignoring an entire room wall because the target is behind it is forbidden. Target ownership may resolve a ray's terminal hit on that target, but never exempts its collider from the eye sweep. Physical capsules remain parked while inspecting; only the eye rig moves. Return through a newly validated reverse path, or keep the last safe pose if the scene revision changed. Freeze background shadow updates during inspection and restore their previous state on exit; the global tier shadow limit still applies, including **zero** shadow casters on mobile.

### NDC, CSS-pixel cursor and magnet damping

Transform world anchor P to clip coordinates c=Projection*View*[P,1]. For standard WebGL clipping, reject c.w≤0, |c.x|>c.w, |c.y|>c.w or |c.z|>c.w, and reject occluded or story-inactive targets. NDC is c.xyz/c.w. In the canvas CSS rectangle (left,top,W,H):

```text
screen = (left + (ndc.x+1)*W/2, top + (1−ndc.y)*H/2)
cursorNdc = (2*(cursor.x−left)/W−1, 1−2*(cursor.y−top)/H)
```

Do not multiply by DPR. Unproject cursor NDC through the camera for hit testing; CSS/page coordinates must use the same origin. Resize and scrolling update the rectangle before projection.

Left-stick cursor speed is 700 CSS px/s after the same radial dead zone. Only eligible visible targets within capture radius 48 CSS px participate. Keep the current target until it is occluded/ineligible, beyond 64 px, or the user pushes away with stick magnitude>0.65; otherwise choose nearest screen distance, then hotspot ID. Capture itself requires magnitude≤0.65. For distance d to the captured target, strength w=(1−clamp(d/64,0,1))²; damp desired velocity `vGoal=700*g*(1−0.65*w)`. With λ=18 s⁻¹ and v₀ at frame start:

```text
v₁ = vGoal + (v₀−vGoal)*exp(−λdt)
Δcursor = vGoal*dt + (v₀−vGoal)*(1−exp(−λdt))/λ
```

Integrate that displacement, clamp to the canvas, and clear outward velocity at a boundary. This is velocity damping, not automatic target attraction: releasing the stick does not select or click anything. Cross activates only a focused eligible target. Use minimum 44 CSS px hit regions; a 48 px magnet radius is not a replacement for touch target sizing. D-Pad focus snapping in inspection bypasses analog damping and follows the active puzzle/dialogue focus graph.

## 6. Two-second PerformanceGovernor with hysteresis

Read the current zone's per-tier budget from `src/data/zone-graphics-budgets.json`/the existing contracts; apply the tighter of that budget and chapter 06 global caps. Manual modes keep the requested tier and enforce its ceilings; only Auto changes tiers. Device/controller type does not imply an Ultra-capable GPU.

Set `renderer.info.autoReset=false`; reset once before the complete displayed frame, count all scene, shadow, close-up and postprocessing passes, then sample once after the last pass. Do not reset between passes. The installed `WebGLRenderer.js` documents this lifecycle. Keep visible-scene triangle/draw counters separately if comparing against visible-pass budgets; the total-pass counter is for throughput. A DPR reduction can reduce fragment cost but does not reduce geometry triangles.

Over the latest complete frames covering approximately 2 seconds, with N frames, actual (unclamped) visible-frame wall time T=Σdtᵢ, total triangles K=Σkᵢ:

```text
fps = N/T
meanTrianglesPerFrame = K/N
trianglesPerSecond = meanTrianglesPerFrame * fps = K/T
load = max(trianglesPerSecond / tier.maxTrianglesPerSecond,
           peakVisibleTriangles / tier.maxVisibleTriangles,
           peakVisibleDrawCalls / tier.maxDrawCalls)
```

For a steady frame count this is `renderer.info.render.triangles * fps`; using only the last frame's triangle count is noisy. Collect real time, not physics-clamped dt. No decision until a full window exists. Clear the window and persistence timers on hidden-tab/resume, scene load, graphics changes or a transition into/out of inspection; exclude loading frames.

Auto policy (chosen engineering defaults):

* Evaluate every 0.25 s. Overload means fps<0.85*targetFps **or** load>1.0. After 1.0 s of consecutive overload evaluations, drop one tier. Reset counters/window and prohibit another ordinary tier change for 5 s. A hard resource cap is enforced immediately by limiting lights/geometry/shadows, not by waiting for the hysteresis timer.
* Upgrade eligibility requires fps≥0.97*targetFps and load<0.65 continuously for 10 s, plus at least 15 s since the last change. At a capped 60 FPS target this remains attainable. Also require the next tier's declared visible geometry/light/shadow limits to be valid and a conservative predicted throughput at target FPS <0.8*its TPS budget. With no trustworthy prediction, do not auto-upgrade.
* Upgrade only one tier, then collect a fresh two-second window. If it overloads and is downgraded, block that failed higher tier for **60 s** in the same zone. A changed zone clears the failed-tier ban but still requires a fresh window and eligibility period. This prevents repeated five-second upgrade/downgrade cycles under a stable workload.
* On mobile with no lower tier, reduce DPR in 0.1 steps down to 0.75 no more often than every 2 s for low FPS, while retaining the mobile geometry/light caps. If throughput alone is excessive, lower rendered FPS to at most `TPSBudget/meanTrianglesPerFrame` and/or reduce visible geometry; DPR alone cannot fix it. Report an unmet budget at the minimum settings. Restore DPR only after the same sustained-headroom/cooldown logic.

Maintain point-light caps 2/4/6 and shadow-caster caps 0/1/2 (or stricter zone values), point-light distance≤6 m, and `PointLight.castShadow=false` always. A close-up's nominal 40k triangles are within the frame budget, not an additional allowance. The governor never changes collision dimensions, fixed-step timing, story state or camera orientation.

## 7. TypeScript boundary (signatures only)

These are proposed engine-local types, not edits to locked contracts. `WalkBox` is obtained by indexed access because it is not exported by `src/scenes/types.ts`. Functions return failure explicitly; none silently teleports to spawn.

```ts
import type { CameraNodeTransform, WalkBoundsDefinition,
  HotspotAnchor3D } from "../../scenes/types.js";
import type { Quaternion, Vector2, Vector3, PerspectiveCamera } from "three";
import type { GraphicsTierId, ZoneGraphicsBudget } from "../../contracts/graphics.js";

type WalkBox = WalkBoundsDefinition["floors"][number];
type Port = "north" | "east" | "south" | "west";
type Result<T> = { ok: true; value: T } | { ok: false; reason: string };
interface Look { yaw: number; pitch: number }
interface Pose { eye: Vector3; quaternion: Quaternion }
interface CapsuleSpec {
  height: number; eyeHeight: number; radius: number;
  skin: number; maxStepHeight: number; maxStepDown: number;
}
interface SupportPatch {
  id: string; floorIndex: number; y: number;
  minXZ: readonly [number, number]; maxXZ: readonly [number, number];
}
interface NavigationGeometry {
  supports: readonly SupportPatch[];
  stepLinks: readonly (readonly [string, string])[];
  extraSolids: readonly WalkBox[]; // physical risers, shell, ceilings
}
interface CollisionWorld { // immutable compiled CPU geometry and revision
  revision: number; bounds: WalkBoundsDefinition;
  geometry: NavigationGeometry;
  // implementation caches: union boundaries, feasible regions, spatial index
}
interface CapsuleState { feet: Vector3; velocity: Vector3; supportId: string }
interface Contact { normal: Vector3; depth: number; solidId: string }
interface SafePath { points: readonly Vector3[]; length: number; revision: number }
interface TransitionPlan {
  from: Pose; to: Pose; path: SafePath; duration: number;
  orientation: "preserve" | "horizon-slerp";
  destination: "classic" | "free" | "inspect";
}
interface NodeCandidate {
  node: CameraNodeTransform; anchor: CapsuleState;
  path: SafePath; relativeLook: Look; score: number;
}
interface InspectionMeta {
  focus: Vector3; boundsRadius: number;
  preferredViewDirection?: Vector3; targetColliderIds: readonly string[];
}
interface CursorState { position: Vector2; velocity: Vector2; targetId?: string }
interface CursorTarget { id: string; cssPosition: Vector2; eligible: boolean }
interface FrameSample {
  now: number; dt: number; totalTriangles: number;
  visibleTriangles: number; visibleDrawCalls: number;
}
interface GovernorState {
  tier: GraphicsTierId; samples: readonly FrameSample[];
  overloadSince?: number; headroomSince?: number;
  lastChange: number; failedTierUntil: Partial<Record<GraphicsTierId, number>>;
}

declare function lookFromQuaternion(q: Quaternion, fallbackYaw: number): Look;
declare function nodePan(node: CameraNodeTransform, relative: Look): Result<Pose>;
declare function horizonSlerp(a: Quaternion, b: Quaternion, t: number): Quaternion;
declare function selectFacingNeighbor(node: CameraNodeTransform, pose: Pose,
  nodes: ReadonlyMap<string, CameraNodeTransform>, world: CollisionWorld):
  Result<{ port: Port; targetId: string; path: SafePath }>;
declare function compileCollisionWorld(bounds: WalkBoundsDefinition,
  geometry: NavigationGeometry, spec: CapsuleSpec): Result<CollisionWorld>;
declare function capsuleBoxMtv(feet: Vector3, box: WalkBox, spec: CapsuleSpec,
  attemptedMotion: Vector3): Contact | null;
declare function advanceCapsule(world: CollisionWorld, state: CapsuleState,
  desiredVelocity: Vector3, fixedDt: number, spec: CapsuleSpec): Result<CapsuleState>;
declare function nearestSafeFeet(world: CollisionWorld, eye: Vector3,
  spec: CapsuleSpec): Result<CapsuleState>;
declare function selectReachableNode(world: CollisionWorld, state: CapsuleState,
  pose: Pose, nodes: readonly CameraNodeTransform[], spec: CapsuleSpec): Result<NodeCandidate>;
declare function planClassicToFree(world: CollisionWorld, pose: Pose,
  spec: CapsuleSpec): Result<{ transition: TransitionPlan; body: CapsuleState }>;
declare function planFreeToClassic(world: CollisionWorld, state: CapsuleState,
  pose: Pose, nodes: readonly CameraNodeTransform[], spec: CapsuleSpec):
  Result<{ transition: TransitionPlan; node: NodeCandidate }>;
declare function planInspection(world: CollisionWorld, pose: Pose,
  target: HotspotAnchor3D, meta: InspectionMeta | undefined,
  camera: PerspectiveCamera): Result<TransitionPlan>;
declare function projectHotspot(target: HotspotAnchor3D, camera: PerspectiveCamera,
  canvasRect: { left: number; top: number; width: number; height: number }): Vector2 | null;
declare function updateMagneticCursor(state: CursorState, stick: Vector2,
  targets: readonly CursorTarget[], dt: number,
  canvasRect: { left: number; top: number; width: number; height: number }): CursorState;
declare function updateGovernor(state: GovernorState, sample: FrameSample,
  budget: ZoneGraphicsBudget, mode: "auto" | GraphicsTierId,
  predictedNextTierTps: number | undefined): GovernorState;
```

Eligibility/occlusion is evaluated before passing cursor targets or nodes to selectors. The implementation may refine storage types, but may not drop failure results, revision checks, support geometry, or unit distinctions.

## 8. Audit evidence and acceptance gates

Read-only automated scans imported **all 29 registered modules** from `src/scenes/index.ts`, covering **189 camera nodes and 536 directed neighbor entries**. Representative manual inspection covered Victorian parlor/staircase, Presidio archive, Wharf turnaround, Fort Point courtyard, Lands End stairs/1907 Camera Obscura, Palace pavilion and Alcatraz powerhouse, plus their shared quaternion helpers.

The three user-authorized coordinate-repair triggers were absent: **0 disconnected raw floor-box unions; 0 spawn-inside-obstacle overlaps (inclusive and strict); 0 missing neighbor IDs.** All directed camera graphs were strongly connected, checked from every node (stronger than the existing test, which symmetrizes edges). No scene coordinate edits were made.

Additional preflight results, not grounds for silently editing scene composition:

* All node quaternions have norm error≤10⁻⁵ and extracted YXZ roll≤10⁻⁵ rad. Numerical probes passed 1,000 yaw/pitch round trips and 1,000 pan compositions; maximum `1−abs(q·qRebuilt)` was 3.33×10⁻¹⁶. Forward-axis signs, 179°/−179° shortest arc, q/−q equivalence, smoothstep endpoints and capsule extents also passed.
* Provisional horizontal node projection at each zone's **spawn Y=0**, with r=0.25/H=1.80 and no skin: **30 nodes overlap solid AABBs**; 21 node foot points themselves are inclusively inside an obstacle. All 29 spawn capsules pass that obstacle test. These counts assume a flat support plane for diagnosis only; they do not establish actual elevated support geometry.
* All node disks fit within at least one floor's XZ rectangle under that diagnostic assumption. This does not prove traversal between them, union clearance, or actual floor support.
* **85 directed links** have straight **eye-point** segments intersecting an obstacle AABB (including endpoints), using an analytic slab interval test. This is already enough to reject unconditional linear glides; a swept near-plane sphere can reveal more. Counts include each direction separately and do not prove the absence of an alternate route.
* **174 nodes** differ by >1 mm from spawnY+1.62 m. Thus even valid node projections require an eye-height transition, not immediate camera reparenting.
* Floor connectivity used a graph with an edge whenever two closed 3D boxes intersect/touch on every axis (ε=10⁻⁸); this is raw union connectivity, **not** post-obstacle or radius-clear navigation connectivity. All 35 floor boxes are connected within their respective zones. The lower Lands End stair envelope still intersects a parapet barrier; raw overlap alone is not a safe stair route.

Concrete fixtures for the implementer: `staircase_mid_landing` has eye Y=2.25 with only the broad [0,0.2] floor envelope; `staircase_dumbwaiter_access` projects inside the shaft AABB; `node_3a_turntable_center` lies within the turntable solid; and `node_5b2_pneumatic_receiver_desk` projects into its desk collider. These need explicit support/anchor review before enabling the relevant paths. Keep authored shots intact in this task; compilation/runtime must fail safely for unresolvable data.

### Per-zone scan

In the table, **F**=floor boxes, **N**=nodes, **C**=node capsule overlaps under the diagnostic flat-plane assumption, **E**=blocked straight eye-point directed edges, **D**=neighbor labels differing from dominant-axis target displacement (ties favor Z). D is a label-convention diagnostic, not broken IDs. Every row passed raw floor connectivity, spawn point/capsule clearance and neighbor-ID existence.

| Zone | F | N | C | E | D |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `zone_1a_parlor` | 1 | 7 | 3 | 0 | 2 |
| `zone_1b_turret_library` | 1 | 6 | 2 | 0 | 3 |
| `zone_1c_guest_bedroom` | 1 | 6 | 2 | 0 | 3 |
| `zone_1d_cellar_workshop` | 1 | 6 | 1 | 2 | 6 |
| `zone_1e_hidden_staircase` | 1 | 6 | 4 | 10 | 7 |
| `zone_2a_military_archive` | 1 | 7 | 0 | 0 | 2 |
| `zone_2b_battery_overlook` | 1 | 6 | 1 | 0 | 3 |
| `zone_2c_plotting_bunker` | 1 | 6 | 2 | 0 | 3 |
| `zone_3a_cable_turnaround` | 1 | 6 | 1 | 12 | 6 |
| `zone_3b_pier43_boardwalk` | 1 | 7 | 0 | 0 | 2 |
| `zone_3c_penny_arcade` | 1 | 7 | 0 | 0 | 7 |
| `zone_3d_chandlery_office` | 1 | 6 | 0 | 0 | 6 |
| `zone_3e_cable_sheave_vault` | 1 | 7 | 2 | 1 | 2 |
| `zone_4a_fort_courtyard` | 3 | 7 | 0 | 0 | 6 |
| `zone_4b_powder_magazine` | 1 | 6 | 1 | 2 | 4 |
| `zone_4c_barbette_roof` | 1 | 7 | 1 | 10 | 2 |
| `zone_4d_counterscarp_gallery` | 1 | 5 | 0 | 0 | 7 |
| `zone_5a1_lands_end_terrace` | 2 | 6 | 1 | 0 | 2 |
| `zone_5a2_sutro_baths_ruins` | 1 | 8 | 0 | 0 | 6 |
| `zone_5a3_basalt_sea_cave` | 1 | 5 | 0 | 0 | 6 |
| `zone_5b1_1907_ocean_parlor` | 1 | 7 | 1 | 6 | 2 |
| `zone_5b2_1907_camera_obscura` | 1 | 6 | 1 | 0 | 5 |
| `zone_5b3_1907_edison_dynamo` | 1 | 7 | 0 | 8 | 2 |
| `zone_6a_lagoon_pavilion` | 3 | 8 | 0 | 6 | 1 |
| `zone_6b_whispering_rotunda` | 2 | 7 | 2 | 12 | 2 |
| `zone_6c_sub_plinth_chamber` | 1 | 6 | 0 | 0 | 3 |
| `zone_7a_alcatraz_powerhouse` | 1 | 7 | 2 | 7 | 9 |
| `zone_7b_cellhouse_broadway` | 1 | 7 | 1 | 0 | 15 |
| `zone_7c_brick_citadel_vault` | 1 | 7 | 2 | 9 | 18 |
| **Total** | 35 | 189 | 30 | 85 | 142 |

### Required implementation tests

Before enabling navigation, add engine tests for pitched-base pan at both bounds, horizon-projected SLERP roll at every sample, ±π yaw wrapping and hemisphere flips; facing selections using the Alcatraz reversed-label fixture; two adjacent/overlapping rectangles crossed at full radius without seam blocking, union holes and L-corners, disconnected/too-narrow portals, low ceilings, exact d=0 MTV, two-wall sliding, thin-wall sweeps and timestep stalls; legal 0.28 m stairs versus rejected >0.30 m steps; obstructed node projection, unreachable nearest node, eye-height conversion, preserved first-frame position/quaternion, clamped arrival and repeated-toggle/inspection/zone-load races. Use synthetic fixtures to isolate the math, then audit all real zones against compiled supports.

Also test behind-camera/occluded NDC rejection, CSS pixels versus DPR, analog dead zones and pointer deltas without double dt, magnet release/target hysteresis, multi-pass triangle counting, a 60-FPS-capped upgrade, stable tier boundaries and a failed upgrade ban. Physical mouse/touch/DualSense and real rendering remain integration tests; current source checks do not prove those behaviors.

Baseline before this documentation: `npm run verify && npm run verify:gpu && npm run build` passed. The requested post-documentation `npm run verify && npm run verify:gpu` rerun also **passed**, including **201 tests in 7 files**, all 29 GPU declarations, and Amateur/Master story reachability. These green gates validate the existing repository; they do not test an engine that has not yet been built. The existing Three.js CJS deprecation warning is nonfatal.

### Execution handoff (Appendix A)

Use **GPT-6.1 Sol / High** for collision and transition implementation, then **GPT-6.1 Sol / Medium** for the specified input/cursor/governor routines. These are routing choices, not benchmark claims; no model-ranking research was needed. Run sequentially so each slice consumes the previous slice's validated geometry and interfaces.

```text
Implement only the engine-local math described in
docs/specs/step3a-camera-and-capsule-math.md, following AGENTS.md.
Do not modify src/contracts/ or build React UI. Preserve existing user changes.

Slice 1 (Sol High): src/engine/camera/ and src/engine/collision/.
Build pure quaternion/pan/facing functions, union boundaries, exact upright
capsule MTV and sweeps, step/slide solver, and the explicit support adapter.
Add the specification's synthetic tests. Diagnose unresolved real-scene
supports/anchors; do not claim the broad floor boxes prove physical stairs.

Slice 2 (Sol High): safe paths, mode transition state machine and inspection.
Use one camera owner, preserve the starting rendered pose, and require valid
supports/routes. Add transition/obstruction/race tests. Do not silently move
authored camera nodes or bypass collision to make a test pass.

Slice 3 (Sol Medium): src/engine/input/ and src/engine/graphics/.
Implement unit-correct device adapters, magnetic cursor and measured governor
with persistence/cooldown/failed-tier ban. Add the specified focused tests.

For every slice run npm run verify && npm run verify:gpu; at integration run
npm run build as well. Report unresolved authored geometry separately from
passing math tests. Full Step 3A HUD/state/audio integration is a later task.
```

### Sources

Repository sources above are authoritative for authored data and budgets. API conventions were checked against the installed Three.js source and official [Quaternion](https://threejs.org/docs/pages/Quaternion.html), [Euler](https://threejs.org/docs/pages/Euler.html), and [Camera](https://threejs.org/docs/pages/Camera.html) documentation. The formulas, collision reduction, geometry findings and policy thresholds in this document are this preflight's derivations and engineering decisions, not claims that the upstream documentation supplies a complete navigation controller.

---

## Addendum — changes made after implementation (2026-11-11)

These supersede the sections named. Each was made because the audit in §8 undercounted a real problem once the engine existed; the tests are in `tests/step3a-navigation-fixes.test.ts`.

1. **Four-way turns go all the way round (supersedes §2, "Four-way turn commands … obey the same bounds").** With turns clamped to the authored `panBounds`, 37 of the 383 hotspots could not be brought on screen from any camera node at 16:9 — most room exits, `hotspot_7a_puzzle_06_powerhouse_manifold`, the Crissy Field ledger key and the Triad treasury manifest — so Classic mode had dead ends. `turnQuarter` now rotates the node's facing by a full 90° (world-Y, left-multiplied, so roll stays zero) and recentres the free pan; `panBounds` still limit free panning, around the current facing. Arriving at a node resets to its authored shot. `NavSnapshot.quarterTurns` records the facing.
2. **Classic clicks need a sight line (new; §5 said occlusion "is evaluated before passing … targets").** `visibleHotspots()` drops a hotspot when the eye-to-anchor segment passes through a solid, ignoring solids within 0.2 m of the anchor (its own prop) and solids the eye is inside (authored shots embedded in a prop box). A hotspot that no node can see would be exempted and reported; with (1) in place the count is zero. Free-Roam arm's-reach interaction is unchanged.
3. **Authored treads (extends §1).** `src/engine/collision/authored-navigation.ts` holds hand-written supports and step links, each derived from the mesh that draws it: the six Lands End stone steps and the Lagoon Pavilion keynote stage. The Lands End scene was edited so the flight is physically connected: a 2.8 m opening in the parapet and its collider, and the steps raised to start one 0.28 m rise below the deck. The 1E spiral stair is listed as deliberately not walkable, with the reason.
4. **Recovery from embedded shots (extends §4, "Limit horizontal recovery to 1 m").** Dropping to Free-Roam from an authored node whose eye sits inside a prop's collision box may recover up to 3 m, because 1 m cannot clear a large prop from its middle. It is still a validated, eased glide at ≤ 6 m/s average. All 189 nodes can now enter Free-Roam.
