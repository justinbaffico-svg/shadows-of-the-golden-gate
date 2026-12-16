import { z } from "zod";
import { PointLightPoolEntrySchema } from "../contracts/graphics.js";

const count = z.number().int().nonnegative();
const positiveCount = count.positive();

const tierDescriptor = z.strictObject({
  // Use these entries to configure the scene's tier-specific light pool.
  pointLights: z.array(PointLightPoolEntrySchema.strict()),
  nonInstancedTriangles: count,
  nonInstancedDrawCalls: count,
  // Each batch describes one InstancedMesh at its maximum simultaneous occupancy.
  instancedMeshes: z.array(z.strictObject({
    meshId: z.string().min(1),
    instanceCount: positiveCount,
    trianglesPerInstance: positiveCount,
    drawCalls: positiveCount,
  })),
  shadowCasterCount: count,
  // Worst-case triangles per light, including shadow-casting instances.
  shadowPassTrianglesPerLight: count,
});

export const ZoneGpuDescriptorSchema = z.strictObject({
  mobile: tierDescriptor,
  laptop: tierDescriptor,
  ultra: tierDescriptor,
});

export type ZoneGpuDescriptor = z.infer<typeof ZoneGpuDescriptorSchema>;
