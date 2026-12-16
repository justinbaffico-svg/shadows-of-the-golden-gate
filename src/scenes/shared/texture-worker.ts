import { bakeDetailedSurface, type DetailedSurfaceData, type SurfaceBakeRequest } from "./texture-bake.js";

const scope = self as unknown as {
  onmessage: (event: MessageEvent<SurfaceBakeRequest>) => void;
  postMessage(data: DetailedSurfaceData, transfer: Transferable[]): void;
};

scope.onmessage = ({ data: request }) => {
  const data = bakeDetailedSurface(request);
  scope.postMessage(data, [data.albedo.buffer, data.normal.buffer, data.orm.buffer]);
};
