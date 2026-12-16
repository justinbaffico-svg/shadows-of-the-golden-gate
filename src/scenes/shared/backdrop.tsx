/**
 * The distant bay is one mesh. Curved, depth-separated shores carry original
 * day/night artwork, while the spans use the same material in real 3D.
 * Bearings in level space: 0° = -Z, 90° = +X. Heights are above local water.
 */
import { useEffect, useMemo, useState } from "react";
import { Color, DoubleSide, SRGBColorSpace, TextureLoader, type BufferGeometry, type Material, type Texture } from "three";
import type { GraphicsTierId } from "../../contracts/graphics.js";
import type { TimeOfDay } from "../../contracts/zones.js";
import { MARINE_GLSL, useMarineFog } from "./marine-fog.js";
import { addBridge, BAY_SPANS, type BridgeLayer } from "./bay-bridge.js";
import { BayGeometry, polar, type ShoreArt, type ShoreLayer } from "./bay-geometry.js";

interface NavigationLight {
  readonly kind: "beacon";
  readonly bearing: number;
  readonly distance: number;
  readonly height: number;
  readonly lighthouse?: boolean;
}
export type BackdropLayer = ShoreLayer | BridgeLayer | NavigationLight;

export function shore(
  art: ShoreArt,
  distance: number,
  fromDeg: number,
  toDeg: number,
  height: number,
  water = -3,
): ShoreLayer {
  return { kind: "shore", art, distance, fromDeg, toDeg, height, water };
}

const strait = [
  shore("ridge", 231, -108, 39, 56),
  shore("marin", 207, -86, 33, 42),
  shore("coast", 190, 21, 68, 23),
  shore("ridge", 220, 37, 129, 24),
  shore("island", 144, 60, 76, 17),
  shore("city", 183, 94, 185, 41),
  shore("coast", 146, 167, 276, 36),
];

export const BACKDROP_PRESETS = {
  // From the Presidio the approach comes off the left bluff, past Fort
  // Point and across the water to Marin. The battery sits above the deck.
  goldenGateStrait: [
    ...strait,
    shore("coast", 77, -118, -57, 25),
    shore("coast", 195, -2.5, 32, 26),
    shore("fort", 84, -69, -54, 11),
    BAY_SPANS.presidio,
  ],
  // Continue the overhead arch on its actual centreline, looking along -Z.
  fortPoint: [...strait, BAY_SPANS.fort],
  sfNorthWaterfront: [
    shore("ridge", 232, -119, 16, 39, -3.6),
    shore("marin", 209, -84, -9, 28, -3.6),
    shore("coast", 146, -117, -60, 25, -3.6),
    shore("coast", 194, -42, -8, 25, -3.6),
    shore("coast", 199, -34, 19, 17, -3.6),
    shore("ridge", 220, 10, 129, 23, -3.6),
    shore("island", 152, 2, 17, 17, -3.6),
    shore("city", 174, 104, 196, 40, -3.6),
    shore("coast", 161, 176, 259, 27, -3.6),
    BAY_SPANS.wharf,
  ],
  alamoSquare: [
    shore("ridge", 224, -95, 28, 43),
    shore("marin", 207, -77, 20, 30),
    shore("city", 164, 22, 140, 44),
    shore("coast", 158, 108, 245, 34),
    shore("coast", 138, -130, 50, 23),
    {
      kind: "bridge",
      style: "gate",
      towers: [
        [-28, 154],
        [-10, 193],
      ],
      height: 39,
      water: -3,
      haze: 0.33,
    },
  ],
  pacificFromLandsEnd: [
    shore("ridge", 229, 16, 118, 39),
    shore("marin", 209, 28, 104, 36),
    shore("coast", 139, 62, 127, 34),
    shore("coast", 185, 10, 43, 31),
    shore("coast", 183, -170, -90, 21),
    shore("city", 156, 127, 224, 22),
    BAY_SPANS.landsEnd,
    // Mile Rock light, out beyond the bath ruins.
    { kind: "beacon", bearing: 71.55, distance: 141, height: 5.6, lighthouse: true },
    { kind: "beacon", bearing: 40, distance: 140, height: 6 },
  ],
  marinaPalace: [
    shore("ridge", 226, -105, 24, 33),
    shore("marin", 207, -67, 16, 31),
    shore("coast", 142, -110, -59, 26),
    shore("coast", 179, -35, -5, 23),
    shore("coast", 201, 0, 43, 18),
    shore("ridge", 218, 27, 130, 24),
    shore("island", 163, 32, 47, 15),
    shore("city", 162, 98, 232, 40),
    {
      kind: "bridge",
      style: "gate",
      towers: [
        [-59, 154],
        [-36, 194],
      ],
      height: 31,
      water: -3,
      haze: 0.145,
    },
  ],
} as const satisfies Record<string, readonly BackdropLayer[]>;

export type BackdropPresetName = keyof typeof BACKDROP_PRESETS;
export interface BackdropBuildOptions {
  readonly timeOfDay: TimeOfDay;
  readonly hazeColor: string;
}

/** The 1907 Pacific shares the headland, never a modern bridge or skyline. */
export function buildBackdropGeometry(layers: readonly BackdropLayer[], options: BackdropBuildOptions): BufferGeometry {
  const mesh = new BayGeometry();
  const fog = new Color(options.hazeColor);
  const night = options.timeOfDay === "night";
  for (const layer of layers) {
    if (options.timeOfDay === "storm_1907" && (layer.kind !== "shore" || layer.art === "city")) continue;
    if (layer.kind === "bridge") {
      addBridge(mesh, layer, fog, night);
    } else if (layer.kind === "shore") {
      mesh.shore(layer);
      if (night && layer.art === "island") {
        // Lens in the Alcatraz illustration, measured in panel coordinates.
        const bearing = layer.fromDeg + ((layer.toDeg - layer.fromDeg) * 145) / 480;
        mesh.light(
          polar(bearing, layer.distance - 1, layer.water + layer.height * (1 - 32 / 232)),
          0.52,
          new Color("#ffd98f").multiplyScalar(4),
        );
      }
    } else {
      const { bearing: b, distance: d, height: h } = layer;
      if (layer.lighthouse) {
        const slab = (width: number, base: number, top: number, c: string) => {
          const point = (a: number, y: number) => polar(b + a, d, y);
          mesh.quad(new Color(c), point(-width, base), point(width, base), point(width, top), point(-width, top));
        };
        slab(1.38, -3, 0.2, night ? "#172232" : "#525d61");
        slab(0.44, 0.2, h - 0.4, night ? "#2f3c57" : "#ccc3ac");
        slab(0.63, h - 1, h - 0.45, night ? "#382531" : "#a84428");
      }
      if (night) mesh.light(polar(b, d - 0.4, h), 0.42, new Color("#fff0bf").multiplyScalar(4));
    }
  }
  return mesh.finish();
}

interface PanoramaProps extends BackdropBuildOptions {
  readonly tier: GraphicsTierId;
  readonly rotationY?: number;
  readonly layers: readonly BackdropLayer[];
  readonly name?: string;
  readonly position?: readonly [number, number, number];
}

export function BayPanorama({
  layers,
  timeOfDay,
  hazeColor,
  tier,
  rotationY = 0,
  name = "distant-backdrop",
  position,
}: PanoramaProps) {
  const marine = useMarineFog();
  // Keep Three's sRGB map, vertex colours and cutouts. Its default exponential
  // fog would erase the entire strait at these distances.
  const shade = useMemo<Material["onBeforeCompile"]>(() => (shader) => {
    if (!marine) return;
    Object.assign(shader.uniforms, marine);
    shader.vertexShader = "varying vec3 vBayPosition;\n" + shader.vertexShader.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\n vBayPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;",
    );
    shader.fragmentShader = "#define MARINE_FOG\nvarying vec3 vBayPosition;\n" + MARINE_GLSL + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `vec3 sight = vBayPosition - cameraPosition;
       outgoingLight = marineFog(outgoingLight, normalize(sight), length(sight));
       #include <opaque_fragment>`,
    );
  }, [marine]);
  const src = `/assets/art/environment/bay-${timeOfDay === "night" ? "night" : "day"}${tier === "mobile" ? "-mobile" : ""}.webp`;
  const [loaded, setLoaded] = useState<{ url: string; texture: Texture } | null>(null);
  // Non-DOM renderers inspect the complete scene graph without loading images.
  const canLoadTextures = typeof document !== "undefined";
  useEffect(() => {
    if (!canLoadTextures) return;
    let active = true;
    const texture = new TextureLoader().load(src, (map) => {
      if (active) setLoaded({ url: src, texture: map });
    });
    texture.colorSpace = SRGBColorSpace;
    return () => {
      active = false;
      texture.dispose();
    };
  }, [src, canLoadTextures]);
  // The span still renders if a texture is unavailable. Never show opaque
  // untextured rectangles across the view, even for a single loading frame.
  const map = loaded?.url === src ? loaded.texture : null;
  const spanOnly = canLoadTextures && !map;
  const geometry = useMemo(
    () => buildBackdropGeometry(spanOnly ? layers.filter((l) => l.kind === "bridge") : layers, { timeOfDay, hazeColor }),
    [layers, timeOfDay, hazeColor, spanOnly],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh
      name={name}
      geometry={geometry}
      position={position}
      rotation={[0, rotationY, 0]}
      renderOrder={-900}
      castShadow={false}
      receiveShadow={false}
      userData={{ skipWorldUv: true }}
    >
      <meshBasicMaterial
        key={`${timeOfDay}-${map ? "coast" : "span"}`}
        onBeforeCompile={shade}
        customProgramCacheKey={() => marine ? "bay-mist" : "bay-plain"}
        name="distant_backdrop"
        map={map}
        vertexColors
        fog={false}
        side={DoubleSide}
        alphaTest={0.42}
      />
    </mesh>
  );
}

export interface DistantBackdropProps extends Omit<PanoramaProps, "layers"> {
  readonly preset: BackdropPresetName;
}
export function DistantBackdrop({ preset, ...props }: DistantBackdropProps) {
  return <BayPanorama layers={BACKDROP_PRESETS[preset]} {...props} />;
}
