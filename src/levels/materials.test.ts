import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { getPbrMaterial } from "../scenes/shared/materials.js";
import { SURFACE_KINDS } from "../scenes/shared/texture-gen.js";
import { applyWorldUvsToTree } from "../scenes/shared/world-uv.js";
import { ENCLOSED_MIN_FILL, NIGHT_FLOOR, enclosedZone } from "./atmospheres/shared.js";
import {
  LAMP_BAKE_ATTRIBUTE,
  LAMP_BAKE_GAIN,
  NIGHT_TOE_RADIANCE,
  applyLevelMaterials,
  getGlassMaterial,
  levelMaterialIssue,
  levelPbrVariant,
  parseLevelMaterialName,
  resolveLevelMaterial,
  setLevelLampGlow,
} from "./materials.js";

const NEW_KINDS = [
  "bookSpines",
  "paintingLandscape",
  "paintingPortrait",
  "paintingSeascape",
  "leather",
  "velvet",
  "linen",
  "porcelain",
  "castIron",
  "tile",
  "sootBrick",
  "grass",
  "sand",
  "asphalt",
  "stucco",
  "rustedSteel",
] as const;

describe("level material names for the furnishing / outdoor kinds", () => {
  it("parses and resolves every library kind, with and without a tint", () => {
    for (const kind of SURFACE_KINDS.filter((k) => k !== "waterNormal")) {
      expect(parseLevelMaterialName(`pbr:${kind}`)).toEqual({ kind: "pbr", surface: kind });
    }
    for (const kind of NEW_KINDS) {
      const spec = parseLevelMaterialName(`pbr:${kind}:6A4A30`);
      expect(spec).toEqual({ kind: "pbr", surface: kind, tint: "#6a4a30" });
      expect(resolveLevelMaterial(spec, "laptop")).toBe(getPbrMaterial(kind, "laptop", { color: "#6a4a30" }));
      expect(levelMaterialIssue(`pbr:${kind}`)).toBeUndefined();
    }
  });

  it("fails loudly on unresolvable pbr:/emissive: names instead of falling back", () => {
    expect(levelMaterialIssue("pbr:marble")?.severity).toBe("error");
    expect(levelMaterialIssue("pbr:velvet:red")?.severity).toBe("error");
    expect(levelMaterialIssue("pbr:waterNormal")?.severity).toBe("error");
    expect(levelMaterialIssue("emissive:fff")?.severity).toBe("error");
    expect(levelMaterialIssue("Material.001")?.severity).toBe("warning");
    expect(levelMaterialIssue("glass")).toBeUndefined();
  });

  it("keeps the glb's own UVs on level meshes, including book spines and paintings", () => {
    const geometry = (u: number, v: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, 0, v], 2));
      return g;
    };
    const named = (name: string) => Object.assign(new THREE.MeshStandardMaterial(), { name });
    const root = new THREE.Group();
    const shelf = new THREE.Mesh(geometry(2.4, 1), named("pbr:bookSpines:8a6a4a"));
    const canvas = new THREE.Mesh(geometry(1, 1), named("pbr:paintingSeascape"));
    const sofa = new THREE.Mesh(geometry(3.1, 0.9), named("pbr:velvet:5a1f2a"));
    root.add(shelf, canvas, sofa);
    expect(applyLevelMaterials(root, "laptop")).toEqual([]);
    applyWorldUvsToTree(root);
    expect(shelf.geometry.getAttribute("uv").getX(1)).toBeCloseTo(2.4, 5);
    expect(shelf.geometry.getAttribute("uv").getY(2)).toBeCloseTo(1, 5);
    expect(Array.from(canvas.geometry.getAttribute("uv").array)).toEqual([0, 0, 1, 0, 0, 1]);
    expect(Array.from(sofa.geometry.getAttribute("uv").array)[2]).toBeCloseTo(3.1);
    expect((shelf.material as THREE.MeshStandardMaterial).map?.repeat.x).toBe(1);
    expect((canvas.material as THREE.MeshStandardMaterial).map?.wrapS).toBe(THREE.ClampToEdgeWrapping);
  });
});

describe("lamp bake and vertex colour variants (docs/11 A1, A2)", () => {
  const triangle = (attributes: Record<string, number>) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
    for (const [name, size] of Object.entries(attributes)) {
      g.setAttribute(name, new THREE.BufferAttribute(new Uint8Array(3 * size).fill(128), size, true));
    }
    return g;
  };
  const named = (name: string) => Object.assign(new THREE.MeshStandardMaterial(), { name });
  const compile = (material: THREE.Material) => {
    const shader = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: THREE.ShaderLib.physical.vertexShader,
      fragmentShader: THREE.ShaderLib.physical.fragmentShader,
    };
    material.onBeforeCompile(shader as never, undefined as never);
    return shader;
  };

  it("leaves a mesh without the attributes on the shared library material", () => {
    const root = new THREE.Group();
    const wall = new THREE.Mesh(triangle({}), named("pbr:plaster"));
    root.add(wall);
    applyLevelMaterials(root, "laptop");
    expect(wall.material).toBe(getPbrMaterial("plaster", "laptop"));
  });

  it("adds the baked lamp light to meshes that carry _lamp, on every tier, without touching the library", () => {
    for (const tier of ["mobile", "laptop", "ultra"] as const) {
      const root = new THREE.Group();
      const wall = new THREE.Mesh(triangle({ [LAMP_BAKE_ATTRIBUTE]: 3 }), named("pbr:plaster"));
      const lamp = new THREE.Mesh(triangle({ [LAMP_BAKE_ATTRIBUTE]: 3 }), named("lamp:ffc98a"));
      root.add(wall, lamp);
      applyLevelMaterials(root, tier);
      const base = getPbrMaterial("plaster", tier);
      const material = wall.material as THREE.MeshStandardMaterial;
      expect(material).not.toBe(base);
      expect(material).toBe(levelPbrVariant(base, { lampBake: true, vertexColors: false }));
      expect(material.map).toBe(base.map);
      expect(material.vertexColors).toBe(false);
      expect(material.customProgramCacheKey()).toBe(`${base.customProgramCacheKey()}|lamp-bake`);
      expect(base.customProgramCacheKey()).not.toContain("lamp-bake");
      // lamp glass makes its own light: no bake variant
      expect((lamp.material as THREE.Material).customProgramCacheKey()).not.toContain("lamp-bake");
      const shader = compile(material);
      expect(shader.vertexShader).toContain(`attribute vec3 ${LAMP_BAKE_ATTRIBUTE};`);
      expect(shader.fragmentShader).toContain("vSotggLamp * ( sotggLampBake");
      expect(shader.fragmentShader).toContain("#include <opaque_fragment>");
      // the bake follows the lamp glow: off in daylight, full at night
      expect(shader.fragmentShader).toContain("sotggNightToe");
      setLevelLampGlow(0);
      expect(shader.uniforms.sotggLampBake!.value).toBe(0);
      // the night toe (lift of near-black surfaces) is off in daylight too
      expect(shader.uniforms.sotggNightToe!.value).toBe(0);
      setLevelLampGlow(0.5);
      expect(shader.uniforms.sotggLampBake!.value).toBeCloseTo(LAMP_BAKE_GAIN * 0.5, 6);
      setLevelLampGlow(1);
      expect(shader.uniforms.sotggLampBake!.value).toBe(LAMP_BAKE_GAIN);
      expect(shader.uniforms.sotggNightToe!.value).toBe(NIGHT_TOE_RADIANCE);
    }
  });

  it("uses the lens colour for emission on every tier and keeps plain glass on the shared emissive material", () => {
    const root = new THREE.Group();
    const lens = new THREE.Mesh(triangle({ color: 4 }), named("emissive:f2e8c8"));
    const plain = new THREE.Mesh(triangle({}), named("emissive:f2e8c8"));
    root.add(lens, plain);
    for (const tier of ["mobile", "laptop", "ultra"] as const) {
      applyLevelMaterials(root, tier);
      expect(lens.material.vertexColors).toBe(true);
      expect(compile(lens.material).fragmentShader).toContain("totalEmissiveRadiance *= vColor.rgb");
      expect(plain.material.vertexColors).toBe(false);
      expect(compile(plain.material).fragmentShader).not.toContain("totalEmissiveRadiance *= vColor.rgb");
    }
  });

  it("turns vertex colours on only for meshes that carry COLOR_0", () => {
    const root = new THREE.Group();
    const rock = new THREE.Mesh(triangle({ color: 4, [LAMP_BAKE_ATTRIBUTE]: 3 }), named("pbr:rock"));
    const lawn = new THREE.Mesh(triangle({ color: 4 }), named("pbr:grass"));
    const plain = new THREE.Mesh(triangle({ [LAMP_BAKE_ATTRIBUTE]: 3 }), named("pbr:rock"));
    root.add(rock, lawn, plain);
    applyLevelMaterials(root, "laptop");
    expect((rock.material as THREE.Material).vertexColors).toBe(true);
    expect((lawn.material as THREE.Material).vertexColors).toBe(true);
    expect((lawn.material as THREE.Material).customProgramCacheKey()).not.toContain("lamp-bake");
    expect((plain.material as THREE.Material).vertexColors).toBe(false);
    expect(rock.material).not.toBe(plain.material);
    expect(getPbrMaterial("rock", "laptop").vertexColors).toBe(false);
    // a tier change re-resolves from the authored names and lands on the same kind of variant
    applyLevelMaterials(root, "mobile");
    expect((rock.material as THREE.Material).vertexColors).toBe(true);
    expect((rock.material as THREE.Material).customProgramCacheKey()).toContain("lamp-bake");
  });

  it("keeps the night floor and enclosed zones above the black point", () => {
    expect(NIGHT_FLOOR.outdoor.ambient.intensity).toBeGreaterThanOrEqual(1.25);
    expect(NIGHT_FLOOR.outdoor.hemisphere.intensity).toBeGreaterThanOrEqual(1);
    expect(NIGHT_FLOOR.interior.ambient.intensity).toBeGreaterThanOrEqual(1.1);
    const cellar = enclosedZone({ fill: 0.3 });
    expect(cellar.ambient?.intensity).toBe(ENCLOSED_MIN_FILL);
    expect(cellar.lampGlow).toBe(1);
    expect(cellar.night).toBeUndefined();
    expect(enclosedZone({ fill: 0.65 }).ambient?.intensity).toBe(0.65);
  });

  it("keeps level_glass clear on every tier with Fresnel edge reflection", () => {
    for (const tier of ["mobile", "laptop", "ultra"] as const) {
      const glass = getGlassMaterial(tier) as THREE.MeshStandardMaterial;
      expect(glass.transparent).toBe(true);
      expect(glass.depthWrite).toBe(false);
      expect(glass.opacity).toBeLessThanOrEqual(0.08);
      const lib = tier === "mobile" ? THREE.ShaderLib.standard : THREE.ShaderLib.physical;
      const shader = {
        uniforms: {} as Record<string, { value: unknown }>,
        vertexShader: lib.vertexShader,
        fragmentShader: lib.fragmentShader,
      };
      glass.onBeforeCompile(shader as never, undefined as never);
      expect(shader.fragmentShader).toContain("sotggFresnel");
      expect(shader.fragmentShader).toContain("sotggSpec");
    }
  });
});
